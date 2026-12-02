# Spec: Generic engine v1 (frozen 2026-12-02)

Owner: @latmedina · Reviewers: @Arnoldo182, @luisloaiza2
Status: **implemented** in `src/domain/engine`, `src/domain/history`, `src/domain/random`.

Every variant is an instantiation of this engine. If your variant needs something the
engine does not offer, open an issue and tag @latmedina **before** editing any file under
`src/domain/engine`, `src/domain/board`, `src/domain/history` or `src/application`.

## Types

| Type | File | Role |
| --- | --- | --- |
| `GameState<TCell>` | `engine/GameState.ts` | `board: IHexBoard<TCell>`, `score`, `outcome`. Every variant state extends it. |
| `IGameRules<TCell, TMove, TState extends GameState<TCell>>` | `engine/IGameRules.ts` | Strategy implemented by each variant: `initialState`, `validate`, `apply`, `resolve`, `outcome`. |
| `IScoringPolicy<TState>` | `scoring/IScoringPolicy.ts` | Points earned by ONE turn. The engine adds them to `score`. |
| `IHistoryPolicy<TState>` | `history/IHistoryPolicy.ts` | `NoHistory` (Lines, Sort), `UndoHistory(1)` (Merge), `UndoRedoHistory` (Fit). |
| `GameEngine<TCell, TMove, TState>` | `engine/GameEngine.ts` | The single engine. Template Method from `TurnTemplate`, Observer via `subscribe`. |
| `IRandom` / `SeededRandom` | `random/` | Injected PRNG (mulberry32) with `snapshot()`/`restore()`. |
| `IClock` | `time/IClock.ts` | Injected clock. |
| `IVariantFactory<TCell, TMove, TState>` | `IVariantFactory.ts` | Abstract Factory: `createEngine(VariantContext)`. |
| `LevelDefinition<TSpec>` | `IVariantFactory.ts` | Common level envelope: `gameId`, `levelId`, `order`, `version`, `spec`. |

## Turn (fixed order, `TurnTemplate.play`)

1. `check`: game must be `playing`, then `rules.validate(state, move)`; a non-null string rejects.
2. `rules.apply(state, move)`
3. `rules.resolve(state)` → `{ state, events }`
4. `scoring.score(before, resolved, events)` → points
5. engine writes `score = resolved.score + points`, then `outcome = rules.outcome(state)`
6. `history.record(before, after)`
7. publish rule events, then `MoveApplied`, `ScoreChanged` (if points ≠ 0), `Victory` / `GameOver`

`play` returns `{ ok: true, state, events, points }` or `{ ok: false, reason }`.
A rejected move changes nothing: state, history, score, RNG.

## Rules every variant must follow

- **States are plain immutable objects** (no classes): the engine copies them with spread.
  Never mutate a board, stack or array in place; return new ones (`board.with(...)`).
- **Rules never touch `score` or `outcome`.** Return points from your `IScoringPolicy` only.
- **Randomness lives in the state.** Keep the RNG snapshot (`rngState: number`) in your state and
  create `new SeededRandom(0)` + `restore(state.rngState)` inside `apply`/`resolve`, then store the
  new snapshot. Undo then restores the generator automatically.
- **Reasons are i18n keys**: `move.cellOccupied`, `move.outsideBoard`, `move.pieceDoesNotFit`, ...
- **No `if`/`switch` on `gameId`** in engine, board, application or `ui/screens`.
- `src/domain` imports nothing outside `src/domain` (dependency-cruiser enforces it).

## Bounded generics (README "Generic Engine" section)

- `TState extends GameState<TCell>` ties the board's cell type to the state, so `TCell` is used.
- Hexa Merge: `number` cannot implement an interface, so Merge uses
  `class Tile implements IMergeable<Tile> { constructor(readonly value: number) {} }` and a generic
  `SlideMerge<T extends IMergeable<T>>` strategy that slides and merges any mergeable cell.
  `HexBoard<Tile>` is equivalent to `HexBoard<int>` from the assignment; document this.
- Do not force `IMergeable` on `Color`, `PieceId` or `ColorStack`.

## How a variant plugs in

```
src/domain/variants/hexa-<name>/
  <Name>Types.ts       // TCell, TMove, TState extends GameState<TCell>
  <Name>Rules.ts       // implements IGameRules
  <Name>Scoring.ts     // implements IScoringPolicy
  <Name>Factory.ts     // implements IVariantFactory: shape + rules + scoring + history → new GameEngine(...)
  <Name>LevelBuilder.ts (Fit, Sort) // Builder: validates LevelDefinition<Spec> and builds the initial state
test/unit/variants/hexa-<name>/*.test.ts
```

Then one entry in `src/main/variants.ts` (factory + cell presenter + gesture adapter).
Reference implementation of the whole loop: `test/doubles/FakeVariant.ts` + `test/unit/engine/GameEngine.test.ts`.
