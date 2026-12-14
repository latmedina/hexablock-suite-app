import type { IHexBoard } from '../../domain/board/IHexBoard';
import type { HexCoord } from '../../domain/geometry/HexCoord';
import {
  appendRun,
  splitTopRun,
  topColor,
  type ColorStack,
} from '../../domain/variants/hexa-sort/ColorStack';
import type { HexaSortState } from '../../domain/variants/hexa-sort/HexaSortTypes';
import type { BoardViewModel } from '../presenters/CellVisual';
import { SortCellPresenter } from '../presenters/SortCellPresenter';
import type { BoardPlaybackStep } from '../viewmodels/BoardTransition';
import {
  IGNORE,
  miniBoard,
  type ControlsView,
  type IInputAdapter,
  type InputResult,
  type ObjectiveView,
  type PlacementPreview,
  type PlayerIntent,
} from './InputAdapter';

const presentBoard = (
  board: IHexBoard<ColorStack>,
  presenter: SortCellPresenter,
): BoardViewModel => ({
  shape: board.shape,
  cells: [...board.shape.coords()].map(coord => ({
    coord,
    visual: presenter.present(board.get(coord)),
  })),
});

/** Hexa Sort: drag the offered stack or press an empty board cell to place it. */
export class SortInputAdapter implements IInputAdapter {
  private readonly cells = new SortCellPresenter();

  controls(state: unknown): ControlsView {
    const { offered } = state as HexaSortState;
    return {
      kind: 'offer',
      item: miniBoard([{ coord: { q: 0, r: 0 }, visual: this.cells.present(offered) }]),
      rulesKey: 'rules.hexa-sort',
    };
  }

  objective(state: unknown): ObjectiveView {
    const { goals, targetGoals } = state as HexaSortState;
    return {
      labelKey: 'game.objectiveStacks',
      current: Math.min(goals, targetGoals),
      target: targetGoals,
    };
  }

  preview(state: unknown, _selected: number | null, anchor: HexCoord): PlacementPreview | null {
    const { board, offered } = state as HexaSortState;
    if (!board.shape.contains(anchor)) {
      return { cells: [], valid: false };
    }
    return {
      cells: [anchor],
      valid: board.isEmpty(anchor),
      visual: this.cells.present(offered),
    };
  }

  /**
   * Replays the turn's recorded atomic cascade steps (`place`, `transfer`, `clear`) into
   * progressive board frames so the UI animates placement, tile-by-tile 3D flipping transfers,
   * and top-down 10-stack clearing instead of teleporting the board in one frame.
   */
  playback(prevState: unknown, nextState: unknown): readonly BoardPlaybackStep[] {
    const prev = prevState as HexaSortState;
    const next = nextState as HexaSortState;
    const rawSteps = next.lastSteps;
    if (rawSteps === undefined || rawSteps.length === 0) return [];

    let working = prev.board;
    let goalsSoFar = prev.goals;
    const steps: BoardPlaybackStep[] = [];

    for (const step of rawSteps) {
      if (step.kind === 'place') {
        const boardBefore = presentBoard(working, this.cells);
        working = working.with(step.at, step.stack);
        const boardAfter = presentBoard(working, this.cells);
        const color = topColor(step.stack) ?? 'blue';
        steps.push({
          boardBefore,
          boardAfter,
          frames: [boardAfter],
          objectiveCurrent: goalsSoFar,
          action: { kind: 'place', at: step.at, color, count: step.stack.length },
        });
        continue;
      }

      if (step.kind === 'transfer') {
        const srcStack = working.get(step.from);
        const dstStack = working.get(step.to);
        if (srcStack === undefined || dstStack === undefined) continue;

        const boardBefore = presentBoard(working, this.cells);
        const { run, remaining } = splitTopRun(srcStack);
        const total = run.length;
        const fromHeightBefore = srcStack.length;
        const toHeightBefore = dstStack.length;

        // Progressive per-tile frames: peel tiles off `from` and land them on `to` one by one.
        const frames: BoardViewModel[] = [];
        for (let moved = 1; moved <= total; moved += 1) {
          const leftOnSource = srcStack.slice(0, srcStack.length - moved);
          const onDest = appendRun(dstStack, run.slice(0, moved));
          const intermediate = working
            .with(step.from, leftOnSource.length > 0 ? leftOnSource : undefined)
            .with(step.to, onDest);
          frames.push(presentBoard(intermediate, this.cells));
        }

        working = working
          .with(step.from, remaining)
          .with(step.to, appendRun(dstStack, run));
        const boardAfter = presentBoard(working, this.cells);

        steps.push({
          boardBefore,
          boardAfter,
          frames,
          objectiveCurrent: goalsSoFar,
          action: {
            kind: 'transfer',
            from: step.from,
            to: step.to,
            color: step.color,
            count: total,
            fromHeightBefore,
            toHeightBefore,
          },
        });
        continue;
      }

      if (step.kind === 'clear') {
        const targetStack = working.get(step.at);
        if (targetStack === undefined) continue;

        const boardBefore = presentBoard(working, this.cells);
        const { run, remaining } = splitTopRun(targetStack);
        const total = run.length;
        const heightBefore = targetStack.length;

        // Progressive top-down unpeeling frames as each completed tile pops off.
        const frames: BoardViewModel[] = [];
        for (let removed = 1; removed <= total; removed += 1) {
          const left = targetStack.slice(0, targetStack.length - removed);
          const intermediate = working.with(step.at, left.length > 0 ? left : undefined);
          frames.push(presentBoard(intermediate, this.cells));
        }

        working = working.with(step.at, remaining);
        goalsSoFar = step.goalsAfter;
        const boardAfter = presentBoard(working, this.cells);

        steps.push({
          boardBefore,
          boardAfter,
          frames,
          objectiveCurrent: Math.min(goalsSoFar, next.targetGoals),
          action: {
            kind: 'clear',
            at: step.at,
            color: step.color,
            count: total,
            heightBefore,
          },
        });
      }
    }

    return steps;
  }

  interpret(_state: unknown, _selected: number | null, intent: PlayerIntent): InputResult {
    if (intent.type === 'pressCell' || intent.type === 'dropItem') {
      return { kind: 'move', move: { at: intent.coord } };
    }
    return IGNORE;
  }
}
