# Spec: Game rules and scoring v1 (frozen 2026-12-03)

Source: assignment HexaBlock Suite v1.0 (2026-10-23), sections 1.1–1.5 and 5.1.
Where the assignment is silent, the team decided the rule below. Items marked
**ASK** were sent to the professor; code follows the rule written here until he answers.

## Hexa Lines — owner @latmedina

- Board: hexagon radius 4 (61 cells). `TCell = Color` (string). Empty = `undefined`.
- Tray of 3 pieces drawn with `SeededRandom` from a fixed catalogue of polyhexes of 1–5 cells.
  Pieces are **not** rotated by the player. New tray when the 3 are used.
- Move `{ pieceIndex, anchor }`: valid if every cell is inside the board and empty.
- Resolution: find every full line on the 3 axes (9 lines per axis, 5–9 cells) **on the same
  state**, clear the union of their cells at once (an intersection counts once).
- Defeat: no remaining tray piece fits anywhere. No undo.
- Score per turn = cells placed + 10 × cells cleared × lines cleared this turn + 20 × (streak − 1).
  Streak = consecutive turns that cleared at least one line.
  Example: 4-cell piece, 2 lines (15 unique cells), 3rd clearing turn in a row → 4 + 300 + 40 = **344**.
- Progress: high score.

## Hexa Fit — owner @Arnoldo182

- Board: arbitrary figure per level (`CustomShape`). `TCell = PieceId` (string).
- Moves: `place { pieceId, rotation (0–5 × 60°), anchor }`, `remove { pieceId }`, `rotate { pieceId }`.
  Valid when inside the figure with no overlap. Pieces keep their identity.
- Victory: every figure cell covered. No defeat. History: `UndoRedoHistory` (new move clears redo).
- Moves counted: place and remove count; rotate, undo and redo do not. Par = number of pieces.
- Score = max(100, 1000 − 20 × (moves − par) − seconds).
- Stars: 3★ moves ≤ par AND time ≤ `timeLimitSec`; 2★ moves ≤ 2 × par; 1★ completed.
  Example: 6 pieces, 9 moves, 80 s → 860 points, 2★.
- 15 hand-made levels, progressive difficulty. Every level stores a `solution`; a test replays it.
- Progress: levels with stars; level n+1 unlocks when n is completed.

## Hexa Sort — owner @luisloaiza2

- Board: hexagon radius 2 (19 cells). `TCell = ColorStack` = immutable `readonly Color[]` (bottom → top).
- Move `{ at }`: place the offered stack on an empty cell. Tray stacks of 2–6 tiles, 1–3 colours,
  drawn with `SeededRandom` from the level colours.
- Cascade (deterministic):
  1. Queue = [placed cell].
  2. Pop `x`; visit neighbours in fixed order E, NE, NW, W, SW, SE.
  3. If neighbour `v`'s top colour equals `x`'s top colour, move the **whole top run** of that colour
     to the stack holding more of it on top; on a tie, the destination is `x`.
  4. If the destination's top run reaches ≥ 10 of one colour, remove that run (all of it) → +1 goal.
  5. Re-queue every cell whose top changed. Repeat until the queue is empty.
  Terminates: each transfer merges two runs or removes tiles; both are finite.
  **ASK:** does "the stack is removed" mean the whole stack or only the 10-tile run? We remove the run.
- Victory: goals ≥ level `goals`. Defeat: after resolving, no empty cell. No undo.
- Score per tile removed = 10 × cascade depth (1st removal in the turn = 1, 2nd = 2, ...).
- 10 hand-made levels. Progress: levels.

## Hexa Merge — owner @latmedina

- Board: hexagon radius 2. `TCell = Tile` (`IMergeable<Tile>`, wraps a power of 2).
- Move `{ direction }` in E, NE, NW, W, SW, SE. Traverse from the far edge; slide; each tile merges at
  most once per move. A move that changes nothing is invalid (`move.noChange`).
- After a valid move: new tile at a random empty cell, 2 (p = 0.9) or 4 (p = 0.1). Start with 2 tiles.
- When 2048 appears the rules emit `TargetReached` once (outcome stays `playing`); the UI shows the
  victory screen with "Keep playing" and "New game". Defeat when no direction changes the board.
  **ASK** (1.4 says victory, 5.1 says endless).
- History `UndoHistory(1)`; the state holds the RNG snapshot so undo restores it.
- Score per turn = sum of the merged values. Progress: high score.

## Level file format (both repos)

```json
{ "gameId": "hexa-fit", "levelId": "fit-01", "order": 1, "version": 1,
  "spec": {
    "cells": [{ "q": 0, "r": 0 }],
    "pieces": [{ "id": "p1", "cells": [{ "q": 0, "r": 0 }] }],
    "solution": [{ "pieceId": "p1", "rotation": 0, "anchor": { "q": 0, "r": 0 } }],
    "timeLimitSec": 30 } }
```

```json
{ "gameId": "hexa-sort", "levelId": "sort-01", "order": 1, "version": 1,
  "spec": {
    "radius": 2, "colors": ["red", "blue"], "goals": 2, "seed": 1101,
    "blocked": [], "initialStacks": [{ "at": { "q": 1, "r": 0 }, "tiles": ["red", "red"] }] } }
```

Files: `assets/levels/hexa-fit/fit-01.json` … `fit-15.json`, `assets/levels/hexa-sort/sort-01.json` … `sort-10.json`.
The API serves the same envelope; a higher `version` replaces the bundled level.

## Progress and sync

- Lines, Merge: `{ highScore }`. Fit, Sort: per level `{ completed, stars, bestScore }`.
- Server merge = maximum of each field; a completed level never becomes locked again.
- Guest progress is uploaded once, on first login, after asking the player.
