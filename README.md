# HexaBlock Suite

![CI](https://github.com/latmedina/hexablock-suite-app/actions/workflows/ci.yml/badge.svg)
![Tests](https://img.shields.io/badge/tests-unit%20%7C%20integration%20%7C%20ui%20%7C%20contract-blue)
![License](https://img.shields.io/badge/license-MIT-green)
[![Release](https://img.shields.io/github/v/release/latmedina/hexablock-suite-app)](https://github.com/latmedina/hexablock-suite-app/releases/latest)

## Description

**HexaBlock Suite** is a mobile suite of four casual hexagonal puzzle games — **Hexa Lines**, **Hexa Fit**, **Hexa Sort**, and **Hexa Merge** — built as instantiations of **one generic game engine**.

Built with **TypeScript**, **React Native (Expo)**, and **react-native-svg**, the app shares a single board model (`HexBoard<TCell>`), turn engine (`GameEngine<TCell, TMove, TState>`), renderer (`BoardRenderer`), and game screen (`GameScreen`) across all four variants. It includes touch gestures (drag-and-drop with live green/red placement previews in Lines, Fit, and Sort; 6-direction swipe in Merge), 25 hand-crafted JSON levels (15 Fit + 10 Sort), local persistence (`AsyncStorage`), synthesized music and sound effects with persistent mute controls, full **Spanish / English** i18n, and optional JWT account synchronization and global leaderboards backed by **[hexablock-suite-api](https://github.com/latmedina/hexablock-suite-api)**.

## Demo / Screenshots

**Try it on Android:** download `HexaBlock-Suite-<version>.apk` from the [latest GitHub Release](https://github.com/latmedina/hexablock-suite-app/releases/latest) and open it on a phone (allow installing unknown apps), or drag it onto an Android Studio emulator. Every Release APK is built on GitHub Actions by [`release-apk.yml`](.github/workflows/release-apk.yml) (`expo prebuild` + Gradle) when a `v*` tag is pushed.

Rendered directly from live `GameEngine` sessions through each variant's `ICellPresenter<TCell>` and the shared `BoardRenderer` geometry and theme:

| Hexa Lines (Endless · Radius 4) | Hexa Fit (15 Levels · Exact Cover) |
| :---: | :---: |
| ![Hexa Lines preview](docs/screenshots/hexa-lines.svg) | ![Hexa Fit preview](docs/screenshots/hexa-fit.svg) |
| **Hexa Sort (10 Levels · FIFO Cascade)** | **Hexa Merge (Endless · 6-Direction Slide)** |
| ![Hexa Sort preview](docs/screenshots/hexa-sort.svg) | ![Hexa Merge preview](docs/screenshots/hexa-merge.svg) |

## Architecture

The application follows **Clean Architecture** with four concentric layers. Dependencies strictly point inwards and **Layer 4 (`src/ui`, `src/infrastructure`) never imports Layer 1 (`src/domain`) directly** (`src/ui` talks exclusively to Layer 3 `src/adapters`). All rules are enforced automatically on every pull request by `dependency-cruiser` (`npm run lint:arch`, checking `src` and `App.tsx`).

| Layer | Folder | Responsibility |
| --- | --- | --- |
| 1. Entities (Domain) | [`src/domain`](src/domain) | Generic hex geometry, `HexBoard<TCell>`, `GameEngine`, history policies, scoring, and the 4 game variants (zero external dependencies) |
| 2. Use Cases (Application) | [`src/application`](src/application) | Generic `IUseCase<TInput, TOutput>` use cases, ports (DIP), and SOLID AOP decorators |
| 3. Interface Adapters | [`src/adapters`](src/adapters) | Cell presenters, input adapters (with placement previews), `GameSessionViewModel`, `AudioFacade`, `HttpApiClient`, `SessionManager`, repository adapters |
| 4. Frameworks & Drivers | [`src/infrastructure`](src/infrastructure), [`src/ui`](src/ui) | React Native / Expo UI (`BoardRenderer`, `GameScreen`, menu/account/ranking screens), `expo-audio`, `AsyncStorage`, `fetch` transport, ES/EN messages |
| Composition Root | [`src/main`](src/main) | Concrete wiring (`container.ts`), variant/presenter/input registries (`variants.ts`), S-T-A-S AOP helpers (`aspects.ts`), audio bootstrap (`audio.ts`) |

![Clean Architecture Diagram](docs/diagrams/clean-architecture.png)

Editable source: [`docs/diagrams/clean-architecture.drawio`](docs/diagrams/clean-architecture.drawio).

## Generic Engine & Extensibility

One engine runs all four games. A variant is never a copy of the engine — it is a cohesive family of objects plugged into the generic contracts.

![Class Diagram](docs/diagrams/class-diagram.png)

Editable source: [`docs/diagrams/class-diagram.dot`](docs/diagrams/class-diagram.dot).

| Generic type | Source | Role |
| --- | --- | --- |
| `HexBoard<TCell>` | [`HexBoard.ts`](src/domain/board/HexBoard.ts) | Immutable hex board over any `IBoardShape` (`HexagonShape` or arbitrary `CustomShape`). `with()` returns a new board. |
| `GameState<TCell>` | [`GameState.ts`](src/domain/engine/GameState.ts) | Base state (`board: IHexBoard<TCell>`, `score`, `outcome`). Every variant state extends it. |
| `IGameRules<TCell, TMove, TState extends GameState<TCell>>` | [`IGameRules.ts`](src/domain/engine/IGameRules.ts) | Variant rules contract: `initialState`, `validate`, `apply`, `resolve`, `outcome`. |
| `GameEngine<TCell, TMove, TState>` | [`GameEngine.ts`](src/domain/engine/GameEngine.ts) | Single turn loop: validate → apply → resolve → score → evaluate → notify. |
| `IPieceSource<TPiece>` | [`IPieceSource.ts`](src/domain/pieces/IPieceSource.ts) | Seeded random or level-defined piece/stack generator (`StackTraySource`, tray dealers). |
| `IScoringPolicy<TState>` | [`IScoringPolicy.ts`](src/domain/scoring/IScoringPolicy.ts) | Points earned during a single turn. |
| `IHistoryPolicy<TState>` | [`IHistoryPolicy.ts`](src/domain/history/IHistoryPolicy.ts) | Interchangeable history: `NoHistory`, `UndoHistory(n)`, `UndoRedoHistory`. |
| `IVariantFactory<TCell, TMove, TState>` | [`IVariantFactory.ts`](src/domain/IVariantFactory.ts) | Abstract Factory producing a coherent engine and progress model for one `gameId`. |
| `ICellPresenter<TCell>` | [`CellVisual.ts`](src/adapters/presenters/CellVisual.ts) | Maps any cell value to one of three visuals (`empty`, `fill`, `stack`) for the single `BoardRenderer`. |

| Variant | `TCell` | `TMove` | Board Shape | Progress Model | History |
| --- | --- | --- | --- | --- | --- |
| **Hexa Lines** | `Color` | `{ pieceIndex, anchor }` | Hexagon radius 4 (61 cells) | `HighScoreProgress` | `NoHistory` |
| **Hexa Fit** | `PieceId` | `place` / `remove` / `rotate` | Arbitrary `CustomShape` per level (15 levels) | `LevelProgress` (1–3★) | `UndoRedoHistory` (unlimited) |
| **Hexa Sort** | `ColorStack` | `{ at }` | Hexagon radius 2 (19 cells, 10 levels) | `LevelProgress` | `NoHistory` |
| **Hexa Merge** | `Tile` (`IMergeable<Tile>`) | `{ direction }` (6 axes) | Hexagon radius 2 (19 cells) | `HighScoreProgress` | `UndoHistory(1)` |

### Bounded generics and rationale

- **`TState extends GameState<TCell>`**: binds the board's cell type to the state so `GameEngine` and `IGameRules` agree at compile time on what a cell contains (zero casts, LSP preserved).
- **`SlideMerge<T extends IMergeable<T>>`** ([`SlideMerge.ts`](src/domain/variants/hexa-merge/SlideMerge.ts)): requires only the two operations needed to slide and merge (`canMergeWith`, `mergeWith`), without forcing `Color`, `PieceId`, or `ColorStack` to implement unrelated methods (ISP).
- **`Tile implements IMergeable<Tile>`** ([`Tile.ts`](src/domain/variants/hexa-merge/Tile.ts)): TypeScript primitives cannot implement interfaces, so `Hexa Merge`'s integer power-of-2 cell is wrapped in an immutable `Tile` value object.

![Extensibility Diagram](docs/diagrams/extensibility.png)

Step-by-step guide to add a 5th game without touching the engine (plus live rule-change matrix): **[`docs/EXTENSIBILITY.md`](docs/EXTENSIBILITY.md)** (source: [`docs/diagrams/extensibility.dot`](docs/diagrams/extensibility.dot)).

## Scoring System

Each variant injects its own `IScoringPolicy<TState>` (full frozen specification in [`docs/specs/game-rules-v1.md`](docs/specs/game-rules-v1.md)):

| Variant | Policy Class | Scoring Formula & Stars |
| --- | --- | --- |
| **Hexa Lines** | [`LineClearScoring`](src/domain/variants/hexa-lines/LineClearScoring.ts) | `cellsPlaced + 10 × uniqueCellsCleared × linesCleared + 20 × (streak − 1)` (streak resets on non-clearing turns) |
| **Hexa Fit** | [`FitScoring`](src/domain/variants/hexa-fit/FitScoring.ts) | `max(100, 1000 − 20 × (moves − par) − seconds)`; **3★** `moves ≤ par` and `time ≤ timeLimitSec`, **2★** `moves ≤ 2 × par`, **1★** completed |
| **Hexa Sort** | [`SortScoring`](src/domain/variants/hexa-sort/SortScoring.ts) | `10 × tilesRemoved × cascadeDepth` per cleared run (`≥ 10` matching tiles on top; `+1` goal per clear) |
| **Hexa Merge** | [`MergeScoring`](src/domain/variants/hexa-merge/MergeScoring.ts) | Sum of merged tile values produced in the turn (e.g. merging `4+4` and `2+2` awards `12`) |

## Design Patterns

All three GoF families are represented, anchored by the mandatory **Strategy** and **Abstract Factory** patterns:

| Category | Pattern | Implementation | Why here |
| --- | --- | --- | --- |
| Creational | **Abstract Factory** | [`IVariantFactory`](src/domain/IVariantFactory.ts), [`HexaLinesFactory`](src/domain/variants/hexa-lines/HexaLinesFactory.ts), [`HexaFitFactory`](src/domain/variants/hexa-fit/HexaFitFactory.ts), [`HexaSortFactory`](src/domain/variants/hexa-sort/HexaSortFactory.ts), [`HexaMergeFactory`](src/domain/variants/hexa-merge/HexaMergeFactory.ts) | Builds a coherent family (shape, rules, scoring, history, progress) per variant so incompatible parts can never be mixed. |
| Creational | **Builder** | [`FitLevelBuilder`](src/domain/variants/hexa-fit/FitLevelBuilder.ts), [`SortLevelBuilder`](src/domain/variants/hexa-sort/SortLevelBuilder.ts) | Validates JSON level envelopes and assembles complex initial board states step by step. |
| Creational | **Prototype** | Immutable states + [`MoveCommand`](src/domain/history/MoveCommand.ts) | Snapshots and undo/redo preserve immutable before/after states without deep cloning. |
| Creational | **Singleton (DI scope)** | [`AudioFacade`](src/main/audio.ts), [`SessionManager`](src/main/container.ts) | Single lifecycle instance wired once in the Composition Root (no global static state). |
| Structural | **Composite** | [`CellShape` / `CompositeShape`](src/domain/variants/hexa-fit/PieceShape.ts) | Models Hexa Fit polyhex pieces uniformly as recursive compositions of cells supporting 60° rotation. |
| Structural | **Decorator (AOP)** | [`AuthorizationUseCaseDecorator`](src/application/aspects/AuthorizationUseCaseDecorator.ts), [`LoggingUseCaseDecorator`](src/application/aspects/LoggingUseCaseDecorator.ts), [`ProfilingUseCaseDecorator`](src/application/aspects/ProfilingUseCaseDecorator.ts), [`RetryUseCaseDecorator`](src/application/aspects/RetryUseCaseDecorator.ts), [`SyncResultUseCaseDecorator`](src/application/use-cases/sync/SyncResultUseCaseDecorator.ts) | Composes cross-cutting concerns around any `IUseCase<TIn, TOut>` without touching use case code. |
| Structural | **Facade** | [`AudioFacade`](src/adapters/audio/AudioFacade.ts) | Exposes `load`, `play`, `toggleMusic`, and `toggleEffects` while hiding Expo players and storage adapters. |
| Structural | **Adapter** | [`AsyncStorageProgressRepository`](src/adapters/repositories/AsyncStorageProgressRepository.ts), [`HttpApiClient`](src/adapters/http/HttpApiClient.ts), [`CachedRemoteLevelRepository`](src/adapters/repositories/CachedRemoteLevelRepository.ts), [`InMemoryGameSessions`](src/adapters/repositories/InMemoryGameSessions.ts), [`IInputAdapter`](src/adapters/input/InputAdapter.ts) | Keeps Layer 2 ports decoupled from AsyncStorage, HTTP `fetch`, bundled JSON, and touch intents. |
| Behavioral | **Strategy** | [`IGameRules`](src/domain/engine/IGameRules.ts), [`IScoringPolicy`](src/domain/scoring/IScoringPolicy.ts), [`IHistoryPolicy`](src/domain/history/IHistoryPolicy.ts), [`ICellPresenter`](src/adapters/presenters/CellVisual.ts), [`IInputAdapter`](src/adapters/input/InputAdapter.ts), [`SlideMerge`](src/domain/variants/hexa-merge/SlideMerge.ts) | Injects every varying rule, scoring formula, preview, and presenter so `GameEngine` and `GameScreen` never branch on `gameId`. |
| Behavioral | **Template Method** | [`TurnTemplate.play`](src/domain/engine/TurnTemplate.ts) | Fixes the exact turn skeleton (validate → apply → resolve → score → evaluate → notify) once for all variants. |
| Behavioral | **Observer** | [`GameEngine.subscribe`](src/domain/engine/GameEngine.ts), [`GameAudioObserver`](src/adapters/audio/GameAudioObserver.ts), [`GameSessionViewModel.subscribe`](src/adapters/viewmodels/GameSessionViewModel.ts) | Decouples audio playback and React UI updates from domain turn execution. |
| Behavioral | **Command** | [`MoveCommand`](src/domain/history/MoveCommand.ts), [`UndoHistory` / `UndoRedoHistory`](src/domain/history/histories.ts) | Encapsulates reversible moves for Fit's unlimited undo/redo and Merge's single-move undo. |
| Behavioral | **Iterator** | [`IHexBoard.line()` / `ray()` / `ring()`](src/domain/board/HexBoard.ts) | Traverses 3 axes (Lines) and 6 slide rays (Merge) without exposing the underlying cell `Map`. |
| — | **Null Object** | [`NoHistory`](src/domain/history/histories.ts), [`SilentAudioPlayer`](src/infrastructure/audio/SilentAudioPlayer.ts) | Eliminates null checks for games without undo and headless tests without sound. |

### Representative pattern snippets

**Abstract Factory + Strategy** ([`HexaSortFactory.ts`](src/domain/variants/hexa-sort/HexaSortFactory.ts)):

```ts
export class HexaSortFactory implements IVariantFactory<ColorStack, HexaSortMove, HexaSortState> {
  readonly gameId = 'hexa-sort';
  readonly progress: IProgressModel = new LevelProgress();

  createEngine(context: VariantContext): IGameEngine<HexaSortMove, HexaSortState> {
    const spec = context.level ? new SortLevelBuilder().validate(context.level) : undefined;
    return new GameEngine(new HexaSortRules({ seed: context.seed, spec }), new SortScoring(), new NoHistory());
  }
}
```

**Composite** ([`PieceShape.ts`](src/domain/variants/hexa-fit/PieceShape.ts)):

```ts
export class CompositeShape implements IPieceShape {
  constructor(private readonly parts: readonly IPieceShape[]) {}
  cells(): readonly HexCoord[] {
    return this.parts.flatMap(part => part.cells());
  }
  rotate60CW(): IPieceShape {
    return new CompositeShape(this.parts.map(part => part.rotate60CW()));
  }
}
```

## SOLID Principles

| Principle | Real example in the codebase |
| --- | --- |
| **S**ingle Responsibility | [`HexaLinesRules`](src/domain/variants/hexa-lines/HexaLinesRules.ts) decides move legality and line clearing; [`LineClearScoring`](src/domain/variants/hexa-lines/LineClearScoring.ts) computes points; [`GameEngine`](src/domain/engine/GameEngine.ts) orchestrates the turn; [`AsyncStorageProgressRepository`](src/adapters/repositories/AsyncStorageProgressRepository.ts) handles persistence. |
| **O**pen/Closed | Adding a fifth variant requires a new folder plus one `.register(...)` line in [`src/main/variants.ts`](src/main/variants.ts). The test `should_play_a_new_variant_end_to_end_when_only_its_factory_is_added` proves `GameEngine` and use cases stay closed. |
| **L**iskov Substitution | Every `IGameRules` implementation substitutes cleanly in `GameEngine`; [`GameEngine.test.ts`](test/unit/engine/GameEngine.test.ts) runs against a pure fake double (`test/doubles/FakeVariant.ts`) with zero variant conditionals. |
| **I**nterface Segregation | Undo and redo are optional capabilities exposed via `engine.capabilities()`; Hexa Lines and Hexa Sort never implement empty `undo()`/`redo()` methods. Ports like `ISession`, `IClock`, and `ILogger` stay minimal. |
| **D**ependency Inversion | Layer 2 use cases depend exclusively on ports (`IVariantCatalog`, `IGameSessions`, `IProgressRepository`, `IApiClient`, `ISession`); [`src/main/container.ts`](src/main/container.ts) injects implementations and `dependency-cruiser` blocks inward violations in CI. |

```ts
// ISP + DIP + OCP in GameEngine (src/domain/engine/GameEngine.ts):
// History, rules and scoring are injected abstractions; undo/redo capabilities exist only when supported.
export class GameEngine<TCell, TMove, TState extends GameState<TCell>>
  extends TurnTemplate<TMove, TState>
  implements IGameEngine<TMove, TState>
{
  constructor(
    private readonly rules: IGameRules<TCell, TMove, TState>,
    private readonly scoring: IScoringPolicy<TState>,
    private readonly history: IHistoryPolicy<TState> = new NoHistory<TState>(),
  ) { super(); }
}
```

## AOP

Five cross-cutting aspects are implemented using **AOP by design** (Mark Seemann, Cap. 10 — SOLID Decorator pattern over the single generic contract [`IUseCase<TInput, TOutput>`](src/application/use-cases/IUseCase.ts), with **zero** AOP libraries or compile-time weaving). Because the game and progress use cases are generic, wrapping a single use case applies the aspect uniformly to all four variants.

| Aspect | Class | Concern |
| --- | --- | --- |
| Authorization (Security) | [`AuthorizationUseCaseDecorator`](src/application/aspects/AuthorizationUseCaseDecorator.ts) | Rejects unauthenticated calls with `ApplicationError('auth.required')` before logging, profiling, or retrying. |
| Logging & tracing | [`LoggingUseCaseDecorator`](src/application/aspects/LoggingUseCaseDecorator.ts) | Logs input summary, output summary, and duration of every use case while redacting credentials and personal data. |
| Performance profiling | [`ProfilingUseCaseDecorator`](src/application/aspects/ProfilingUseCaseDecorator.ts) | Records execution time and success rate per use case through `IMetrics`. |
| Fault tolerance (Retry) | [`RetryUseCaseDecorator`](src/application/aspects/RetryUseCaseDecorator.ts) | Retries unexpected infrastructure failures (network/storage) with exponential backoff; expected errors fail fast. |
| Cloud result sync | [`SyncResultUseCaseDecorator`](src/application/use-cases/sync/SyncResultUseCaseDecorator.ts) | Triggers best-effort remote progress sync and leaderboard score submission when an authenticated session finishes a game. |

Aspects are composed in **S-T-A-S nesting order** (`Authorization` outermost → `Logging` → `Profiling` → `Retry` → `UseCase`) through DRY generic helpers in [`src/main/aspects.ts`](src/main/aspects.ts):

```ts
export const traced = <TIn, TOut>(useCase: IUseCase<TIn, TOut>, name: string, deps: AspectDeps): IUseCase<TIn, TOut> =>
  new LoggingUseCaseDecorator(new ProfilingUseCaseDecorator(useCase, name, deps.clock, deps.metrics), name, deps.logger, deps.clock);

export const authorized = <TIn, TOut>(
  useCase: IUseCase<TIn, TOut>,
  session: ISession,
  name: string,
  deps: AspectDeps,
  retry: RetryOptions = { attempts: 2, baseDelayMs: 200 },
): IUseCase<TIn, TOut> =>
  new AuthorizationUseCaseDecorator(
    traced(new RetryUseCaseDecorator(useCase, retry, deps.delay), name, deps),
    session,
  );
```

## Getting Started

### Download Android APK (Release v1.0.1)

Install the prebuilt Android APK containing all four playable variants, offline levels, and live cloud sync against Render:

- **GitHub Release:** [HexaBlock Suite `v1.0.1`](https://github.com/latmedina/hexablock-suite-app/releases/tag/v1.0.1)
- **Direct APK download:** [`HexaBlock-Suite-v1.0.1.apk`](https://github.com/latmedina/hexablock-suite-app/releases/download/v1.0.1/HexaBlock-Suite-v1.0.1.apk)

> **Note:** The public API runs on Render's free tier (`https://hexablock-suite-api.onrender.com`). The first login or leaderboard request after 15 minutes of inactivity may take ~30 seconds while the server wakes up.

### Prerequisites

- **Node.js 22+** and **npm 10+**
- **Expo Go** on Android/iOS or an Android emulator
- *(Optional, for local backend development)* **[hexablock-suite-api](https://github.com/latmedina/hexablock-suite-api)** — by default the app connects to the deployed public API at **`https://hexablock-suite-api.onrender.com`** (Swagger UI: **`https://hexablock-suite-api.onrender.com/docs`**)

### Run locally

```bash
npm ci
npm start
```

- Scan the QR code with **Expo Go** (or press `a` for Android emulator).
- Account login, cloud progress sync, and global leaderboards work out of the box against the public Render API (`https://hexablock-suite-api.onrender.com`). To target a local backend instance instead, set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:3000` before `npm start` or update **Settings → API server URL** directly inside the app.

## Running Tests

Core domain, use case, aspect, persistence, and sync suites follow the **3-layer test architecture** under the Classical School (real domain rules and in-memory doubles, zero external network/DB calls):
1. **Layer 1 — Clean Test (`it`):** ubiquitous `should_<expected>_when_<condition>` AAA behavior specs with zero constructor or assertion clutter.
2. **Layer 2 — Testing API (Fluent Builder):** non-static `given… / when… / then…` builders in [`test/support/builders/`](test/support/builders/) confining structural coupling (`sut`, doubles, error capture, assertions).
3. **Layer 3 — Object Mother:** static factories in [`test/support/mothers/`](test/support/mothers/) returning fresh domain inputs per call.

```bash
npm test                 # unit + integration + UI (RNTL) + consumer Pact contract tests
npm run test:coverage    # Jest suite with coverage report
npm run typecheck        # strict TypeScript check (tsc --noEmit)
npm run lint:arch        # Clean Architecture dependency rule (dependency-cruiser)
npm run lint:tests       # validates should_<expected>_when_<condition> naming across all tests
```

## AI Usage Documentation

All significant AI-assisted design, implementation, and testing tasks — including tools, literal prompts, team modifications, lessons learned, and critical evaluation — are documented in **[`AI_USAGE.md`](AI_USAGE.md)**. Agent rules and architecture constraints live in [`AGENTS.md`](AGENTS.md) and [`docs/agents/README.md`](docs/agents/README.md).

## Contributing

- **Branches:** `main` (protected releases), `develop` (protected integration), and short-lived feature branches per issue (`feat/<id>-<name>`, `fix/...`, `docs/...`).
- **Pull Requests:** open a PR targeting `develop` with `Closes #<issue>`; requires **1 peer approval** and green CI (`quality`, `commitlint`, `agent-factory`). Squash merge.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org) in English, validated by [`commitlint.config.js`](commitlint.config.js) (e.g. `feat(engine): add generic HexBoard with axial coordinates`).
- **Requirements & Tests:** feature specs live in `docs/specs/` (status tracked in [`docs/specs/REQUIREMENTS.md`](docs/specs/REQUIREMENTS.md)); test titles follow `should_<expected>_when_<condition>` (`npm run lint:tests`).
- **Ownership:** module owners review changes to their modules ([`CODEOWNERS`](.github/CODEOWNERS)).

## License

[MIT](LICENSE)
