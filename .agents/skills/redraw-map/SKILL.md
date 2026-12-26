---
name: redraw-map
description: "Redraw one whole map of the game: ground, trees that hide people, monsters, NPCs and portraits, from the first list to the running client. Use for \"/redraw-map 3\", \"vẽ lại map ...\", \"ốp map ... mới\", \"thay áo quái/NPC\", or when a drawn figure is reused or recoloured."
argument-hint: "Map number or map name"
user-invocable: true
---

# Redraw one map

Goal: old players recognise the place at once, it looks much better and is richer in detail than before, and it is never heavier. Map 2 (Đông Xuất Vân) was done this way on 25/12/2026 and is the model.

Tools: `node .agents/skills/redraw-map/scripts/run.mjs <map> <step>`; without a step it lists all steps. Work folder: `~/Documents/mcgame-art/ban-do-<map>/` (made by itself, never in git). Map 2 is older and lies in `thu-ai/` and `dxv-con-lai/`.

## Rules

1. ChatGPT pictures come from the owner's signed-in Codex. Draw only after the owner names the map and says yes to drawing it. Buy nothing, install nothing, create no account. At a usage limit: stop, tell the owner.
2. Never write to `frontend/s/res`. New art stays out of git. No names, emails or project details in a prompt.
3. Every new file weighs as much as the old one or less, for the computer and for the phone. Old means the file players load now or loaded before (`ban-cu`, else the art in use), never the heavier `sheets-exact`. The tools print old and new; `TOO HEAVY` is not finished.
4. Nothing goes into the client before the owner approved the pictures. Reuse of a figure that is already approved needs no new question.
5. **Detail comes first** (owner, 26/12/2026: monsters and maps need more of it). A drawing that is cleaner but plainer than the original is not finished. The section "Detail" says what to write and what to look for.
6. Before drawing, say how many pictures it takes: one for each pose sheet and one for each tile.

## Detail

The old art is small and blurry, yet full of tones and small things. A model that gets a short prompt turns that into flat stickers or into even noise. So the prompt names the detail, and a person looks for it afterwards.

**Three sizes, in this order.** Large: light and shade that give volume, uneven patches of tone. Middle: straps, folds, tufts, plates, ledges, leaf clusters, chipped edges; these are what players see, because a figure is only about 120 dots tall in the game. Small: grit, stitches, grain; only in places.

**Before writing a prompt** open the enlarged original (`mau/<name>.png`, one cell or one quarter at full size) and write down what is there. Read the state of the thing too: new or worn, dry or wet, rich or poor.

**`DETAILS` of a figure:** at least eight lines, from head to foot and the weapon. Each names the part, its material, two or three colours, and the marks on it. Example, map 31: "coat: heavy crimson velvet, lighter worn edges, wine-dark deep folds from shoulder to hem, broad cream-gold trim with a sewn pattern". Bad: "a red coat". Where the original is a blur, choose what fits the material and the temper of the figure, inside its outline and its colours; add no new part, weapon or ornament that changes the outline.

**`DETAILS OF THIS MAP`:** at least eight lines, one for each material and each kind of thing. Each names the tones, the marks of age, how it meets the ground, and where it stays quiet. Example, map 31: "quay walls: large grey blocks, every block a slightly different grey, chipped corners, damp dark foot with green algae, a carved frieze worn half away". Bad: "grey stone walls".

**After drawing:** `closeup <name>...` puts old and new side by side (`xem/can-canh-<name>.png`), large and at the size in the game. Draw again when one answer is no:
- Is every tone, pattern and thing of the old picture still there? Look for shadows over trees, trees of another colour, patterns on cloth.
- Does every large area have light, middle and dark, and does each material look like itself?
- Is the detail still seen in the small picture at the bottom?
- Is it free of even noise: hatching, fur-like strokes on snow, water or walls, scales on cliffs, equal pebbles, copied cracks?
- Figures: the same marks in every cell, and in the view from behind?

**The style picture pulls the drawing to its own level.** Pictures of maps 1 to 30 are flat (figures) or evenly hatched (some tiles). Use the richest one: `~/Documents/mcgame-art/ban-do-31/ra/2060100001062-truoc.png` for figures, `~/Documents/mcgame-art/ban-do-31/ra/o-2-2.png` for the first tile, once the owner approved them.

## Steps

