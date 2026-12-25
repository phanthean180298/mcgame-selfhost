# client-web: state of the windows (25 Dec 2026)

Rule from Phan: every window keeps the layout and content of the original; only the frame and the font differ. All features must be open.

## Done
- All windows 1:1; bag, big shop and shops of people at every place of the original.
- Cart (`cartPanel.ts`, `game/cart.ts`) and side bag behind the handle of the bag (`sideBag.ts`, `game/sideBag.ts`).
- Bag: double click and right click use a thing (or give it to `session.onTwice`), Shift+click names it in the chat (`game/chatLinks.ts`), Shift+drag or the split tool splits onto an empty place, chest and worn things can be dropped into the bag, sort asks first, a closed page is opened with its book or by buying it (`bagPages.ts`).

## Seen with sample data only, not tried in the game
Cart, side bag, bag interactions, group, friends, guild.

## Open
1. Bag: worn things can't be dragged out of `heroPanel.ts` yet, nor bag things onto it; pet growth potions do not know the most a pet can take; gold and silver lock. A long press on phones shows the explanation, it does not use the thing.
2. Side bag: "Trực tiếp đặt vào túi tiện dụng" needs `setTbagDire`, which the server lacks. Pages opened with gold; bags with places can't be put into the five slots (not checked on the server).
3. Server fix `c607cf82` (cart takes free gold for goods marked so) needs the next server build.
4. Next: Đấu Pet, Bay/Xuống (look whether it only opens `mountPanel`), Hằng ngày, Thành tựu, PK. Then group search, 6 grey settings, missing tabs of Cách chơi and Trợ giúp, exact layouts of Nhóm, Giao lưu, Bang, Cách chơi, Thiết lập, Trợ giúp, Xếp hạng. Hôn nhân and Kết bái last (no server side).
5. Layouts of the original: `node tools/original/look.mjs <PanelName>` in `client-web`.
