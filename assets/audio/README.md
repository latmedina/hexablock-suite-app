# Sounds

All files here are synthesised by [`scripts/generate-sounds.py`](../../scripts/generate-sounds.py) from sine and
triangle waves. They are original work of this project (MIT licence): no third-party audio, nothing to attribute.

| File | Plays on | Length |
| --- | --- | --- |
| `place.mp3` | a piece or stack placed | 0.16 s |
| `line.mp3` | lines cleared (Lines), stack cleared (Sort) | 0.31 s |
| `merge.mp3` | tiles merged (Merge) | 0.21 s |
| `stack.mp3` | stacks merged (Sort) | 0.13 s |
| `tap.mp3` | rotate, undo, redo | 0.08 s |
| `invalid.mp3` | rejected move | 0.18 s |
| `victory.mp3` / `defeat.mp3` | end of game | 0.76 s / 0.71 s |
| `music.mp3` | background loop (Am–F–C–G) | 16 s |

Regenerate: `python3 scripts/generate-sounds.py` (needs numpy and ffmpeg).
