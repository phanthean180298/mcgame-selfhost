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

## Using things as in the original (29 Dec 2026)

Phan asked for the box and the handling of the original. Rules read from `Slot.as`, `Player.as`, `ViewManager.as` and the original BagPanel.

- Hover shows the box (`thingBox` in `src/ui/tips.ts`, look in `src/ui/thingBox.css`): icon, name, stars, lock, maker, then the lines in the order of the original. No buttons in the bag, the chest and the character window. `explain` puts buttons under the same box for the windows that still need them.
- `src/ui/carry.ts`: one press lifts a thing (after 180 ms), the next press puts it down through a synthetic `drop`, so every place that takes a dragged thing also takes a lifted one. A press outside or Escape puts it back. Two presses within 800 ms or the right button use it. Dragging with the button held still works.
- The bag moves, swaps and merges with `moveItem`; Shift or the tool "Tách" asks for a number. Tools hang on the mouse for one press. `src/ui/bagDeeds.ts` does the deeds and asks the questions.
- Ctrl and two presses: on the fighting pet. The bag buttons beside the faces and in the pet window open the bag with the tool "use" for the character or that pet.
- In the chest two presses move a thing over. On the character two presses take it off, and a thing of the bag put on any worn place is worn.
- Tips higher than the screen are made smaller.
- Differs from the original: a pet in the bag has no action (as there), and the words for pet-only things also say how to use them.
- Shift and a press names a thing or a pet in the chat (`src/ui/nameInChat.ts`, called by `slot()` for every place whose `Item` has a `link`). It works on mouse down, as `Slot.as` does; on click it was lost whenever the hand moved, because a drag began. The server sends the codes on as Flash event links, `codesIn` in `src/game/chatLinks.ts` turns them back. A pet of somebody else shows only its name and colour: the server tells pet details to the owner alone.
