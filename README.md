# HexaBlock Suite

![CI](https://github.com/latmedina/hexablock-suite-app/actions/workflows/ci.yml/badge.svg)
![Tests](https://img.shields.io/badge/tests-unit%20%7C%20integration%20%7C%20ui%20%7C%20contract-blue)
![License](https://img.shields.io/badge/license-MIT-green)

Four casual hexagonal puzzle games (Hexa Lines, Hexa Fit, Hexa Sort, Hexa Merge) built as
instantiations of **one generic game engine**. Mobile app written in TypeScript with React Native
(Expo). Backend: [hexablock-suite-api](https://github.com/latmedina/hexablock-suite-api).

> Status (2026-12-02): engine, board and render contract merged; Hexa Lines, Hexa Merge, use cases,
> AOP and audio in review (PRs #54–#59); Fit, Sort, UI and API in progress. Sections marked TODO
> are filled as the project advances.

## Demo / Screenshots

TODO: one GIF per variant.

## Architecture

Clean Architecture with four concentric layers; dependencies only point inwards and the rule is
enforced in CI by dependency-cruiser (`npm run lint:arch`).

| Layer | Folder |
| --- | --- |
| Entities | `src/domain` |
| Use cases | `src/application` |
| Interface adapters | `src/adapters` |
| Frameworks & drivers | `src/infrastructure`, `src/ui` |
| Composition root | `src/main` |

![Clean Architecture Diagram](docs/diagrams/clean-architecture.png)

Editable source: [docs/diagrams/clean-architecture.drawio](docs/diagrams/clean-architecture.drawio).

## Generic Engine

One engine runs the four games. A game is not a copy of the engine but a set of objects plugged into it.

![Class diagram](docs/diagrams/class-diagram.png)

| Generic type | Role |
| --- | --- |
| `HexBoard<TCell>` | Immutable hex board over any `IBoardShape` (regular hexagon or an arbitrary figure). `with()` returns a new board. |
| `GameState<TCell>` | `board: IHexBoard<TCell>`, `score`, `outcome`. Every variant state extends it. |
| `IGameRules<TCell, TMove, TState extends GameState<TCell>>` | The variant's rules: `validate`, `apply`, `resolve`, `outcome`. |
| `GameEngine<TCell, TMove, TState>` | The single turn loop: validate → apply → resolve → score → evaluate → notify. |
| `IScoringPolicy<TState>` | Points earned by one turn. |
| `IHistoryPolicy<TState>` | `NoHistory`, `UndoHistory(n)`, `UndoRedoHistory`. |
| `IVariantFactory<TCell, TMove, TState>` | Builds a coherent engine for one game. |
| `ICellPresenter<TCell>` | Turns a cell into one of three visuals (`empty`, `fill`, `stack`) for the single `BoardRenderer`. |

| Game | `TCell` | `TMove` | History |
| --- | --- | --- | --- |
| Hexa Lines | `Color` | `{ pieceIndex, anchor }` | none |
| Hexa Fit | `PieceId` | place / remove / rotate | unlimited undo + redo |
| Hexa Sort | `ColorStack` | `{ at }` | none |
| Hexa Merge | `Tile` | `{ direction }` | undo 1 |

### Type constraints and why

- `TState extends GameState<TCell>`: ties the board's cell type to the state, so the engine and the rules agree on what a cell is. Without it, `TCell` would be decorative.
- `SlideMerge<T extends IMergeable<T>>`: the slide-and-merge strategy needs exactly two abilities from a cell (compare with a neighbour, merge with it). The bound asks for those and nothing more; `Color`, `PieceId` and `ColorStack` are never forced to implement it.
- `number` cannot implement an interface in TypeScript, so the assignment's `int` cell for Hexa Merge is wrapped in an immutable `Tile implements IMergeable<Tile>`. `HexBoard<Tile>` is equivalent to `HexBoard<int>`: one value per cell.
- States are plain immutable objects: undo stores references to the before/after states (cheap Prototype), and the engine adds `score`/`outcome` with a spread copy.

How to add a fifth game without touching the engine: [docs/EXTENSIBILITY.md](docs/EXTENSIBILITY.md).

## Design Patterns

| Category | Pattern | Class | Why here |
| --- | --- | --- | --- |
| Creational | Abstract Factory | `IVariantFactory`, `HexaLinesFactory`, `HexaMergeFactory` | Each game needs a coherent family (shape, rules, scoring, history) that must not be mixed with another game's. |
| Creational | Prototype | immutable states + `MoveCommand` | Undo and previews keep whole states without deep copies. |
| Creational | Singleton (DI scope) | `AudioFacade` created once in `src/main/container.ts` | One sound system for the app, without a global static. |
| Creational | Builder | `FitLevelBuilder`, `SortLevelBuilder` *(GAME-02/03)* | Levels are validated and assembled from a JSON spec. |
| Structural | Decorator | `LoggingUseCaseDecorator`, `ProfilingUseCaseDecorator`, `RetryUseCaseDecorator` | Cross-cutting concerns (AOP) without editing use cases. |
| Structural | Facade | `AudioFacade` | The settings screen sees `toggleMusic`/`play`, not players and storage. |
| Structural | Adapter | `InMemoryGameSessions`, HTTP and storage adapters *(SYNC-01, DATA-01)* | Ports in the application, technology outside. |
| Structural | Composite | Fit pieces made of cells *(GAME-02)* | A piece is treated as one unit while being several cells. |
| Behavioral | Strategy | `IGameRules`, `IScoringPolicy`, `IHistoryPolicy`, `ICellPresenter`, `SlideMerge` | What changes between games is injected; the engine never asks which game it runs. |
| Behavioral | Template Method | `TurnTemplate.play` | The turn order is fixed in one place for every game. |
| Behavioral | Observer | `GameEngine.subscribe`, `GameAudioObserver` | UI, sound and analytics react to domain events without coupling to the engine. |
| Behavioral | Command | `MoveCommand` in `UndoHistory` / `UndoRedoHistory` | Fit's unlimited undo/redo and Merge's single undo. |
| Behavioral | Iterator | `IHexBoard.line()`, `ray()`, `ring()` | Lines on 3 axes (Lines) and slide rays (Merge) without exposing storage. |
| — | Null Object | `NoHistory`, `SilentAudioPlayer` | Games without undo and tests without sound need no `if`. |

## SOLID Principles

| Principle | Real example |
| --- | --- |
| **S**ingle responsibility | `HexaLinesRules` decides what is legal; `LineClearScoring` decides points; `GameEngine` only orders the turn. A scoring change touches one class. |
| **O**pen/closed | A new game is a new folder plus one `register(...)` line in `src/main/variants.ts`; the test `should_play_a_new_variant_end_to_end_when_only_its_factory_is_added` proves the engine and use cases stay closed. |
| **L**iskov substitution | `GameEngine` works the same with any `IGameRules`; the engine tests use a fake variant (`test/doubles/FakeVariant.ts`) instead of a real game. |
| **I**nterface segregation | Undo and redo are capabilities: `engine.capabilities()` returns `undo`/`redo` only when the history policy supports them, so Hexa Lines implements no empty `undo()`. |
| **D**ependency inversion | Use cases depend on ports (`IVariantCatalog`, `IGameSessions`, `ILogger`, `IClock`); the composition root injects the implementations. `src/domain` imports nothing outside itself (dependency-cruiser in CI). |

## AOP

Three aspects, implemented with the SOLID strategy (no AOP library): each is a Decorator that implements `IUseCase<TIn, TOut>` and wraps another one. Because the game use cases are generic, one aspect covers the four games.

| Aspect | Class | Concern |
| --- | --- | --- |
| Logging and tracing | `LoggingUseCaseDecorator` | Input, output and duration of every use case; credentials and personal data are redacted. |
| Performance metrics | `ProfilingUseCaseDecorator` | Duration and success per use case through `IMetrics`. |
| Centralised error handling | `RetryUseCaseDecorator` | Retries unexpected failures (network, storage) with exponential backoff; expected errors are rethrown at once. |

They are composed in `src/main/container.ts`; no use case calls a logger or a timer.

```ts
new LoggingUseCaseDecorator(new ProfilingUseCaseDecorator(applyMove, 'ApplyMove', clock, metrics), 'ApplyMove', logger, clock);
new RetryUseCaseDecorator(saveProgress, { attempts: 3, baseDelayMs: 300 }, delay);
```

## Getting Started

Prerequisites: Node.js 22, npm 10, Expo Go or an Android emulator.

```bash
npm ci
npm start
```

## Running Tests

```bash
npm test              # all tests
npm run test:coverage
npm run typecheck
npm run lint:arch     # Clean Architecture dependency rule
```

## AI Usage Documentation

See [AI_USAGE.md](AI_USAGE.md). Rules for AI agents: [AGENTS.md](AGENTS.md), plus one `AGENTS.md` per module. Module map, owners and supported tools (Claude Code, Codex, Gemini CLI, OpenRouter models): [docs/agents/README.md](docs/agents/README.md).

## Contributing

- Branches: `main` (releases, protected), `develop` (integration, protected), and one short-lived branch per issue: `feat/<id>-<name>`, `fix/...`, `docs/...`.
- Every task is a GitHub issue. Open a PR to `develop` with `Closes #<issue>`; one approval from another member and green CI are required. Squash merge.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org) in English, validated by commitlint, e.g. `feat(engine): add generic HexBoard with axial coordinates`.
- Each feature starts from a spec in `docs/specs/`; status of every requirement in [docs/specs/REQUIREMENTS.md](docs/specs/REQUIREMENTS.md).
- Test names follow `should_<expected>_when_<condition>` (`npm run lint:tests`).
- Module owners review changes to their module ([CODEOWNERS](.github/CODEOWNERS)).

## License

[MIT](LICENSE)
