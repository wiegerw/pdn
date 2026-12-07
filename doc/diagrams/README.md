# Board diagrams

The board-diagram PNGs in `doc/` (`diagram1.png`, `setup*.png`,
`gametype_*.png`) are generated, not drawn by hand.

| Path | Purpose |
|---|---|
| `generate_images.py` | Lists every diagram (file name, GameType tag, optional FEN, colors) and renders them |
| `pieces/` | Source designs of the pieces: `wp`/`bp` (white/black man), `wk`/`bk` (white/black king) |

`generate_images.py` opens `doc/_static/gametype_tester.html` in headless
Chromium, draws each position on its canvas and saves a screenshot of the
canvas. All the drawing code is in `gametype_tester.html`, which is also
published as the interactive GameType tester page. Its `drawpiece` function
uses the path data of the SVGs in `pieces/`, so the SVGs aren't loaded at
build or render time. If you change a piece design, copy the new path data
into `drawpiece`.

In a FEN, a `K` before a square number marks a king, e.g.
`W:WK47:B14,19,29,31,42`.

## Regenerating

```bash
pip install playwright && playwright install chromium
python3 doc/diagrams/generate_images.py
```

The script rewrites every PNG. The square numbers are drawn with the browser's
`sans-serif` font, so a different machine or Chromium version can produce
slightly different images even when nothing changed. Commit only the
diagrams you meant to change and restore the others with `git checkout`.
