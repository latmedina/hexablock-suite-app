# Requirements tracker

Single list of what the assignment asks for and where it stands. Ownership follows the plan of 2026-12-01 (see GitHub issues). Agents read this to know what exists
and what does not. Update the status in the same PR that changes it.

Status: `todo` · `doing` · `done`

## Functional (app)

| # | Requirement (assignment section) | Package | Owner | Status |
| --- | --- | --- | --- | --- |
| RF01 | Home with suite name, settings and selector of the 4 games (5.1) | UI-01 | @Arnoldo182 | done (`GameMenuScreen`, `SettingsScreen`) |
| RF02 | Level select for Hexa Fit and Hexa Sort with progress and locked levels (5.1) | UI-01 | @Arnoldo182 | done (`LevelSelectScreen`, `GetGameProgressUseCase`) |
| RF03 | Generic engine shared by the 4 variants (3.1, 5.1) | CORE-02 | @latmedina | done (`HexBoard<TCell>`, `GameEngine`, `BoardRenderer`, `GameScreen`) |
| RF04 | Hexa Lines playable, endless, high score (1.1) | P4 | @latmedina | done (tap + drag-and-drop preview) |
| RF05 | Hexa Merge playable, endless, seeded RNG, undo 1 move (1.4) | P4 | @latmedina | done (6-direction swipe + `DirectionPad`) |
| RF06 | Hexa Fit, 15 hand-made levels from config, undo/redo, stars (1.2) | P5, P6 | @Arnoldo182 | done (15 JSON levels, drag + preview, undo/redo) |
| RF07 | Hexa Sort, 10 hand-made levels from config (1.3) | GAME-03, LEVEL-02 | @luisloaiza2 | done (10 JSON levels v2 with multi-stack goals, 3D cascade animations, drag + preview) |
| RF08 | Scoring per variant, documented (5.1) | P4, P5 | variant owner | done (implemented + `docs/specs/game-rules-v1.md`) |
| RF09 | Victory screen (next level / new game) and defeat screen (retry) (5.1) | P8 | @Arnoldo182 | done (`GameScreen` overlays + RNTL tests) |
| RF10 | Local progress per variant: levels, stars, scores (5.1) | P8 | @luisloaiza2 | done (`AsyncStorageProgressRepository`, `RecordGameResultUseCase`) |
| RF11 | Sound effects and music with mute (5.1) | AUD-01 | @latmedina | done (`AudioFacade`, `GameAudioObserver`, `NativeAudioPlayer`) |
| RF12 | Spanish and English (5.1) | P8 | @Arnoldo182 | done (`src/infrastructure/i18n/messages.ts`) |
| RF13 | Login/registration and progress sync with the API | P8, P9 | @luisloaiza2 | done (`LoginScreen`, `LeaderboardScreen`, JWT sync, PR #77) |

## Non-functional

| # | Requirement | Package | Owner | Status |
| --- | --- | --- | --- | --- |
| RNF01 | Generic types with documented bounds (3.1) | P1–P3 | @latmedina | done (`TState extends GameState<TCell>`, `SlideMerge<T extends IMergeable<T>>`) |
| RNF02 | Clean Architecture, dependency rule checked in CI (3.4) | P10 | everyone | done (`dependency-cruiser`: inward + Layer 4 ↛ Domain + UI → Adapters-only, 0 violations) |
| RNF03 | Strategy + Abstract Factory, patterns of the 3 GoF families (3.3) | all | everyone | done (13 GoF patterns + Null Object) |
| RNF04 | 3+ aspects as decorators over the generic use case (3.5) | P7 | @latmedina | done (5 decorators in S-T-A-S Composition Root order across game, progress, sync, auth and levels) |
| RNF05 | Unit (AAA, should_X_when_Y), integration, UI, Pact tests in CI (3.6) | all | everyone | done (3-layer Test API + Object Mother across core suites, CI green) |
| RNF06 | Class, Clean layers and extensibility diagrams in `docs/diagrams` (4) | P10 | see plan | done (`.dot`/`.drawio` + `.png`) |
| RNF07 | `docs/EXTENSIBILITY.md` with real class names (3.1) | P10 | @latmedina | done (`docs/EXTENSIBILITY.md` + 5th variant test) |
| RNF08 | README in English with all sections (6) | P10 | everyone | done (complete with demos, patterns, SOLID, AOP, 3-layer tests) |
| RNF09 | `AI_USAGE.md` with literal prompts per entry (7) | all | everyone | done (complete log + Critical evaluation) |
| RNF10 | APK release with the 4 variants (8) | REL-01 | @latmedina | done (EAS Build + GitHub Release [`v1.0.1`](https://github.com/latmedina/hexablock-suite-app/releases/tag/v1.0.1)) |
