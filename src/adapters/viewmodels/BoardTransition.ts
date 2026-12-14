import type { GameEvent } from '../../domain/engine/GameEvent';
import type { HexCoord } from '../../domain/geometry/HexCoord';
import { toKey } from '../../domain/geometry/HexCoord';
import type { BoardViewModel, CellVisual, ColorToken } from '../presenters/CellVisual';

const axialDistance = (a: HexCoord, b: HexCoord): number =>
  (Math.abs(a.q - b.q) + Math.abs(a.q + a.r - b.q - b.r) + Math.abs(a.r - b.r)) / 2;

export type BurstKind = 'cleared' | 'placed' | 'merged' | 'unstacked';

export interface CellBurstEffect {
  readonly coord: HexCoord;
  readonly color: ColorToken;
  readonly kind: BurstKind;
}

export interface StackTransferEffect {
  readonly from: HexCoord;
  readonly to: HexCoord;
  readonly color: ColorToken;
  readonly count: number;
}

export type PlaybackAction =
  | {
      readonly kind: 'place';
      readonly at: HexCoord;
      readonly color: ColorToken;
      readonly count: number;
    }
  | {
      readonly kind: 'transfer';
      readonly from: HexCoord;
      readonly to: HexCoord;
      readonly color: ColorToken;
      readonly count: number;
      /** Visible stack height on `from` before this transfer starts. */
      readonly fromHeightBefore: number;
      /** Visible stack height on `to` before this transfer starts. */
      readonly toHeightBefore: number;
    }
  | {
      readonly kind: 'clear';
      readonly at: HexCoord;
      readonly color: ColorToken;
      readonly count: number;
      /** Visible stack height on `at` before this clear pops off. */
      readonly heightBefore: number;
    };

/**
 * One atomic visual step in a multi-stage animation sequence (e.g. Hexa Sort placement ->
 * tile-by-tile 3D flip transfer -> top-down 10-stack pop clear).
 * `frames` holds progressive board snapshots so source stacks shrink and target stacks grow
 * in sync with the flying/popping tiles.
 */
export interface BoardPlaybackStep {
  readonly boardBefore: BoardViewModel;
  readonly boardAfter: BoardViewModel;
  /** Progressive board frames from start (0) to end (n) of this single step. */
  readonly frames: readonly BoardViewModel[];
  readonly action: PlaybackAction;
  /** Updated objective progress shown once this step completes (e.g. Sort goalsAfter). */
  readonly objectiveCurrent?: number;
}

/**
 * Pure, framework-free description of what visually changed on a single applied move.
 * Computed generically from before/after BoardViewModels + domain GameEvents so every
 * variant (and any future 5th variant) gets animations with zero variant-specific code.
 */
export interface BoardTransition {
  readonly id: number;
  readonly bursts: readonly CellBurstEffect[];
  readonly transfers: readonly StackTransferEffect[];
  /** Optional ordered step-by-step choreography for multi-stage cascades. */
  readonly playback?: readonly BoardPlaybackStep[];
  readonly points: number;
  readonly bannerKey?: string;
  readonly bannerValue?: number;
}

const topColorOf = (visual: CellVisual): ColorToken | null => {
  if (visual.kind === 'fill') return visual.color;
  if (visual.kind === 'stack' && visual.layers.length > 0) {
    return visual.layers[visual.layers.length - 1] ?? null;
  }
  return null;
};

const stackHeightOf = (visual: CellVisual): number => {
  if (visual.kind !== 'stack') return 0;
  const parsed = visual.label !== undefined ? Number(visual.label) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : visual.layers.length;
};

const tileValueOf = (visual: CellVisual): number => {
  if (visual.kind !== 'fill' || visual.label === undefined) return 0;
  const parsed = Number(visual.label);
  return Number.isFinite(parsed) ? parsed : 0;
};

interface DonorInfo {
  readonly coord: HexCoord;
  readonly color: ColorToken;
  readonly lost: number;
}

interface ReceiverInfo {
  readonly coord: HexCoord;
  readonly color: ColorToken;
  readonly gained: number;
}