### 1. List and reuse
- `run.mjs <map> list`. States: `drawn` (nothing to do), `twin` (same outline as a drawn one: `twin`, no new picture), `new`, `invisible` (empty picture, nothing to draw), `missing` (no original file).
- Also look in `docs/art-direction/ASSET_CATALOG.md` for shapes with another size or pose.
- **Before drawing anything**, write the map as in work: its number, ground, covers, new figures and portraits go into `~/Documents/mcgame-art/dxv-con-lai/dung-lai/dang-lam.md`; run `danh-muc.py` beside it, which copies them into `ASSET_CATALOG.md`, and commit that file. Other work, such as sharpening, skips what is listed there. The sharpening script also skips a map as soon as `~/Documents/mcgame-art/ban-do-<map>/quai-npc.json` exists, and `list` writes that file, so run `list` first. Take the row out when the map is live and its figures are in the tables.
- One file serves all colours. The client turns colours with `hue-rotate(color_code)` and then `brightness(bright_code%)`, so draw the colours of the original FILE, not those seen on the map.

### 2. Pose sheets and prompts
- `poses` writes `mau/<code>-truoc.png` and `-sau.png` (seen from behind), and draft prompts in `loi/`.
- The grid is chosen so that the figures are as large as the paper allows. A sheet that is drawn already keeps its grid.
- Look at every sheet, then replace both `???`: `CHARACTER` with what is really there (body, clothes with colours, face, hands, temper), and `DETAILS` as told above. `draw` refuses a prompt with `???`. Correct the list of cells when a pose is described wrongly.

### 3. Draw the figures
- `draw <code>-truoc=<style picture>` with an approved figure as style, for example `~/Documents/mcgame-art/thu-ai/ra/nam-bang-truoc.png` (write the full path). Then `draw <code>-sau=ra/<code>-truoc.png`, so the back is the same character. Several names in one call run four at a time.
- Draw the first sheet of a map alone, run `closeup`, and go on only when its detail is right.
- Look at each result next to its pose sheet with `closeup`: detail, number of figures, direction, hands, colours, transparent ground. To draw one again, move the old picture to `tam/` and correct the prompt first.

### 4. Cut, pack, compare
- `cut` puts the drawings into the boxes of the original: one size for a sheet, feet in one place for the breathing pictures. `LOOK AT IT` means more than 12% off in size, or outside the box.
- `twin <source code> <its work folder>/xong <twin code>`; look at the proof picture, name wrong matches as `16:15` (twin picture 16 takes source picture 15, both counted from 0).
- `pack`, then `compare <code>`: all actions old above new, and every colour the game uses.
- `portrait <code> <icon code> <middle> <top> <side>`: same crop as the old one, 100 x 100. Icon codes are in `TBL_CREATURE` and `TBL_NPC` (`iconCode`).

### 5. Ground
- `tiles` cuts overlapping tiles (9 for a map of 2400 x 1600, 12 for 2500 x 1800) and writes `loi/o.txt`. Replace both `???`: `MAP` with the place and its real colours, `DETAILS OF THIS MAP` as told above.
- Draw ONE tile first, the one with most in it. Style picture: see "Detail". When `closeup` shows it is good, draw the others with it as style: `draw o-0-1=ra/o-1-1.png ...`.
- `join`: a difference of up to 10 along a seam is good. Look at higher ones; draw that tile again if a thing is cut in two.
- `covers`: takes every thing with a layer above 0 (the client draws layers 1 and 2 over people); look at `xem/che.png` (leaves whole, nothing foreign at the edges) and `xem/vung-di.jpg` (the pink line of the walkable area follows paths, water and walls all over the map). A cover that moves in the original is reported, because only its first picture is used. Some trees are painted elsewhere than the list says: the tool finds the real place in the original ground and says so. The covers are not files: the client cuts them out of the ground with the outline of the original (`client-web/src/world/cover.ts`), so only the ground weighs.
- `light`: the ground as AVIF for both screens, WebP as a spare; at most 5000 dots wide. It uses `aomenc --tune=iq`, which is on the Mac. The quality is a step from 20 (fine) to 63 (coarse); above 54 the picture gets fewer dots. `bad squares` must be 0; look at the named place when there are one or two. Then compare the finished file with `ban-do/nen.png` at plain places (sand, snow, paving, water): that is where a light file goes blurry first.

### 6. Approval
Show the owner, on a phone-sized picture too: old and new ground, a scene with figures, all actions of the figures, weights old and new. Say how many pictures were drawn. Wait for the yes.

