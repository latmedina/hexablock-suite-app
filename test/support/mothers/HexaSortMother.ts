import type { LevelDefinition } from '../../../src/domain/IVariantFactory';
import {
  createColorStack,
  type Color,
  type ColorStack,
  type HexaSortSpec,
  type InitialStackSpec,
} from '../../../src/domain/variants/hexa-sort';

export interface ScriptedSortScenario {
  readonly spec: Partial<HexaSortSpec>;
  readonly scriptedStacks: readonly ColorStack[];
}

const repeat = (color: Color, count: number): ColorStack =>
  createColorStack(Array.from({ length: count }, () => color));

/**
 * Layer 3 — Object Mother for Hexa Sort game scenarios, stacks, and level definitions.
 * Static factories returning fresh domain scenarios on every call.
 */
export class HexaSortMother {
  static uniformStack(color: Color, count: number): ColorStack {
    return repeat(color, count);
  }

  static mixedStack(tiles: readonly Color[]): ColorStack {
    return createColorStack(tiles);
  }

  static occupiedCenterScenario(): ScriptedSortScenario {
    return {
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        seed: 101,
        initialStacks: [{ at: { q: 0, r: 0 }, tiles: ['red', 'red'] }],
      },
      scriptedStacks: [createColorStack(['blue', 'blue'])],
    };
  }

  static largerNeighbourTransferScenario(): ScriptedSortScenario {
    return {
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        initialStacks: [{ at: { q: 1, r: 0 }, tiles: repeat('red', 4) }],
      },
      scriptedStacks: [
        createColorStack(['blue', 'red', 'red']),
        createColorStack(['blue', 'blue']),
      ],
    };
  }

  static tiedTopRunScenario(): ScriptedSortScenario {
    return {
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        initialStacks: [
          { at: { q: 1, r: 0 }, tiles: ['blue', 'red', 'red'] },
        ],
      },
      scriptedStacks: [
        createColorStack(['red', 'red']),
        createColorStack(['blue', 'blue']),
      ],
    };
  }

  static neighbourVisitOrderScenario(): ScriptedSortScenario {
    return {
      spec: {
        radius: 2,
        colors: ['red', 'blue', 'green'],
        goals: 3,
        initialStacks: [
          { at: { q: 1, r: 0 }, tiles: repeat('red', 3) },
          { at: { q: 1, r: -1 }, tiles: repeat('blue', 3) },
          { at: { q: -1, r: 0 }, tiles: repeat('blue', 4) },
        ],
      },
      scriptedStacks: [
        createColorStack(['blue', 'blue', 'red', 'red']),
        createColorStack(['green', 'green']),
      ],
    };
  }

  static clearAtTenScenario(): ScriptedSortScenario {
    return {
      spec: {
        radius: 2,
        colors: ['red', 'blue', 'green'],
        goals: 2,
        initialStacks: [
          {
            at: { q: 1, r: 0 },
            tiles: ['blue', 'blue', ...repeat('red', 6)],
          },
        ],
      },
      scriptedStacks: [repeat('red', 6), createColorStack(['green', 'green'])],
    };
  }

  static chainedCascadeVictoryScenario(): ScriptedSortScenario {
    return {
      spec: {
        radius: 2,
        colors: ['red', 'blue', 'green'],
        goals: 2,
        initialStacks: [
          { at: { q: 1, r: 0 }, tiles: repeat('red', 4) },
          { at: { q: 0, r: 1 }, tiles: repeat('blue', 5) },
        ],
      },
      scriptedStacks: [
        createColorStack([...repeat('blue', 6), ...repeat('red', 6)]),
        createColorStack(['green', 'green']),
      ],
    };
  }

  static fullBoardDefeatScenario(): ScriptedSortScenario {
    const palette: readonly Color[] = ['red', 'blue', 'green'];
    const colorAt = (q: number, r: number): Color =>
      palette[(((q - r) % 3) + 3) % 3]!;
    const coords = [
      { q: -1, r: 0 },
      { q: -1, r: 1 },
      { q: 0, r: -1 },
      { q: 0, r: 0 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
    ];
    const initialStacks: InitialStackSpec[] = coords.map((at) => ({
      at,
      tiles: [colorAt(at.q, at.r)],
    }));

    return {
      spec: {
        radius: 1,
        colors: ['red', 'blue', 'green', 'yellow'],
        goals: 2,
        initialStacks,
      },
      scriptedStacks: [
        createColorStack(['yellow', 'yellow']),
        createColorStack(['yellow', 'yellow']),
      ],
    };
  }

  static lastCellClearSurvivalScenario(): ScriptedSortScenario {
    const nonGreen: readonly Color[] = ['red', 'blue', 'purple'];
    const colorAt = (q: number, r: number): Color =>
      nonGreen[(((q - r) % 3) + 3) % 3]!;
    const ringOthers = [
      { q: -1, r: 0 },
      { q: -1, r: 1 },
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
    ];
    const initialStacks: InitialStackSpec[] = [
      { at: { q: 0, r: 0 }, tiles: repeat('green', 6) },
      ...ringOthers.map((at) => ({ at, tiles: [colorAt(at.q, at.r)] })),
    ];

    return {
      spec: {
        radius: 1,
        colors: ['green', 'red', 'blue', 'purple'],
        goals: 2,
        initialStacks,
      },
      scriptedStacks: [repeat('green', 4), createColorStack(['red', 'red'])],
    };
  }

  static levelWithBlockedCenter(): LevelDefinition<HexaSortSpec> {
    return {
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      order: 1,
      version: 1,
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        seed: 1101,
        blocked: [{ q: 0, r: 0 }],
        initialStacks: [{ at: { q: 1, r: 0 }, tiles: ['red', 'red'] }],
      },
    };
  }

  static wrongGameLevel(): LevelDefinition<unknown> {
    return {
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      order: 1,
      version: 1,
      spec: {},
    };
  }
}
