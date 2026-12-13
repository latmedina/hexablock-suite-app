# Spec: Render contract v1 (frozen 2026-12-02)

Owner of the contract: @latmedina · Owner of the renderer: @Arnoldo182 · Code: `src/adapters/presenters/CellVisual.ts`

**One renderer, four games.** The `BoardRenderer` (layer 4, `src/ui/components`) receives a
`BoardViewModel` and nothing else. It never imports a variant and never sees `Color`, `PieceId`,
`ColorStack` or `Tile`. Each variant supplies an `ICellPresenter<TCell>` (layer 3) that turns its
cell into one of three visual shapes:

| `CellVisual.kind` | Fields | Used by |
| --- | --- | --- |
| `empty` | `emphasis?` | every game (empty cell of the shape) |
| `fill` | `color`, `label?`, `emphasis?` | Lines (`color`), Fit (`piece-<n>`), Merge (`tile-<value>` + `label` = number) |
| `stack` | `layers` (bottom → top), `label?`, `emphasis?` | Sort |

- `color` and `layers` are **theme keys** (`'red'`, `'piece-3'`, `'tile-2048'`); the UI theme maps them to real colours.
- `emphasis`: `'preview'` (piece being dragged), `'invalid'` (cannot drop), `'selected'`.
- Cells outside the shape are not in the view model: Fit's irregular figure works with no special case.

## Data flow

```
GameEngine.state.board ──► toBoardViewModel(board, presenter) ──► BoardRenderer
      (domain, TCell)          (adapters, ICellPresenter<TCell>)        (ui, CellVisual only)

BoardRenderer.onCellPress(coord) ──► gesture adapter (adapters) ──► typed TMove ──► ApplyMoveUseCase
```

## Who writes what

| Piece | Layer | Owner |
| --- | --- | --- |
| `CellVisual`, `ICellPresenter`, `BoardViewModel`, `toBoardViewModel` | adapters | @latmedina (done) |
| `BoardRenderer`: axial → pixel (pointy-top), hit test, draw the 3 kinds, theme | ui | @Arnoldo182 |
| `LinesCellPresenter`, `MergeCellPresenter` | adapters | @latmedina |
| `FitCellPresenter` | adapters | @Arnoldo182 |
| `SortCellPresenter` | adapters | @luisloaiza2 |
| Gesture adapters (drag, tap, swipe 6 directions, rotate) | adapters | @Arnoldo182 |

Until the presenters exist, the renderer is built and tested with hand-written `BoardViewModel`
fixtures (radius 2, radius 4 and an irregular figure). Need a new field? Propose it in an issue
tagging @latmedina; do not add game-specific fields to `CellVisual`.