### 7. Into the client
1. In `client-web/tools/pack/redrawn.ts` raise the length of `NEWER` so that the map is in it. A map without a folder `chan-dung` goes into `NO_PORTRAITS`. Where two folders hold the same figure, the later map wins: compare the two drawings first, and let sheet and portrait come from the same one.
2. `cd client-web && node tools/pack/run.mjs redrawn`. The pictures are live at once at port 5191 after a reload. Old files are kept in `~/Documents/mcgame-art/ban-cu`. Look there that the kept files are the originals and not sharpened ones; original icons are in `~/Documents/mcgame-art/lam-net-toan-bo/icon-goc-truoc-khi-thay`. Every other run of the packer lays the redrawn pictures on top again by itself.
3. `view <x,y>... ` and again with `--phone`: the map through the real drawing code, without signing in. Errors must be `none`, the ground must be the `.avif`. Look at the pictures. `SOURCE=$PWD` before the command tries drawing code of the working copy instead of the last build.
4. Client tests, then commit only your own files by path. `make client-build` when code of the client changed.
5. Update `docs/art-direction/ASSET_CATALOG.md`: run `~/Documents/mcgame-art/dxv-con-lai/dung-lai/danh-muc.py` (it needs the database). It reads the figures of maps 8 to 33 from their folders by itself. Then run `list` for other maps: figures with the new outline are now `twin`.

**Way back:** `node tools/pack/run.mjs redrawn off` puts all old pictures back. For one map only: `off`, take its lines out of `redrawn.ts`, run `redrawn` again.

## Mistakes already made

- 26/12/2026, the owner saw blurry places in the new maps. The drawings were sharp; `sips` had smeared the plain grounds and tinted them pink to keep the weight. Never judge a ground by `nen.png` alone. Really plain in the drawing was only the pond of map 19, because its prompt said "flat opaque water".
- `sips` is still used for the small copies, never for the finished AVIF.
- Maps 1 to 30 were drawn with "flat cel shading in two or three tones": monsters came out clean but plain, without the folds, patterns and fur of the original. The tiles asked for "texture inside every shape" and got the same small stroke on water, walls and snow. The templates of 26/12/2026 ask for detail by part and by material instead.
- A count of plain spots cannot judge detail: noise scored better than a good tile. Look at `closeup`.
- Map 7 came back from the owner on 25/12/2026: the prompt asked for smooth, soft earth, so the dusty cracked road and the ancient look were gone. Put tile and original side by side at full size after the FIRST tile: dust, cracks, stains and moss must be there. Never ask for smooth or calm ground. Say the brightness too: words like olive, muted or ancient alone turn the whole tile dark and brown (maps 7 and 8).
- A tree of the list that is missing in the new view may be a double of the original: `covers` prints "is painted … away from its place". Nothing to repair.
- "Looks to the upper right" for views from behind gave a figure walking the wrong way. Figures from behind walk to the UPPER LEFT, toes left.
- Pose sheets in the colours of the map: after the client turned them again, every colour was wrong.
- One picture for each pose: the face changes from pose to pose. One picture for the whole sheet keeps it.
- Trees cut by filling from a point: holes and ragged leaves. The old outline moved onto the dark lines works.
- Soft edges on trees weigh several times more than four steps of see-through.
- Before approval look at the map with `view <x,y>... --draft` (also with `--phone`): it shows the new pictures in the real client and changes nothing in use. `SHOW=1` lists the files asked for.
- When hair or a tool hides the face in the figure, draw a face of its own as `ra/chan-dung-<NAME>.png`; `portrait` then uses it.
- Scripts start the Playwright headless browser that is already on the Mac; Google Chrome hangs when the Mac is busy.
- New sheets were first measured against `sheets-exact`, three times as heavy as what players load. At 1.5 dots for each old one they fit the real limit with no visible loss; at 2 dots they do not.
- `sips` ruins AVIF with an odd width or height, only in places, so a quick look misses it.
- Faint dust around a drawn figure made its box larger and the figure smaller. The cutting drops it.
- A sheet laid out for the computer and shrunk for the phone does not fit its places. Each screen gets its own.
- Large pictures take long: run the steps of figures and ground side by side, but not more than two at once.
- `poses --self` and `tiles --self` make stand-ins from the old pictures, to try all later steps without drawing. Do that in another folder (`REDRAW_FOLDER=<folder>`), or `draw` will find the stand-ins and draw nothing.
