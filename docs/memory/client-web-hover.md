# Hover in client-web

One tip for every window. Commit 1fb63322.

- `src/ui/hover.ts`: `hint(element, tell)`. The tip shows after 180 ms beside the mouse, as in the original, after a long press of 450 ms on a touch screen, and on keyboard focus. The tap that ends a long press does nothing. A plain `title` is shown the same way. Elements with a long press of their own carry `data-holds`.
- `src/ui/tips.ts`: draws the tips of things, skills, states and pets. `src/game/tips.ts`: their words and numbers, tested in `tests/tips.test.ts`. The explanation beside a window (`explain`) uses the same lines, so both always agree.
- `see(thing).item` carries its tip, `slot(item)` shows it. New windows need nothing more.
- Data: `pnpm pictures tips` writes `data/tips/*.json`, 200 rows in a file, from the tables and the names in `GamePredef.as` and `Language.as`.
- `src/world/glow.ts`: the white rim round people on the map and fighters. The canvas shows a hand over people and gates.
- In a WebGL fragment `uInputSize` and `uInputClamp` need `highp`, or the filter does not link.
- Bonuses for locking are percent of the main number. Only pet gear and wings have sets in the tables.

Not told yet: sublimation, Kỳ Linh, growth lines of sub-artifacts, quality names of artifacts, feathers of wings, the lines about double clicks.