/** Diffs two board view models and domain events to produce cell bursts, stack transfers and banners. */
export const computeBoardTransition = (
  id: number,
  prev: BoardViewModel | null,
  next: BoardViewModel,
  events: readonly GameEvent[],
  points: number,
  playback: readonly BoardPlaybackStep[] = [],
): BoardTransition | null => {
  if (prev === null || events.length === 0) return null;

  const prevByKey = new Map(prev.cells.map(cell => [toKey(cell.coord), cell.visual] as const));
  const lineCleared = events.find(event => event.type === 'LineCleared');
  const stackClearedEvents = events.filter(event => event.type === 'StackCleared');
  const stackMergedEvents = events.filter(event => event.type === 'StackMerged');
  const tileMergedEvents = events.filter(event => event.type === 'TileMerged');
  const hasLineClear = lineCleared !== undefined;
  const hasStackClear = stackClearedEvents.length > 0;
  const hasStackMerge = stackMergedEvents.length > 0;
  const hasTileMerge = tileMergedEvents.length > 0;

  const bursts: CellBurstEffect[] = [];
  const donors: DonorInfo[] = [];
  const receivers: ReceiverInfo[] = [];

  for (const { coord, visual: nextVisual } of next.cells) {
    const prevVisual = prevByKey.get(toKey(coord));
    if (prevVisual === undefined) continue;

    // 1. Line clears (fill -> empty during a LineCleared event)
    if (hasLineClear && prevVisual.kind === 'fill' && nextVisual.kind === 'empty') {
      bursts.push({ coord, color: prevVisual.color, kind: 'cleared' });
      continue;
    }

    // 2. Stack unstacking & clearing (Hexa Sort cascades)
    if (hasStackMerge || hasStackClear) {
      const prevHeight = stackHeightOf(prevVisual);
      const nextHeight = stackHeightOf(nextVisual);
      const prevColor = topColorOf(prevVisual);
      const nextColor = topColorOf(nextVisual);

      if (prevVisual.kind === 'stack' && nextHeight < prevHeight && prevColor !== null) {
        const lost = prevHeight - nextHeight;
        if (hasStackClear && lost >= 6) {
          bursts.push({ coord, color: prevColor, kind: 'cleared' });
        } else {
          donors.push({ coord, color: prevColor, lost });
          bursts.push({ coord, color: prevColor, kind: 'unstacked' });
        }
        continue;
      }

      if (nextVisual.kind === 'stack' && nextHeight > prevHeight && nextColor !== null) {
        receivers.push({ coord, color: nextColor, gained: nextHeight - prevHeight });
        bursts.push({
          coord,
          color: nextColor,
          kind: prevVisual.kind === 'empty' ? 'placed' : 'merged',
        });
        continue;
      }
    }

    // 3. Numeric tile merges (Hexa Merge)
    if (hasTileMerge && nextVisual.kind === 'fill') {
      const prevVal = tileValueOf(prevVisual);
      const nextVal = tileValueOf(nextVisual);
      if (nextVal > prevVal && nextVal >= 4) {
        bursts.push({ coord, color: nextVisual.color, kind: 'merged' });
        continue;
      }
    }

    // 4. Newly placed cells (Lines / Fit / Sort non-cascade)
    if (!hasTileMerge && prevVisual.kind === 'empty' && nextVisual.kind !== 'empty') {
      const color = topColorOf(nextVisual);
      if (color !== null) {
        bursts.push({ coord, color, kind: 'placed' });
      }
    }
  }

  // Pair shrinking stacks with nearest growing stacks as fallback when no playback steps exist.
  const transfers: StackTransferEffect[] = [];
  if (donors.length > 0 && receivers.length > 0) {
    for (const donor of donors) {
      const sameColor = receivers.filter(receiver => receiver.color === donor.color);
      const pool = sameColor.length > 0 ? sameColor : receivers;
      let best = pool[0];
      let bestDist = best !== undefined ? axialDistance(donor.coord, best.coord) : Infinity;
      for (const candidate of pool) {
        const dist = axialDistance(donor.coord, candidate.coord);
        if (dist < bestDist) {
          best = candidate;
          bestDist = dist;
        }
      }
      if (best !== undefined) {
        transfers.push({
          from: donor.coord,
          to: best.coord,
          color: donor.color,
          count: Math.min(3, Math.max(1, donor.lost)),
        });
      }
    }
  }

  let bannerKey: string | undefined;
  let bannerValue: number | undefined;
  if (lineCleared !== undefined) {
    bannerKey = lineCleared.lines > 1 ? 'fx.comboLines' : 'fx.lineCleared';
    bannerValue = lineCleared.lines;
  } else if (stackClearedEvents.length > 0) {
    const totalCleared = stackClearedEvents.reduce((sum, event) => sum + event.size, 0);
    bannerKey = 'fx.stackCleared';
    bannerValue = totalCleared;
  } else if (tileMergedEvents.length > 0) {
    const maxTile = tileMergedEvents.reduce((max, event) => Math.max(max, event.value), 0);
    bannerKey = 'fx.tileMerged';
    bannerValue = maxTile;
  } else if (stackMergedEvents.length > 0) {
    bannerKey = 'fx.stackMerged';
  }

  if (
    bursts.length === 0 &&
    transfers.length === 0 &&
    playback.length === 0 &&
    points <= 0 &&
    bannerKey === undefined
  ) {
    return null;
  }

  return {
    id,
    bursts,
    transfers,
    ...(playback.length > 0 ? { playback } : {}),
    points,
    ...(bannerKey !== undefined ? { bannerKey } : {}),
    ...(bannerValue !== undefined ? { bannerValue } : {}),
  };
};
