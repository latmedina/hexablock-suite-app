# Extensibility guide: adding a fifth variant

![Extensibility diagram](diagrams/extensibility.png)

Source: [`diagrams/extensibility.dot`](diagrams/extensibility.dot) (Graphviz). The engine is the centre; every game is
an extension. The proof is in the tests: `test/unit/main/VariantRegistry.test.ts` plays a game that exists only
in the test folder through the real composition root, with no change to the engine or the use cases.

Example: **Hexa Fill** (paint cells under constraints, levels from JSON).

## 1. Files to CREATE

All under `src/domain/variants/hexa-fill/` unless noted. Copy the shape of `src/domain/variants/hexa-lines/`.

| File | Implements | Notes |
| --- | --- | --- |
| `HexaFillTypes.ts` | `FillCell`, `FillMove`, `FillState extends GameState<FillCell>` | State is a plain immutable object (the engine copies it with spread). Keep `rngState` in it if the game is random. |
| `HexaFillRules.ts` | `IGameRules<FillCell, FillMove, FillState>` | `validate` returns an i18n reason or `null`; `resolve` returns `{ state, events }`; never touch `score`/`outcome`. |
| `FillScoring.ts` | `IScoringPolicy<FillState>` | Points of one turn only. |
| `HexaFillFactory.ts` | `IVariantFactory<FillCell, FillMove, FillState>` | `gameId = 'hexa-fill'`, `progress = new LevelProgress()` (or `HighScoreProgress`), `createEngine(ctx)` returns `new GameEngine(rules, scoring, history)` with `NoHistory`, `UndoHistory(n)` or `UndoRedoHistory`. |
| `HexaFillLevelBuilder.ts` | Builder | Validates `LevelDefinition<FillSpec>` and builds the initial state; reject a spec whose `gameId` is not `hexa-fill`. |
| `src/adapters/presenters/FillCellPresenter.ts` | `ICellPresenter<FillCell>` | Maps a cell to `empty`, `fill` or `stack` (`docs/specs/render-contract-v1.md`). |
| `src/adapters/input/FillInputAdapter.ts` | `IInputAdapter` | Turns taps into `FillMove` and returns one of the existing `ControlsView` kinds (`tray`, `offer`, `directions`), so `GameScreen` needs no change. |
| `assets/levels/hexa-fill/fill-01.json …` | level envelope | Same header as every level: `gameId`, `levelId`, `order`, `version`, `spec`. |
| `test/unit/variants/hexa-fill/*.test.ts` | | Resolution rule and end condition, AAA, `should_X_when_Y`. |

## 2. Files to MODIFY (one line each)

1. `src/main/variants.ts` → `.register(new HexaFillFactory())`.
2. In the same file: `.register('hexa-fill', new FillCellPresenter())` and `.register('hexa-fill', new FillInputAdapter())`.
3. `src/infrastructure/i18n/messages.ts` → the game name and its reason keys (ES and EN).
4. API: nothing in code — the level validator registry gets one entry for `hexa-fill` (owner: API).

## 3. Files that must NOT change

`src/domain/engine/**`, `src/domain/board/**`, `src/domain/geometry/**`, `src/domain/history/**`,
`src/application/**`, `src/ui/screens/**`, `src/ui/components/BoardRenderer*`.
If a PR for a new game touches them, the design is wrong: open an issue for @latmedina instead.

## 4. Small rule changes the jury may ask for live

| Change | Where it goes | Engine touched? |
| --- | --- | --- |
| Bigger Lines board (radius 5) | `new HexaLinesRules(seed, 5)` in `HexaLinesFactory` | No |
| Another scoring formula | new class implementing `IScoringPolicy<LinesState>`, swapped in the factory | No |
| A new piece shape | one entry in `SHAPES` (`hexa-lines/PieceCatalog.ts`) | No |
| Merge target 4096 | `new HexaMergeFactory(4096)` | No |
| Undo for Lines | pass `new UndoHistory<LinesState>(1)` in `HexaLinesFactory` | No |
| Time limit on any game | a decorator over `IGameRules` (e.g. `TimedRulesDecorator`) wrapping the rules in the factory | No |

## 5. Class diagram

![Class diagram](diagrams/class-diagram.png)

Source: [`diagrams/class-diagram.dot`](diagrams/class-diagram.dot). Colours mark the Clean Architecture layer;
stereotypes mark the pattern; `<T>` parameters follow UML template notation.
