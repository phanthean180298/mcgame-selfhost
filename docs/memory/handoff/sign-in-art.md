# Handoff: splash, sign-in and character choice, war and bronze drum

State on 25/12/2026, 21:07. Goes on in the thread "Chỉnh sửa hình ảnh game". Nothing of this is in the client.

## What Phan asked for

- 20:20: "Làm lại splash, màn đăng nhập, màn chọn nhân vật theo hướng chiến tranh + Trống Đồng cinematic". Show pictures first; the client only after Phan's yes.
- 14:18: a long English brief for the splash. It is word for word in `loi/man-chuyen.txt`, with one addition of ours at the end (a sunken drum) and "16:9" left out, because the tool paints 1536x1024.
- 16:07, about the character choice only: "sửa lại layout màn chọn nhân vật sang thế này nhé / cần vẽ hoặc cho chuyển động cho đẹp hơn thì liên hệ chatgpt". Keep that layout, change the scene.

## ChatGPT permission

- Character choice: covered by the 16:07 message.
- Splash and sign-in: **still open.** Asked in the old thread at 21:03, for about 4 to 8 pictures; no answer when this was written. Read that thread before asking again. Draw neither before a yes.
- At the usage limit: stop, tell Phan, buy nothing. The map queue shares the same limit.
- Scenario is set up as an MCP server but not signed in; Phan has not said they want to buy it.

## Done

Work folder: `~/Documents/mcgame-art/vao-game-chien-tranh/` (not in git).

- `ra/chon.png`, 1536x1024: the only picture drawn. A bronze drum as the platform, a river fortress at dusk, lotus in the corners. Sent to Phan, not approved yet.
- Seen in it: the drum is lower and wider than the present platform (face centre about 65% of the height, 64% of the width), so the feet of the character need a new place. The rays of the star were not counted; 14 were asked for. Tiny crews sit in the far boats.

## Left to draw

`./tao.sh <name> loi/<name>.txt mau/<picture>.png` from the work folder, about one minute each. It keeps a picture that exists.

| Name | Screen | Reference picture | Size |
|---|---|---|---|
| `chon-doc` | character choice, upright phone | `ra/chon.png` | 1024x1536 |
| `dang-nhap` | sign-in | `ra/chon.png` | 1536x1024 |
| `man-chuyen` | splash | `mau/man-chuyen-cu.png` | 1536x1024 |

`loi/phong.txt` is the shared style, already inside `chon` and `dang-nhap`. Upright versions of sign-in and splash have no prompt yet; look first whether a crop is enough.

## Then

1. Put logo, sign-in box, character and list over the pictures and send Phan all three, for computer and phone.
2. After the yes: enlarge 4 times with realesr-animevideov3, scale to 2160x1440 and 1080x1620, AVIF 55 and WebP 74 (as in `~/Documents/mcgame-art/chon-nhan-vat/README.md`). Present weights: `stage.avif` 147 KB, `stage-tall.avif` 92 KB, splash layers about 140 KB together.
3. Files in `client-web/src/ui/entry/`: `stage.ts`, `choice.css`, `stage*.avif|webp` (character choice); `entry.css` (sign-in, now the original painting `/art/entry/sign-in.jpg`); `splash.ts`, `splash.css`, `water|left|right|tip.webp` (splash).
4. The splash opens by sliding `left` and `right` apart over the moving `water`, so its picture must be cut into those layers. It must never add waiting.
5. Petals, glints and mist are CSS in `choice.css`; embers and smoke can replace them. Keep `prefers-reduced-motion`.
6. The approved logo, frame and buttons ([ENTRY_THEME_VALUES](../../art-direction/ENTRY_THEME_VALUES.md)) are bright teal. Try them on the dark scene before changing them; a change needs Phan's yes.
7. Never tried: a real sign-in with these screens. Tell Phan the plan before one.
