# Module: UI — owner @Arnoldo182 (all screens, BoardRenderer, gestures)

Layer 4. Also read the root `AGENTS.md`.

1. Screens get everything through ViewModels; no domain logic or HTTP in components.
2. One generic `BoardRenderer` draws a `BoardViewModel` made of `CellVisual` values
   (`docs/specs/render-contract-v1.md`). It never imports a variant. Never copy the renderer per variant.
3. All visible text goes through i18n keys (ES and EN). No hard-coded strings.
4. Navigation covers: home, game selector, level select, game, victory, defeat, settings.
