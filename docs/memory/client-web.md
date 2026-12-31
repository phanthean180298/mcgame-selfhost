# Client mới (`client-web/`): cấu trúc và quy ước

Bắt đầu ngày 25/12/2026 theo yêu cầu của Phan: làm theo cách của mafapthuat, bằng mã nguồn của mình và hình của game mình.

## Client chính (25/12/2026)

Phan nhắn 16:11: "Client này đã oke nên apply vào luồng gốc đi".

- Mở game: `make game up`, rồi `make client`, vào http://127.0.0.1:5191. Dựng lại sau khi commit: `make client-build`, chỉ lấy phần đã commit (nhiều luồng cùng sửa một thư mục, đừng dùng `pnpm build` cho 5191).
- http://127.0.0.1:5174 tự chuyển sang 5191. Xem chương trình gốc: http://127.0.0.1:5174/?goc. Quay lại hẳn như cũ: bỏ `toMainClient()` trong `client-demo/vite.config.ts`.
- `client-web/` có cầu nối và phông chữ riêng (`tools/bridge/`, `fonts/`), nên dựng và chạy không cần `client-demo/`. Công cụ đóng gói hình vẫn cần `client-demo/`.
- Chưa nằm trong file compose: hình đóng gói từ bản gốc chỉ có trên máy này, không đưa vào git.

## Trạng thái

- Đã viết: kết nối, đăng nhập, tự chọn kênh, chọn nhân vật, bản đồ, đi lại, cổng chuyển bản đồ, người chơi khác và NPC.
- Đã kiểm tra (25/12, admin2, Chrome ẩn, bản đóng gói): đăng nhập, vào Vân Đài, đi vòng vật cản, qua cổng sang Thiện Tĩnh Địa. Chưa thử trên điện thoại và chưa thử với nhiều người chơi cùng lúc.
- Trận đánh (25/12, thử hai trận thật với admin2 ở Thiện Tĩnh Địa): gặp quái khi đi, đánh thường, dùng chiêu, tự động, thắng, nhận thưởng. Pet cùng đánh, bắt pet, bỏ chạy, thua rồi về nơi an toàn cũng đã thử thật. Đã viết nhưng chưa thử với server: hồi sinh bằng Hình Nhân, trùm trên bản đồ, đánh theo nhóm, đánh với người.
- Bấm NPC (25/12, thử thật): lời thoại, thực đơn, danh sách nhiệm vụ, nhận nhiệm vụ, dấu trên đầu, NPC 1287 đưa vào Vân Đài. Chưa thử: hồi phục, dịch chuyển trả tiền, bái sư. Cửa hàng, rương và đấu giá báo "chưa có trong bản mới".
- `hHp` trong lượt đánh là máu còn lại sau đòn, không phải lượng máu mất.
- Hình chiêu trong trận: dữ liệu gốc không ghi chiêu nào dùng hình nào (bốn cột hiệu ứng của `data.data_tbl_skill` đều bằng 0). Bản mới tự chọn, xem mục "Hiệu ứng chiêu".
- Mã hình trong trận và trên bản đồ của Test160 đã giống nhau (sửa ở server 7edcc108).
- Chưa có: các bảng chức năng, tạo nhân vật, trang bị trên người, bay, bộ hình cho điện thoại.
- Client gửi `cbom` sau mỗi 100 điểm đường đi, tối đa mỗi giây một lần. Chưa gửi `cb`.

## Ba thư mục client

| Thư mục | Vai trò |
|---|---|
| `client-web/` | Client chính từ nay. Đọc được mã gốc trong `docs/client`. |
| `client-demo/` | Chạy chương trình gốc, dùng để so sánh và thử. Giữ đến khi client mới đủ chức năng. |
| `client/` | Viết tách hẳn, chỉ dựa vào `docs/protocol`. Phiên nào đã đọc mã gốc thì không sửa ở đây. |

## Cấu trúc

| Chỗ | Việc |
|---|---|
| `folders.ts` | Nơi đặt mọi file do công cụ sinh ra (ngoài dự án) |
| `tools/pack/` | Ghép hình gốc thành tấm lớn, chép bản đồ và vùng đi được |
| `src/net/` | Kết nối và gọi lệnh. Không biết gì về màn hình |
| `src/game/` | Trạng thái và lệnh theo chức năng. Không dùng PixiJS hay HTML |
| `src/world/` | Bản đồ, nhân vật, hiệu ứng. Chỉ chỗ này dùng PixiJS |
| `src/ui/` | Các bảng, nút, chữ bằng HTML và CSS. Không dùng PixiJS |
| `src/fight.ts` | Nối ba phần trên trong một trận: hỏi lệnh, gửi, diễn lại lượt, báo phần thưởng |
| `tests/` | Test nhỏ, không cần server |

Một chức năng mới, ví dụ túi đồ, gồm `src/game/bag.ts` (lệnh và dữ liệu), `src/ui/bag.ts` và phần CSS của nó. Chỉ tải mã của bảng khi người chơi mở bảng (`import()`).

## Xem cửa sổ gốc: hình và vị trí từng ô

Phan nhắn 16:51: chỉ thay khung, bố cục bên trong giữ nguyên bản gốc. Đừng ước lượng bằng mắt, lấy số từ chương trình gốc:

- `cd client-web && node tools/original/look.mjs EquiptFuncPanel LifeSkillPanel` (tên lớp trong `docs/client/view/view/compDragable/`). Cần `client-demo` đang chạy ở 5174. Không đăng nhập, không gọi game server, nên cửa sổ không có dữ liệu người chơi và đây không phải là chạy thử game.
- Kết quả ở `~/Library/Caches/mcgame-client-web/original/<tên>/`: `1.png`, `2.png`... (mỗi tab, mỗi mục một hình), `layout.json` (tên, loại, x, y, rộng, cao, `style`, chữ, cỡ chữ, màu, canh lề của từng ô) và `index.html` (hình gốc cạnh bản dựng lại bằng ô HTML).
- Số đo tính từ góc trên trái của cửa sổ, đúng đơn vị của `at()` và `originalWindow()` trong `src/ui/original.ts`, nên chép thẳng được.
- `node tools/original/look.mjs --list` thử mở mọi cửa sổ và ghi `original/windows.json`: kích thước, hoặc lý do không mở được.
- Phần chỉ hiện khi có dữ liệu (dòng trong danh sách, nút ẩn) không có trong hình. Đọc thêm file `.as`.
- Mỗi lần chỉ chạy một lệnh, vì nó mở một Chrome ẩn.

## Quy ước giao diện

- Mọi bảng, nút, chữ là HTML. Không vẽ chữ hoặc bảng trong PixiJS, trừ tên trên đầu nhân vật.
- Chữ từ server hoặc người chơi luôn đặt bằng `textContent` hoặc `make()` trong `src/ui/dom.ts`. Không dùng `innerHTML`.
- Màu, khoảng cách, cỡ chạm lấy từ biến trong `src/ui/style.css`, không ghi màu rời trong từng bảng.
- Phông của bản gốc là Tahoma (từ 29/12, tên phông ở `ui/values.css` `--face` và `ui/face.ts`); riêng màn đăng nhập và chọn nhân vật còn Nunito. Nút chạm cao ít nhất 44 px. Dùng được bằng bàn phím và thấy rõ ô đang chọn.
- Hình khung và nút hiện là ô CSS đơn giản. Hình mới hoặc hình sửa phải chờ Phan duyệt. Ghép nguyên hình gốc thì không cần chờ.
- Tên lệnh và thứ tự tham số giữ đúng như client gốc, kể cả chỗ viết sai chính tả.

## Quy ước để chạy mượt

- Hình động nạp từ tấm đã ghép, mỗi loại nhân vật chỉ nạp một lần rồi dùng chung.
- Chuyển động tính theo thời gian, không theo số khung hình.
- Chỉ di chuyển và làm mờ bằng `transform` và `opacity` trong CSS.
- Tải bản đồ và nhân vật mình trước, phần còn lại sau. Thứ tự tải của màn vào game: [entry-screens.md](entry-screens.md).

## Quy ước để không treo máy

- Không chạy `pnpm install` và không chép một client khác vào trong dự án khi VS Code đang mở. Ngày 25/12 việc này làm VS Code chạy khoảng 2.170 lượt tìm file cùng lúc.
- File sinh ra nằm ở `~/Library/Caches/mcgame-client-web` (đổi bằng biến `CLIENT_WEB_FILES`). Hình gốc và bản ghép không bao giờ vào git.
- Công cụ ghép chạy một luồng. Ghép từng bản đồ: `pnpm pictures map 3`. Thêm `--again` để làm lại.
- Ước tính cả bộ hình cần khoảng 250 MB, chưa đo.

## Chạy

- `pnpm dev`: http://127.0.0.1:5190
- `pnpm build` rồi `pnpm preview`: bản đóng gói ở http://127.0.0.1:5191
- `pnpm typecheck`, `pnpm test`
- Hai địa chỉ trên chỉ mở trên máy này. Bản đưa ra ngoài còn cần một cổng kết nối riêng ở server, và chờ xác nhận quyền dùng hình.

## Dạng file đã ghép

- `art/sheets/<tên>.json`: `rate`, `foot` (điểm chân), `parts["hướng-động tác"] = [khung đầu, số khung]`, `pictures = [tấm, x, y, rộng, cao]`, `frames = [[hình, a, b, c, d, tx, ty, độ rõ]]`.
- Hướng: 0 xuống, 2 phải, 4 lên, 6 trái. Động tác: 0 đứng, 1 chạy, 3 đánh, 4 ngã, 5 trúng đòn, 6 thủ, 7 dùng chiêu.
- Lời NPC và nhiệm vụ: `pnpm pictures words`. `art/data/npcs.json`: `[icon, lời, các đường đi]`; `art/data/quests/<mã chia 100>.json` để mỗi lần nói chuyện chỉ tải một file nhỏ.
- Chỉ hiệu ứng mới lấy khung từ đoạn hình lồng bên trong. Cổng và cảnh vật phải vẽ nguyên cả hình.
- `art/data/skills.json`: `[tên, icon, loại, kiểu mục tiêu, mana]`; `art/data/states.json`: `[tên, icon]`.
- `art/maps/<id>.json`, `.jpg`, và `.bin`: vùng đi được, nén zlib, mỗi điểm một bit, 1 là đi được. Bề rộng một dòng lấy ở `ground[0]`, có thể khác bề rộng bản đồ.
- Tên file hình: xem [resource-hash-workflow.md](resource-hash-workflow.md).

## Bảng nhiệm vụ và thanh chính (25/12)

- `src/ui/questPanel.ts` mở bằng nút N.vụ. Mở bảng thì hỏi lại `initQuestManager`, vì số vật phẩm trong túi thay đổi mà server không báo.
- `onAddChaQuest` có hai dạng: khi nhận (`d` chứa nội dung) và sau trận (nội dung nằm ngay ngoài). `progressOf` đọc cả hai.
- Nút "Đi làm" / "Đi trả" gọi `Scene.travel`: đi qua nhiều bản đồ, gặp quái thì đánh xong đi tiếp, bấm xuống đất thì dừng, thua trận thì dừng. Đường đi đọc từ `art/data/roads.json` (`pnpm pictures words`).
- Dữ liệu gốc không ghi cổng dẫn đến đâu ngoài cái tên, nên `packRoads` tìm bản đồ cùng tên. NPC 1287 là đường duy nhất vào Vân Đài.
- Đã thử thật: đi từ Vân Đài sang Xuất Vân Thôn và trả nhiệm vụ 175. Chưa thử: nhiệm vụ đánh quái, bỏ nhiệm vụ. Chưa có: nhiệm vụ vòng (`l` trong `initQuestManager`).
- `src/ui/bars.ts`: thanh chính, đúng thứ tự gốc. Nút chưa có bảng thì báo khi bấm.
- Đã đóng gói cả 209 bản đồ, khoảng 1,1 GB trên máy (ngoài git). Hai hình lớn hơn một tấm chưa đóng gói được: 2020020540001, 2020020710005.
- `src/ui/eventBar.ts`: hàng nút sự kiện, bên phải phía trên, 8 nút một hàng, 2 hàng, lật từng hàng như gốc. Nút nào hiện là do server (`startedActList`, `updateActivityList`, `updateActivityState`). Số sự kiện và tên icon nối với nhau trong `EVENTS`; số lấy từ `ACTIVITY_STYLE_ARR` của bản gốc. Số chưa có icon làm nét thì tạm không hiện.

## Vật phẩm và bảng nhân vật (25/12)

- Mọi đồ đang có nằm ở `session.things` (`src/game/items.ts`): đọc từ `i` lúc vào game, đổi theo các lệnh trong `CHANGES`. Túi, cửa hàng và bảng nhân vật dùng chung phần này. Cửa sổ nào cần vẽ lại thì thêm hàm vào `session.thingsChanged` khi mở và bỏ ra khi đóng.
- Vị trí đánh số liền: đang mặc 1 đến 22 (15 đến 20 là thần khí, 21 thời trang, 22 cánh), rương từ 301, túi từ 2101, đồ nhiệm vụ từ 2311, đồ pet từ 2341.
- Túi đồ: `src/ui/bagPanel.ts`, luật ở `src/game/bag.ts` lấy từ `Player.useItem` và `Slot.as` của bản gốc (9 ngăn, dùng nhiều một lúc, khóa, tách, vứt bằng mật khẩu cấp 2, sắp xếp cách nhau 30 giây). Các món cần nhập tên hoặc chọn bản đồ nằm trong `MISSING` và chưa dùng được. Bố cục như cửa sổ gốc: hàng pet bên dưới, sáu công cụ (bấm công cụ rồi bấm món đồ), bốn loại tiền với ô chọn cách trả. Khi cửa hàng của NPC đang mở (`sell()`), món đồ được bán thay vì dùng; giữ Ctrl rồi nhấp đôi là bán ngay. Chưa có: mua thêm ngăn, khóa tiền. Đồ không hao độ bền nên nút sửa chỉ báo như vậy.
- Shop đổi điểm (`openShopById`, `NpcShopPanel`): `src/ui/pointShopPanel.ts`, luật ở `src/game/pointShop.ts`, hàng trong `data/pointShops.json` do `tools/pack/pointShops.ts` tạo (`node tools/pack/run.mjs events`). Shop 8 và 9 mở xem được nhưng máy chủ chưa có loại điểm của chúng nên từ chối đổi.
- Tỉ lệ đang dùng: `src/game/liveRates.ts` hỏi máy chủ (`workshopRates`) mỗi lần mở cửa sổ cường hóa, cánh, luyện pet, Ma Tâm, Giác Ngộ, tọa kỵ rồi vẽ lại. Máy chủ không trả lời thì giữ số trong gói. Bảng và trang sửa: `docs/memory/reward-tables.md`.
- Giá đang bán: `src/game/livePrices.ts` hỏi máy chủ (`shopPrices`), nhớ một phút, và gửi lại giá đã hiện khi mua. Máy chủ không trả lời thì dùng giá trong gói và một phút sau mới hỏi lại.
- Cửa hàng: `src/ui/shopPanel.ts` (NPC gọi `onOpenShop`, màn hình rộng thì túi đồ mở bên cạnh để bán; Shop lớn mở bằng nút Shop). Cả hai theo bố cục gốc, điện thoại cầm dọc có dạng hai cột, luật ở `src/game/shop.ts`. Giá và hàng nằm trong `data/shops.json`, giá bán lại trong `data/sales.json`, do `tools/pack/shops.ts` tạo (`pnpm pictures words`) theo đúng luật của `internal/application/shop`; đổi luật giá ở máy chủ thì sửa cả tệp này. Chưa có: Shop VIP, xe hàng, shop điểm mở bằng `openShopById`.
- Bốn bảng quanh bản đồ nhỏ, theo bố cục gốc, chung `src/ui/tables.ts` và `guidePanels.css`: Thiết lập (`settingsPanel.ts`, luật ở `src/game/options.ts`, lưu bằng `us`, thời trang bằng `setDressHide`, Tự cứu gọi `toMovable` sau 20 giây), Xếp hạng (`rankPanel.ts`, `rankGet` và `getCoupleRank`; máy chủ chưa có số cho Ch.tích), Cách chơi (`playPanel.ts`) và Trợ giúp (`helpPanel.ts`). Ô màu xám là phần bản mới chưa có. Nhạc, chất lượng ảnh và tốc độ game bỏ hẳn. Tab GM, G.diện, Tân thủ, Pet, Lợi ích, Thông báo, Độ năng nổ chỉ báo chưa có.
- Lời của Trợ giúp và Cách chơi: `node tools/pack/run.mjs guides` lấy từ `frontend/s/sv/profile/help.xml` và danh sách nằm trong `GameIntroPanel.as` (bản gốc chỉ hiện danh sách này, `activity.xml` là bản cũ), chỉ giữ chữ; ngày trong tuần đếm từ Chủ nhật như máy chủ, ra `data/guides.json` và `guide/`.
- Khi ai đó đổi quần áo, máy chủ gửi `onSetRes` và hình trên bản đồ đổi ngay.
- `src/ui/ask.ts`: câu hỏi nhỏ trong bảng (số lượng, mật khẩu cấp 2) và `attempt()` báo lý do bị từ chối.
- `see()` và `explain()` trong `src/ui/itemView.ts` cho hình, tên, màu và lời giải thích. Chỉ số của trang bị nằm trong chính món đồ; tên, hình, cấp nằm trong `art/data/items/` (`pnpm pictures words`).
- Một hình icon dùng cho nhiều món: bản gốc xoay màu icon theo `colorCode` của từng món (`Slot.as` gọi `ResManager.setColorCode`). `tools/pack/tint.ts` vẽ sẵn mỗi cặp hình và màu thành file riêng (`icons/item/x~115.png`), đường dẫn nằm luôn trong `art/data/items/` và `quests/`, nên mọi cửa sổ tự có màu đúng. Sau khi thay icon phải chạy lại `pnpm pictures icons` (khoảng 30 giây).
- Chỉ số nhân vật ở `session.self`, theo đúng tên của server. `onUPP` sau khi thay đồ để chỉ số trong `property`.
- Server giới hạn nhịp gọi `equipOn`: hai lần cách nhau 0,7 giây thì lần sau bị bỏ, không có báo lỗi.
- Đã thử thật bằng admin2: tháo súng, mặc lại, đội mũ, cộng 3 điểm. Chưa thử: lên cấp bằng mật khẩu cấp 2. Chưa có: đổi tên, danh hiệu, tinh cung, ẩn thời trang và cánh, đổi hàng trước/sau.

## Bảng pet (25/12)

- Pet ở `session.pets` (`src/game/pets.ts`), giữ nguyên tên của server, đổi theo `PET_CHANGES`; cửa sổ vẽ lại qua `session.petsChanged`. `onUpdatePet` có hai dạng: một giá trị, hoặc cả pet.
- `src/ui/points.ts` là phần cộng điểm và các dòng chỉ số, dùng chung cho nhân vật và pet. `src/ui/twice.ts` là nút hỏi lại một lần nữa.
- Kinh nghiệm của pet server gửi là số cộng dồn từ cấp 1; bảng trừ đi phần đã qua (`art/data/petLevels.json`).
- Lệnh gọi quá nhanh bị server bỏ mà không trả lời. Trong `Session`, việc người chơi làm trong cửa sổ đi qua `act()`: chờ tối đa 6 giây rồi báo, để nút không bị kẹt.
- Đã thử thật: cho đấu, cho nghỉ, đổi tên, cộng điểm, phóng sinh. Chưa thử: khóa pet, phóng sinh pet cần mật khẩu cấp 2. Chưa có: pet đi theo, trang bị pet, mở ô, xóa và nâng chiêu, hợp, tẩy, tiến hóa.

## Bảng kỹ năng (25/12)

- `src/game/skills.ts` ghép sách kỹ năng của lớp nhân vật (`art/data/skillBook/<lớp>.json`) với các kỹ năng đã học; `src/ui/skillPanel.ts` vẽ. Mỗi cấp của một kỹ năng là một số riêng, nên lên cấp nghĩa là gửi số của cấp sau.
- Học cấp 1: chủ động và bị động bằng sách trong túi (`useItem`), luyện bằng `addTrainingSkill`, bang hội bằng `addGuildSkill`. Lên cấp: `skillLearnByClient`, riêng bang hội là `improveGuildSkill`. Server báo từ chối bằng `onSystemSay`.
- Cặp sách và kỹ năng đọc từ `internal/application/skill/skill_books.go`, vì bảng vật phẩm không ghi số kỹ năng.
- Server lấy tiền khóa trước nếu đủ cả giá, nếu không thì lấy tiền thường; không cộng hai loại.
- Đã thử thật: nâng Phi Vũ lên cấp 2, học Viêm Bạo bằng sách. Chưa thử: luyện, bang hội, kỹ năng thần khí. Chưa có: đặt chiêu vào ô nhanh, làm mới kỹ năng thần khí.
- Không có sách trong dữ liệu gốc (chưa học được): Chiến Thần Bảo Hộ, Hào Quang Chiến Thần (mọi lớp) và hai đến tám chiêu cần nghề cao hoặc chuyển sinh của từng lớp.

## Giao hình đã làm nét cho game (25/12)

- Đặt hình xong vào `~/Documents/mcgame-art/giao/`, đuôi webp, png hoặc jpg đều được. Bộ đóng gói dùng hình ở đó trước, không có thì lấy hình gốc.
  - Hoạt hình: `sheets/<đường dẫn>/<số hình>.png`, ví dụ `sheets/creature/PC_MALE_000005/111.png`.
  - Bản đồ: `maps/<số bản đồ>.jpg`. Hình nhỏ của vật phẩm, chiêu, chân dung: `icons/<đường dẫn không đuôi>.png`.
- Lấy hình gốc để làm: `pnpm pictures source <mã>` ghi từng hình ra `~/Documents/mcgame-art/goc/sheets/...` với đúng số hình. Đóng gói lại: `pnpm pictures sheet <mã>` cho hoạt hình, `pnpm pictures map <số> --again` cho bản đồ, `pnpm pictures words` cho hình nhỏ. Chạy từng ít một.
- Hình mới lớn bao nhiêu cũng được, từng hình có thể khác nhau; bộ đóng gói tự tính lại để chỗ đứng và cỡ hiện ra không đổi. Phải giữ nguyên khung hình: không cắt mép, không thêm mép, cùng tỉ lệ ngang dọc.
- Giới hạn: một tấm tối đa 2048 x 2048; hoạt hình cần quá 6 tấm sẽ bị thu còn một nửa, nên quái lớn làm gấp đôi có thể không được lợi. Bản đồ không quá 8192 điểm mỗi cạnh (bản đồ gốc lớn nhất là 6200 x 2900).
- Chỉ cần giao một bộ lớn. Bộ cho điện thoại sẽ do bộ đóng gói tự thu nhỏ (chưa làm); bản đồ lớn cho điện thoại cũng phải cắt thành ô.
- Đã thử với trang phục 2050070000005: 74 hình gấp đôi, chỗ đứng và cỡ hiện ra lệch 0 điểm, từ 1 tấm thành 4 tấm (1,0 MB thành 3,7 MB).

## Bản đồ (25/12)

- Bấm tên bản đồ ở góc phải để mở. `scene.overview` cho biết cỡ bản đồ, chỗ đứng, người và cổng; `src/ui/mapPanel.ts` vẽ. Bấm vào hình, chấm hoặc dòng tên thì nhân vật tự đi, qua `scene.travel()`.
- Phan chọn kiểu "Cuộn giấy cũ" (25/12). Hai tab: "Khu vực" (`mapPanel.ts`: hình bản đồ đang đứng, dấu người, trùm, cổng) và "Thế giới" (`worldMap.ts`: hai tranh Đại Lục và Vùng Đất Xa).
- Đi làm nhiệm vụ, lịch hoạt động và cách chơi đi qua `ui/farTravel.ts` (29/12, Phan chọn): có đường bộ thì đi bộ; không có thì dùng Tiêu Diêu Phù. Phù còn hạn (tuần, tháng) dùng ngay, phù thường hoặc trả tiền thì hỏi trước. Đến nơi thì tự đi tiếp tới đích.
- `src/game/world.ts` giữ chỗ của từng nơi theo `WorldMap.as`, cấp theo `data_tbl_map.level`, và cách tính vé: Tiêu Diêu Phù còn hạn thì đi ngay không hỏi, sau đó tới phù thường, phù cao cấp, cuối cùng 3 vàng, trừ vào loại vàng đang chọn. Thứ tự này theo máy chủ (`ConsumeItemByTemplateIDs`, `transport.go`). Từ 30/12 (Phan quyết, khác bản gốc): phù nào cũng bay được một người lẫn cả nhóm, trưởng nhóm trả một lần, cả nhóm cũng 3 vàng; phù cao cấp đang có vẫn dùng được, trừ sau phù thường.
- "Dịch chuyển" gọi `useTransport`, trưởng nhóm có thêm "Cả nhóm" gọi `useTransportGroup`. "Đi bộ" chỉ hiện khi có đường (`wayTo`).
- Rê chuột (điện thoại: nhấn giữ) vào một nơi trên "Thế giới" hiện bảng theo `TipMap.as` (`ui/mapTip.ts`): tên, cấp tối thiểu, An toàn hoặc Hoang dã, lời giới thiệu, tối đa bốn quái, không kể trùm. Bản gốc chỉ có hình quái; ở đây thêm tên và cấp theo `TBL_MAP_CREATURE`. Dữ liệu `mapTips.json` làm bằng `pnpm pictures mapTips`.
- Trên "Khu vực" tên chỉ hiện khi đủ chỗ; tên còn lại hiện khi rê chuột, hoặc trong danh sách trên điện thoại dọc.
- Tranh ở `~/Documents/mcgame-art/ban-do-ui/giao` (AVIF 129 và 136 KB, WebP cho máy không đọc được AVIF), chép vào `art/world/` bằng `node tools/pack/world.mjs`.
- Chưa có: các nút quanh bản đồ nhỏ (8 hình làm nét đang chờ Phan duyệt), chọn kênh, giờ server.
- Chọn kênh (`channelPanel.ts`, 30/12): hình nút lấy từ `LineSelectCanvas` của bản gốc, màu theo số người (xanh dương, xanh lá, cam). Trước đó không đổi được kênh vì `stub/handler.go` đăng ký trùng `inInstanceMap` nên máy chủ không trả lời. Khi một lệnh im lặng, tìm dòng "RPC method registered twice" trong log lúc máy chủ khởi động.

## Hình không còn viền trống (25/12)

- Bộ đóng gói cắt viền trống quanh từng hình (`trim` trong `tools/pack/sharp.ts`) và dời khung hình theo, nên chỗ hiện ra không đổi. Ví dụ NPC_CRE_200200 từ 10 tấm còn 1.
- `pnpm pictures small` làm bộ nhẹ (`*.small.webp` và `small.json`). `src/world/pictures.ts` chọn bộ nhẹ cho điện thoại, máy có từ 4 GB bộ nhớ trở xuống và mạng chậm; thử bằng `?pictures=small` hoặc `?pictures=full`. Phải chạy lại lệnh này sau mỗi lần đóng gói hình.

## Bộ nhớ, điện thoại, máy yếu (đo 25/12)

- Cả bộ hình: 479 MB (người và quái từ 890 MB còn 279 MB). Bộ nhẹ thêm 232 MB; 6 bộ hình quá lớn được giảm số chấm.
- `changeMap()` trong `sheet.ts` trả lại hình của người và quái không gặp nữa sau 3 lần đổi bản đồ. Đi 6 lượt bản đồ, card đồ họa giữ 19 đến 65 MB rồi giảm lại, không tăng mãi.
- Máy tính giả lập chậm 4 lần và mạng 1,6 Mbit/s: từ mở trang đến vào bản đồ 18 giây, đổi bản đồ 6 giây, vẫn 60 hình một giây. Chưa thử trên điện thoại thật.
- Tìm đường: chi phí phải lưu bằng `Float64Array`. Bản `Float32Array` làm tròn nên tìm lại mãi một ô rồi bỏ cuộc, nhân vật đứng yên. Đã kiểm 85 cặp cổng.
- Còn lại: ở mép dưới bản đồ, thanh nút trên điện thoại che nhân vật.

- Từ 29/12 (Phan): bảng Kỹ năng theo `SkillManager.as`, 380x358. Bảy tab dọc theo thứ tự `From`, mỗi trang 5 kỹ năng xếp theo cấp cần, 10 ô số cấp (thần khí 3) và nút Học / Nâng / Đầy cấp. Rê chuột vào hình hoặc số hiện công dụng cấp đó, vào nút hiện điều kiện (`needLines`, thiếu thì đỏ). Kéo hình vào thanh nhanh để đặt chiêu (`SKILL_DRAG` trong `ui/quickBar.ts`). Trong trận, bấm hình hoặc số để chọn; luôn dùng cấp cao nhất vì máy chủ chỉ ghi cấp đó. Hình số và nút làm bằng `~/Documents/mcgame-art/khung-goc/lam-kynang.mjs`.
- Từ 29/12 (Phan): hết trận không còn hộp "Thắng trận". Kinh nghiệm (hiệu số `exp` trong `onUPP`) và tiền (`onAddMoney`, `onMinusMoney`, tiền thưởng của `battlePlayEnd`) ghi vào kênh Chỉ Thị (`expOf`, `coinsOf` trong `game/chat.ts`). Thông báo ngắn là chữ đỏ không khung, tối đa 3 dòng, dòng sau chờ (`ui/hud.ts`, theo `NoticeMsgCanvas.as`).
- Từ 29/12 (Phan): túi pet của Luyện pet và Chiến Thú Hộ Vệ dùng chung tab màu `colourTabs` (`ui/petPick.ts`). "Bỏ chọn" đứng đầu hộp chọn. Mọi ô pet ở Chiến Thú Hộ Vệ hiện `petTip` khi rê chuột.

## Hộp hỏi nhỏ (29/12)

- Phan: hộp xác nhận và nhập số lượng phải nhỏ như bản gốc, Enter là đồng ý. `askBox`, `askChoice`, `askWord` (`ui/ask.ts`), `askWords` (`ui/askWords.ts`) và hộp tử vong đều đứng bằng `standQuestion` (`ui/question.ts`, `question.css`): rộng 190 đến 300, chữ 12, nút cao 22 (theo `Alert` và `InputPanel.as` 190x126), phóng theo màn hình như các bảng khác. Nút đồng ý đứng bên trái như bản gốc.
- Enter bấm nút đồng ý dù con trỏ đang ở đâu, trừ khi đang gõ ở ô khác (chat) hoặc đã Tab sang nút khác. Giữ phím không tính, để một lần giữ không đồng ý hai hộp liền nhau.
- Ô gõ chữ không có viền vàng khi đang chọn (30/12, Phan báo ở ô mã bảo vệ): trình duyệt coi ô gõ chữ là `:focus-visible` cả khi bấm chuột, nên `ui/style.css` bỏ viền chung cho mọi ô gõ, trừ màn đăng nhập. Nút được chọn sẵn trong hộp hỏi cũng không viền; bấm Tab thì viền hiện lại. Kiểm tra: `tests/focusRing.test.ts`. Nền cửa sổ trong mờ 85% là đúng hình gốc.
- Chuyển bản đồ (30/12, Phan): lần nào vào bản đồ (cổng, phù, theo nhóm trưởng, phó bản, đổi kênh) cũng hiện màn hình loading như bản gốc (`LoaderCanvas.as`: bản đồ thế giới trên giấy cũ, một dòng mẹo từ `GAMEPREDEF_S[346]`, thanh "Tải bản đồ NN%"), bản đồ cũ ẩn ngay. Bản gốc cũng hiện màn này khi đổi kênh, vì server gửi lại `onSceneEnter`. Mã: `ui/entry/mapCover.ts`, mẹo ở `tips.ts`; hình là bản đồ thế giới vẽ lại (`/art/world/1`), không có tên địa danh và logo cũ. Lần vào game đầu tiên vẫn là màn hoa sen (`splash.ts`). Màn hình chỉ mở khi đã có hình bản đồ, đủ ba danh sách người, NPC, quái và hình của họ (`world/arrival.ts`). Không treo: danh sách chờ tối đa 2,5 giây, hình tối đa 10 giây, hình kẹt từ bản đồ trước không giữ bản đồ sau, tệp bản đồ rớt mạng được tải lại. Lúc loading `ground` còn trống nên không đi được, phím tắt bị bỏ qua. Vào trận thì màn hình mở ngay; thua trận thì chờ diễn xong hiệp cuối mới hiện. Kiểm tra: `tests/mapChange.test.ts`.

## Trang bị và kỹ năng của pet (25/12)

- `src/game/petCare.ts` giữ luật (ô, cấp, hệ, pet dành riêng, giá mở ô), giống `internal/application/pet`. `src/ui/petGear.ts` và `src/ui/petSkills.ts` vẽ hai tab.
- Lệnh: `petEquipOn`, `petEquipOff`, `petOpenSkill`, `petBook`, `petDelSkill`. `petBook` không gửi tin về số sách còn lại, client tự trừ theo `n` trong câu trả lời.
- `itemRow` có thêm hai cột chỉ cho đồ của pet: pet được đeo và phẩm chất pet cần cho sách. `data/petSkills.json` là lời giải thích chiêu pet. Tạo lại bằng `pnpm pictures words`.
- Từ 29/12 (Phan): không còn ô chi tiết bên phải bảng Pet, thao tác như bản gốc. Rê chuột hiện bảng thông tin; bấm đúp hoặc chuột phải thì tháo đồ; thả đồ từ túi vào ô thì mặc. Nút nhỏ Xóa, Nâng (`petUpSkill`, đạo cụ 1365 đến 1367), Mở cạnh kỹ năng. Học sách ở trang Kỹ Năng của Luyện pet. Chưa làm: kéo đồ ra túi để tháo.
- Mở ô trừ K.phiếu trước, thiếu thì trừ Vcoin, nên nút hỏi lại một lần.
- Đã thử thật: đeo, tháo, đăng nhập lại vẫn còn, học sách, mở ô, sai mật khẩu, xóa chiêu. Chưa thử: bảo vật 7 và 8, đổi món đang đeo, túi đầy.

## Bảng NPC, thanh dưới, đồ dùng trong trận (25/12)

- Các ô mở khi bấm NPC theo đúng chỗ, cỡ và chữ của bản gốc, khung ngoài cũng là khung gốc từ 29/12 (thay cho bảng dọc trước đó). `src/ui/talk.ts`: Đối thoại, dịch vụ (trị liệu, dịch chuyển, tiến cử) và thực đơn máy chủ (278 x 398); `src/ui/questOffer.ts`: "NPC nhiệm vụ" (480 x 356, điện thoại cầm dọc 320 x 540 xếp chồng cùng các phần đó); `src/ui/sayBubble.ts`: lời nói trên đầu, 5 giây.
- Dấu trên đầu NPC (`game/signs.ts`, 29/12): máy chủ chỉ trả lời khi client gọi `setNpcState`, như `QuestPanel.as`. Nhận, xong, trả hoặc bỏ nhiệm vụ thì hỏi lại; `PushNpcQuestStatesByMap` của máy chủ dùng nhầm danh sách quái nên không báo cho NPC. Máy chủ bỏ câu hỏi quá nhanh (10 câu một lúc, rồi 5 câu mỗi giây), nên client xếp hàng, người gần hỏi trước.
- NPC không có nhiệm vụ thì vào thẳng dịch vụ, không có dịch vụ thì chỉ nói trên đầu, như `NpcFuncPanel.npcFuncInit`. Trị liệu báo giá trước (`healPrice` trong `src/game/questWords.ts`).
- Nhiệm vụ `at = 2` cho chọn 1 trong các quà: `session.finishQuest(quest, npc, gift)` gửi `s` = mã dòng `TBL_QUEST_AWARD`. Không truyền `gift` (tự động) thì lấy món đầu tiên hợp nghề và cấp (`src/game/questGift.ts`). Bản gốc chỉ có 6 ô quà.
- Nhận xong là trả luôn (30/12): nhiệm vụ đã đủ điều kiện ngay khi nhận và trả tại chính NPC đó thì một lần bấm Nhận là trả luôn (`game/questHandIn.ts`, `session.takeQuestFrom`). Có quà để chọn, hoặc phải giao pet hay trang bị, thì bảng mở lại với nút Xong. `takeQuest` không có câu trả lời khi thành công: phải chờ `onAddChaQuest`, đừng `await` câu trả lời. Nhiệm vụ vòng và bảng treo thưởng chưa làm theo cách này.
- Quái trên không: `battle_mode` 2 trong `data_tbl_map_creature`, chỉ có ở bốn bản đồ 55, 71, 88, 516. Người bay chỉ gặp quái này, người đi bộ chỉ gặp quái mặt đất (`combat/air_encounters.go`). `worn.json` có `wild` là danh sách bản đồ đó; Auto nhiệm vụ tự bay lên hoặc đáp xuống trước khi săn (`reachHeight`), không bay được thì bỏ qua nhiệm vụ.
- Dữ liệu: `pnpm pictures talks` gói lời NPC, nhiệm vụ (thêm loại, NPC giao và nhận, giá, quà), vòng nhiệm vụ và giá trị liệu.
- Phan: hàng icon dưới quá rộng. Icon còn 73%, chữ 11 px; vùng bấm vẫn cao 44.
- Trong trận: nút Vật phẩm và Pet (`src/game/aids.ts`, `src/fight.ts`). Máy chủ không báo túi, nên client tự trừ khi hành động số 7 thật sự hồi HP hoặc MP. Số hồi lấy từ mã máy chủ vào `data/potions.json`.
- Máy chủ cũng đã kiểm tra luật cấp khi gọi pet giữa trận (57cdf3d6).
- Dung lượng: hình người và quái gốc 140 MB, bản đóng gói đủ nét 275 MB (WebP không mất nét). Thử `cwebp -m 6 -sharp_yuv -q 82 -alpha_q 90` trên một mẫu nhỏ còn khoảng 31%.

## Đổi màu quái và NPC (25/12)

- Bản gốc dùng một hình cho nhiều con: xoay màu theo `colorCode` rồi nhân độ sáng `brightCode` (phần trăm, 0 là giữ nguyên). Công thức đọc từ `ResManager.setColorCode` trong chương trình gốc, giống `hue-rotate()` của CSS. Góc xoay là số radian nguyên: hàm gốc đổi độ ra radian rồi bỏ phần lẻ, nên mã dưới 58 không đổi màu, 58 đến 114 xoay 1 radian, 115 đến 171 xoay 2, từ 172 xoay 3. Mọi nơi dùng chung `turnOf` trong `src/world/hue.ts` (29/12).
- `src/world/shade.ts` tô một bản của tấm hình cho mỗi màu, dùng chung cho mọi con cùng màu, nên vẽ không chậm thêm. Bộ nhớ được trả lại như các tấm hình khác.
- Màu lấy từ máy chủ nếu có (người chơi, quái và pet trong trận), không thì từ bảng TBL_NPC và TBL_CREATURE qua `data/colors.json` (tạo bằng `pnpm pictures words`). Người chơi mặc đồ có `dressResCode` thì không đổi màu.
- Hình của NPC_CRE_000016 vốn màu lục: Nấm Lục có mã 22 nên giữ nguyên, Nấm Xanh mã 116 thành xanh dương, Nấm Đỏ mã 173.
- Một vật trên một bản đồ có thể có hình riêng: đặt `sheets/<tên hình chung>-<id vật>.json` rồi đóng gói lại bản đồ đó.
- `pnpm pictures lighter [tên]` nén các tấm hình chặt hơn. Chạy cả bộ 25/12: 275 MB còn 92 MB (hình gốc của người, quái, hiệu ứng là 140 MB), hết 4 phút. Bản không mất nét giữ ở `~/Library/Caches/mcgame-client-web/sheets-exact`; làm lại bộ nhẹ thì lấy từ đó. Điện thoại dùng chung các tấm này; chỉ 6 bộ hình quá lớn và các bản đồ có bản `.small.webp` riêng. Thứ tự: `pnpm pictures lighter` rồi `pnpm pictures small`.

## Nút quanh bản đồ (25/12)

- `src/ui/mapBar.ts`: Shop, Cách chơi, Xếp hạng, PK, Thiết lập, Bản đồ, Trợ giúp, vị trí theo `MiniMapCanvas.as`, to gấp rưỡi. Màn dưới 960 điểm hoặc thấp thì thành một hàng.
- Nút PK gọi `uif("apvp", bật, false)`; trạng thái lúc vào game nằm ở `interfaceData.apvp`. Bật thì hỏi lại một lần (bản gốc không hỏi). Cách chơi, Xếp hạng, Thiết lập và Trợ giúp chưa có bảng.
- Hàng dưới: 11 nút gốc đã làm nét, chữ nằm trong hình; icon 88% để đọc được chữ.
- `isExact` trong `lighter.ts` phải đi qua từng khối của tệp WebP, vì hình của ta có hồ sơ màu đứng trước.

## Bố cục gốc trên màn hình chính và trong trận (25/12)

Phan yêu cầu trả lại bố cục gốc, chỉ làm nét và chỉnh nhẹ, theo hình mẫu gửi lúc 15:30. Mọi khung vẽ bằng CSS, không dùng thêm ảnh.

| Tệp | Việc |
| --- | --- |
| `src/ui/portraits.ts` | Góc trái trên: nhân vật (192x57 điểm), pet (179x46), hiệu ứng kéo dài. Nút chữ thập gọi `fullHpRecoverByItem` / `fullMpRecoverByItem` |
| `src/ui/sideMenu.ts` | Cột nút bên phải, gập được. Chỉ Auto chạy, các nút khác báo "chưa có trong bản mới" |
| `src/ui/chatBox.ts`, `src/game/chat.ts` | Khung chat. Tin là chữ thuần, không dùng innerHTML. Biểu cảm gửi bằng mã gốc (`/smile`) |
| `src/ui/quickBar.ts`, `src/game/quick.ts` | 3 hàng 10 ô, phím 1 đến 0. Lưu bằng `uif` với tên `st{n}` và `sid{n}` như bản gốc. Bấm ô trống để đặt, nhấn giữ hoặc bấm chuột phải để đổi |
| `src/ui/battle.ts` | Cột lệnh, đếm giờ, ô máu khi chỉ chuột vào, bảng Thông tin |
| `src/game/auras.ts` | `initLongBuff`, `upLongBuff`, `delBuff` |

- `say`, `wisper`, `full…RecoverByItem`, `delBuffClient` không có câu trả lời khi thành công, nên `Session.hint` coi im lặng 2 giây là được.
- Vật phẩm trong trận chọn được người dùng (`drinkersOf` trong `src/game/aids.ts`). Danh sách `SPECIAL` phải khớp với `battle_items.go`.
- Màn hình nhỏ: chat và cột phải gập sẵn. Cột lệnh luôn là cột dọc 83 điểm như bản gốc (29/12, Phan yêu cầu); trên điện thoại dọc nó đứng dưới sân đấu, sát mép phải.
- Các ô trong trận lấy đúng bản gốc (29/12): khung `CommandPanel` (`original/orders.webp`), nút dùng chung `teal/gold/tealoff.webp`, ô máu theo `TipBattle.as`, bảng Thông tin theo `BattleInfoCanvas.as` (nền `original/fightground.webp`), đếm giờ vàng 75, từ 9 giây đỏ 85. Hình làm nét bằng `~/Documents/mcgame-art/khung-goc/lam-lenh.mjs` và `lam-tran.mjs`.
- Đang tự động đánh thì hiện ô Auto ở góc phải trên với nút "Kết thúc auto" (`AutoBattleCanvas.as`); nút Auto của thanh nhanh ẩn trong trận. Từ 30/12 đếm 150 lượt như bản gốc (`docs/memory/auto-play.md`, mục Fights).

## Cửa sổ nhân vật và pet theo bố cục gốc (25/12)

- `src/ui/heroPanel.ts`: 315x460 điểm, vị trí từ `CharactorPanel.as`. Tinh Cung chỉ báo chưa có. Tab Thú cưỡi mở bảng riêng. Mũi tên bên phải mở chỉ số chi tiết.
- Ô giữa các trang bị là hình thuộc tính nguyên tố của bản gốc (symbol 4010, `elemUIC`), không có nhân vật đứng: `src/ui/bodyShape.ts`, lời và mức trong `src/game/element.ts`. Màu theo `ee`, dâng từ chân lên theo `en` (0 đến 12 món), quầng sáng khi `ef`. Bảng xem người khác dùng cùng hình. Ba tờ `original/body*.webp` làm bằng `~/Documents/mcgame-art/khung-goc/lam-nguyen-to.mjs` từ hình và bộ lọc màu gốc.
- Tên trang bị trong bảng chi tiết có `[nguyên tố]` với màu gốc, đứng trước "+N" (`TipEquip.as` 3005 đến 3030).
- `src/ui/petPanel.ts`: 626x488 điểm, vị trí từ `PetManagerPanel.as` (cửa sổ bản gốc mở từ khung pet). Điện thoại dọc dùng bản 474x622: danh sách nằm trên, bảng số nằm dưới.
- `src/ui/figure.ts` vẽ nhân vật đứng yên từ cùng tệp hình với bản đồ. `src/ui/talentStar.ts` vẽ ngũ giác tư chất. Tư chất cuối = (gốc + vũ hóa + ảo hóa) x (phẩm chất + phần cộng), như bản gốc.
- Chọn chiêu hoặc đồ của pet thì lời giải thích hiện bên cạnh cửa sổ (`tipOf`), mỗi lúc một lời.
- Trong CSS không viết `border-image: none`: bộ nén biến nó thành giá trị rỗng. Dùng `border-image-source: none`.
- Máy chủ bỏ lệnh trùng tên trong 1,1 giây, nên thử tự động phải chờ giữa hai lần gọi.
- SP trong trận: thanh vàng trong hộp thông tin (chỉ người chơi có), giá SP ở danh sách kỹ năng, thiếu SP thì ô bị khóa (`lackFor` trong `src/game/battle.ts`). `hSh` {sid, hp} trừ HP của người gánh đòn. Giá SP nằm ở cột thứ sáu của `data/skills.json`.

## Hình vẽ lại đã duyệt (25/12: Đông Xuất Vân)

- `pnpm pictures redrawn` (`tools/pack/redrawn.ts`) chép hình đã duyệt từ `~/Documents/mcgame-art` đè lên hình gốc đã đóng gói và ghi `art/redrawn.json`. `pnpm pictures redrawn off` trả hình cũ lại. Bản cũ nằm ở `~/Documents/mcgame-art/ban-cu`. Chạy `pnpm pictures` kiểu nào (đầy đủ hay một phần) thì hình mới cũng tự được đặt lại ở cuối (`tools/pack/run.mjs`).
- Thêm bộ mới: thêm thư mục vào `FIGURES`, chân dung vào `PORTRAITS`, bản đồ vào `GROUNDS`. Cách vẽ cả một bản đồ: kỹ năng `redraw-map`.
- Mọi trình đóng gói chép ảnh qua `tools/pack/copy.ts`: ảnh có trong `art/redrawn.json` được giữ nguyên. Trước đó `packPetBook` trong gói `words` chép chân dung cũ đè lên bản vẽ lại, rồi các bản đổi màu (`~57`...) được tô từ ảnh cũ và không tự về đúng. Kiểm tra: `tests/packCopy.test.ts`.
- Nền là AVIF, máy không đọc được AVIF thì lấy WebP dự phòng (`mapPicture` trong `src/world/pictures.ts`). Điện thoại có tệp riêng `*.small.json` và `*.small.webp` cho hình vẽ lại.
- Mỗi cây trên bản đồ 2 có lớp che riêng, vị trí lấy từ `che.json`. 12 hình quái và NPC cũng đổi ở mọi bản đồ dùng chung hình (Phan đã đồng ý).
- 29/12 Phan bỏ khung mới: mọi cửa sổ dùng lại khung, nút, tab, ô chọn, ô ghi chú và màu chữ của bản gốc (`original.css`, `exact.css`, `hover.css`; số lấy từ bảng kiểu của bản gốc). Khung B không còn trong mã (xem lại trong git trước 29/12).
- Bản dựng mới giữ tệp của bản trước thêm một ngày (`dropOldFiles` trong `vite.config.ts`), để trang đang mở không mất hình.
- Lệnh Vị trí (-80, hành vi 14000): `Arena.swap` đổi chỗ người và pet, đổi luôn số ô.
- Đăng nhập khi tài khoản còn trong game: máy chủ trả `ERR_LOGINED`, nút đăng nhập đổi thành "Vào và ngắt nơi kia" và gửi "F" thay cho "G", như nút thứ hai của bản gốc (`docs/memory/login-auth-flow.md`).

## Hiệu ứng chiêu (25/12)

- `src/game/effects.ts`: 35 loại hình gốc và luật chọn. Thứ tự: tên ghi riêng trong `BY_NAME`, rồi từ trong tên (`BLOWS` cho đòn đánh, `HELP` cho trạng thái tốt, `HARM` cho trạng thái xấu), rồi hệ, rồi kiểu của chiêu. Đây là lựa chọn của mình, không phải số liệu gốc.
- Phan báo một chiêu sai: ghi tên chiêu (chữ thường, không ký hiệu) với loại đúng vào `BY_NAME`, rồi ghi lại `data/effects.json`. Đổi hình hoặc cỡ của cả loại ở `EFFECTS`.
- Cỡ, chỗ đặt và nhịp của hình chiêu theo file gốc: xem mục "Hoạt cảnh trong trận" (29/12).
- `pnpm pictures words` ghi `data/effects.json` (tên chiêu, loại hình), vì máy chủ chỉ gửi tên chiêu trong trận. Hình `EFF_PLAYER_*` đóng gói bằng `pnpm pictures sheet <mã>`.
- Luật hàng sau của bản gốc (`checkAttackValid` trong `BattleCreatureView.as`): ô 0-4, 10-14 là hàng sau, ô +5 là hàng trước. Bị che là đứng hàng sau và ngay trước mặt có đồng đội còn sống. Đánh thường và chiêu loại 1 (Cận chiến): người đang bị che không đánh được mục tiêu đang bị che. Vũ khí, loại chiêu khác, vật phẩm và bắt pet không bị xét. Trong client: `reaches`, `goalsOf`, `anyEnemy`.
- Vị trí màn hình trận theo bản gốc: cột nhân vật cách phải 50, cách trên 100; cột pet cách trên 218; nút Thông tin ở 408; đếm giờ lệch phải 15; tên chiêu ở giữa sân.
- Trong trận, Kỹ năng, Vật phẩm và Pet mở bảng kỹ năng, bảng Pet và túi đồ qua `serveFight` / `leaveFight` (`src/ui/forFight.ts`). Hộp phải có lớp `in-fight`, nếu không sẽ bị ẩn trong trận. Lúc đó các việc khác của bảng bị khóa (tự chọn, bản gốc không đọc được).
- `Arena.castOf` nhớ chiêu đang dùng của từng người và cho hiện hình ở mỗi đòn trúng, hoặc một lần với chiêu hỗ trợ.
- Trong lúc diễn lượt, cột lệnh ẩn đi, chỉ còn nút Auto và Thông tin.
- Chân dung có mã riêng (`iconCode`), nhiều con khác với mã hình đứng; `packPortraits` lấy cả hai.

## Luyện pet, Hộ Vệ, pet đi theo (25/12)

- `src/ui/trainPanel.ts`, `src/game/petTraining.ts`: 7 trang Cường Hóa, Dung Hợp (có Cao cấp), Tẩy Luyện, Phục Sinh, Tẩy Điểm, Ảo Hóa, Nguyên Tố. Đã thử thật trừ Dung Hợp cao cấp, Tẩy Điểm và áp dụng ảo hóa thành công.
- `src/ui/guardPanel.ts`, `src/game/petGuard.ts`: bảng Chiến Thú Hộ Vệ. Số liệu tính ở client như bản gốc, khớp số lớn nhất của bản gốc (HP 84036,0938) trong `tests/petGuard.test.ts`. Dữ liệu và hình: `pnpm pictures pets` (`tools/pack/petData.ts`).
- `src/ui/petPick.ts`: ô pet và dòng pet dùng chung cho các bảng pet.
- Pet đi theo: `startPetFollow` / `cancelPetFollow`, máy chủ báo cả bản đồ bằng `onCreatePet` {cid, petData} và `onCancelPet` (cid). Người vào bản đồ mang sẵn `showPetObj`. Trên bản đồ pet có mã `pet<mã người>`, xem `Scene.follow` và `Scene.herd`.
- Bảng riêng gọi máy chủ bằng `session.ask(tên lệnh, ...)`; không cần thêm hàm vào `session.ts`.

## Chế tạo, Cải tạo cánh, Sản xuất (25/12)

- Nội dung đứng đúng chỗ, đúng cỡ như bản gốc; chỉ khung và font khác. Số đo lấy bằng `node tools/original/look.mjs EquiptFuncPanel WingFuncPanel LifeSkillPanel`. Các số trong mã tính từ góc cửa sổ gốc (cánh: từ góc trang), xem `Shape` trong `src/ui/workshopParts.ts`.
- `workshopPanel.ts` (2 cửa sổ), `bench.ts` (ô, chữ co lại khi quá rộng, nút, ô Hướng dẫn, hỏi giữ kết quả), mỗi trang một file `workshop*.ts`. Sản xuất: `lifePanel.ts`.
- Hướng dẫn giữ màu của bản gốc: dữ liệu ghi `{#FF0000|chữ}`, đóng gói lại bằng `node tools/pack/run.mjs gear`.
- Khác bản gốc: bấm vào ô thì hiện danh sách để chọn (cho điện thoại); dòng "Cải tạo cánh" cuối danh sách Cải tạo, vì bản gốc chỉ mở cửa sổ cánh từ máy chủ; món trong túi mở bên phải (`workshopBag.ts`) chỉ cần bấm, không cần kéo; "Cửa hàng" ở đó mở shop lớn; hình nền chìm chưa có; "Thăng cấp cánh" máy chủ chưa có.

## Nút của bản gốc chưa dùng được

Mọi nút dưới đây hiện chỉ báo "chưa có trong bản mới". Cột cuối là tài liệu phía máy chủ trong `docs/memory/`; phần nào cũng cần đối chiếu lại với file của bản gốc trong `docs/client/view/view/compDragable/`. Làm xong nút nào thì xóa dòng đó.

| Chỗ | Nút | File bản gốc | Máy chủ |
|---|---|---|---|
| Bảng pet | Ma Hồn | `PetSoulPanel`, `SoulExpPanel` | `soul-gems.md` |
| Bảng nhân vật | Tinh Cung | `AstrologicPanel` | `astrology-system.md` |
| Bảng nhân vật | Danh hiệu, Thời trang và các nút nhỏ (`later` trong `heroPanel.ts`) | `TitleSelectPanel`, `DressPanel` | `title-system.md`, `dress-system.md` |
| Góc trái trên | VIP | `PmPanel` | `pm-vip-system.md` |
| Menu phải | Nạp | `ChargeNoticePanel` | để tắt đến khi Phan xác nhận quyền kinh doanh |
| Menu phải | Luyện | `XiulianshiPanel` | `passive-skills.md` |
| Trang Viên | Canh giữ (đội pet giữ trang viên), Báo danh thi đấu (xem lại trận) | `PetFightConf`, `FazendaLogPanel` | `farm-life-skill.md` |
| Menu phải | Đấu Pet | `PetArenaPanel`, `PetPVESystem` | `pet_ppve.md` |
| Menu phải | Bay | (trong `MapPanel`) | `movement-position.md` |
| Hàng nút dưới | Hằng ngày | `DailyActPanel` | `daily-act.md` |
| Hàng nút dưới | Thành tựu | `AchievementPanel` | `achievement-system.md` |
| Hàng nút dưới | PK | `PVPRoomListPanel` | `pvp-apvp.md` |
| Hàng nút dưới | Nhóm | `GroupPanel` | `group-party.md` |
| Hàng nút dưới | Giao lưu | `IMPanel` | `social-relationships.md` |
| Hàng nút dưới | Bang | `GuildPanel` | `guild-system.md` |
| Do NPC mở | Rương | `BankPanel` | `bag-bank-tabs.md` |
| Do NPC mở | Đấu giá | `AuctionPanel` | |
| Cửa hàng | Xe hàng, Nạp Vcoin | `SystemShopTrolleyPanel` | `shop-system.md` |
| Cách chơi | Pet, Lợi ích, Thông báo, Độ năng nổ | `GameIntroPanel` | |
| Thiết lập | 6 ô (`LATER` trong `settingsPanel.ts`) | `UserSystemSetPanel` | |
| Bản đồ | Thư, giao dịch, xem người khác, mời đấu | `MailPanel`, `TradePanel`, `CharactorInfoPanel` | `mail.md`; chưa có cả nút |
| Nút sự kiện | Xem bảng riêng ở mục "Hàng nút sự kiện" | | `activity-system.md` và tài liệu từng sự kiện |

## Thú cưỡi
- `src/game/mount.ts` (luật), `src/ui/mountPanel.ts` (bảng 500x410 theo `MountPanel.as`; điện thoại dọc dùng bản 330x570), `tools/pack/mountData.ts` (số liệu, hình, lời hướng dẫn). Tab "Đổi Th.Cưỡi" của bản gốc không có vì dữ liệu không có hình thú nào loại 2.
- Hình: `pnpm pictures mounts [--again]`. `tools/pack/newer.ts` đọc `resource/creature/<tên>.swf_NEW.swf`, chỉ lấy động tác 8 (đứng) và 9 (chạy). Người cưỡi có bảng hình riêng `<tên>-ride`. Áo thời trang không có hình cưỡi nên vẫn đi bộ, như bản gốc.
- `src/world/actor.ts` vẽ thú dưới người, mỗi hình đặt theo chân của nó.
- Máy chủ luôn gửi `mountResCode` là 0 khi vào bản đồ (`internal/application/item/appearance.go`, `internal/application/scene/service.go`), nên người đến sau chưa thấy ai đang cưỡi.

## Ủy thác và Trang Viên
- `src/game/offline.ts`, `src/ui/offlinePanel.ts`: kinh nghiệm cho thời gian vắng mặt, tab nhân vật và tab pet đang ra trận.
- `src/game/farm.ts` (luật, giá, mọi lệnh), `src/ui/farmPanel.ts` (đất 16 ô, công cụ, bạn bè), `src/ui/farmWindows.ts` (shop, kho lương, sự kiện). Điện thoại dọc: đất ở trên, phần còn lại ở dưới.
- Hình và số liệu khoáng: `node tools/pack/farm.mjs` ghi `art/farm/` và `art/data/farm.json`. Phải chạy một lần trên máy mới, `pnpm pictures` không làm việc này.
- Giá mở đất và thăng cấp trừ ngân phiếu (`moneyBind`). Máy chủ báo trừ bằng `onMinusMoney`, `session.ts` nay nghe tin này.

## Câu cá, hái thuốc, đào bằng găng, trồng trọt
- `src/game/gathering.ts` (luật, mã trả lời, chữ), `src/ui/gathering.ts` nối tất cả vào màn hình chính. Số liệu `art/data/gathering.json`: `pnpm pictures gathering`.
- `gatherBar.ts`: thanh chờ (`onGathering`, `quitGathering`) và biểu tượng cây chín (`onGetRipeMsg`). `productPanel.ts`: cửa sổ "Thu thập" (`productInit`, `onProductReady`, `onProduct`, `onProductCancel`); đang mở thì không đi được, đóng là dừng. Thuốc MP và mức % lưu vào `pid`, `p1`. `spotTip.ts`: ô thông tin khi rê chuột vào hồ cá, thảo dược, nguyên liệu, cây trồng.
- Câu hỏi ở ruộng: `doubleHarvest`, `ripenImmediately`, `uproot`. Dấu trên đầu người đang làm việc: `onSetCharState` 13, 26, 27, 28.
- Cây lớn dần nhờ `onNpcReload`. Hình cây lấy từ `CROPS` trong `tools/pack/gathering.ts`. Hình chín 2060090000144 (cây 1528) không có trong bản gốc, nên cây đó giữ hình đang lớn.
- Bộ Đồ Nghề (2501 đến 2504) dùng như găng; số giây và cấp lấy từ `tools` của `productInit` (`withTools`), không có thì lấy từ dữ liệu đóng gói.
- "Mua găng" mở shop 32 ngay trên máy người chơi, vì máy chủ không có `clickShop`.

## Hàng nút sự kiện: ai làm nút nào
Cửa sổ nào xong thì thêm một dòng vào `src/ui/eventWindows.ts`. Cột "Máy chủ" chỉ cho biết các lệnh của bảng gốc có hàm trả lời hay không, chưa thử từng lệnh. Nhận một dòng trống thì ghi tên thread vào cột "Ai làm" trước khi bắt đầu. Các dòng thiếu phần máy chủ nằm cuối.

| Số | Nút | Bảng gốc | Máy chủ | Ai làm | Tình trạng |
|---|---|---|---|---|---|
| 65 | Báo danh | `DailySignInPanel` | có | thread kiểm tra chế tạo | xong |
| 0 | Sự kiện | `DailyActPanel` | có | thread các bảng (là nút Hằng ngày ở hàng dưới) | xong |
| 2 | Tinh cung | `battleMap` | có | thread thần thú | xong |
| 12 | Sao | `SendCombineActPanel` | có | thread thần thú | xong |
| 28 | N.lượng | `AstrologicPanel` | có | thread thần thú | xong |
| 22 | C.trường | `PVPRoomListPanel` | có | thread các bảng (là nút PK ở hàng dưới) | xong |
| 16 | Đố vui | `QuestioningPanel` | có | thread kiểm tra trang bị | xong |
| 27 | Mê trận | `MazePanel` | có | thread kiểm tra trang bị | xong |
| 13 | Kiếp nạn | `NineBossPanel` | có | thread kiểm tra trang bị | xong (`src/ui/nineBossPanel.ts`); chưa thử đánh vì cần cấp 130; phần thưởng và cấp quái do máy chủ tự đặt |
| 49 | Sổ ma thú | `BossDailyPanel` | có, trừ chiến đấu nhanh | thread kiểm tra chế tạo | xong, thiếu chiến đấu nhanh |
| 14 | Thẻ bài | `CardGamePanel` | có | thread kiểm tra trang bị | xong |
| 79 | Tiêu trừ | `XiaochudasaiPanel` | có | thread kiểm tra trang bị | xong; hình các khối và vụ nổ là hình gốc (`EFF_PLAYER_000467`, đóng gói cùng Đại tiệc); nút Shop mở shop đổi điểm số 6 |
| 80 | Khóa học | `texunkecheng` | có | thread kiểm tra trang bị | xong (`src/ui/coursePanel.ts`), đã mua khóa cao cấp, mua exp và nhận thưởng thử |
| 81 | Ảo ma | `XiulianshiPanel` | có | thread kiểm tra chế tạo | xong |
| 59 | Bí cảnh | `SecretTreasureHuntPanel` | có | thread kiểm tra chế tạo | xong, xem `secret-realm.md` |
| 63 | Đại tiệc | `AnniversaryPanel` | có (bảng xếp hạng luôn trống, thưởng xếp hạng chưa mở) | thread kiểm tra chế tạo | xong (`src/ui/fairPanel.ts`, 8 trò chơi trong `fair{Cards,Tools,Boards,Horse}.ts`, hình gốc từ `tools/pack/fairTable.ts`); đã chơi thử cả 8. Ống nước dưới vòi (ô thứ 4) người chơi không bấm được, nên máy chủ đặt sẵn một ống thẳng: loại ống là mình chọn, bản gốc không ghi |
| 25 | Lễ hội | `SmallGamePanel` | có, máy chủ chỉ nghe kết quả như bản gốc | thread kiểm tra chế tạo | xong (`src/ui/smallGamesPanel.ts`, `memoryGames.ts`, `raceGames.ts`); đã chơi đủ 4 trò, chưa thử mua lượt; dải hình trên cùng nằm trong tệp không có nên viết bằng chữ; phần thưởng do máy chủ tự đặt |
| 19 | Shop VIP | `VipShopPanel` | có | thread kiểm tra chế tạo | xong |
| 51 | Lò luyện | `MysteryFurnace` | có | thread hoàn thiện game | xong |
| 26 | Ấn chương | `MedalPanel` | có | thread hover | xong: `medalPanel.ts`, `game/medals.ts`; bảng số từ `node tools/pack/power.mjs` |
| 72 | H.chương | `ExplorerMedalPanel` | có | thread hoàn thiện game | xong |
| 39 | Ấn thạch | `StoneSealPanel` | có | thread hover | xong, giấy da và ảnh cơ thể như gốc. Phan yêu cầu 29/12: ô nhỏ cạnh nút "Gỡ nhanh" (`sealGems.ts`) nhận ngọc kéo từ túi, hoặc bấm để chọn ngọc rồi khảm vào lỗ trống đầu tiên; bấm một lỗ trống thì chọn cho đúng lỗ đó |
| 64 | Ma tâm | `MonsterHeartPanel` | có | thread hover | xong |
| 66 | Pha lê | `MagicCrystalPanel` | có | thread hover | xong |
| 68 | Cầu hồn | `QiLingPanel` | có | thread hover | xong |
| 82 | Bảng khắc | `Moyintuce` | có | thread làm nét hình | xong |
| 61 | C.hồn | `WarSpritePanel` | có | thread hoàn thiện game | xong |
| 57 | Hắc diệu | `HeiYaoShiPanel` | có gói heiyaoshi, chưa đối chiếu từng lệnh | thread hoàn thiện game | xong |
| 18 | Xủ quẻ | `PetSoulProductPanel` | có | thread thần thú | xong |
| 29 | Tiến hóa | `PetHandbook` | có | thread client | xong 30/12: nút mở Sách Tiến Hóa như bản gốc, trang Tiến Hóa mở từ trong sách và từ cửa sổ Pet |
| 35 | T.phú pet | `PetTalentPanel` | có | thread hover | xong: `talentPanel.ts`, `talentBag.ts`; hình và bảng số từ `node tools/pack/power.mjs` |
| 58 | Hồn pet | `PRSPanel` | có | thread thần thú | xong (`src/ui/trueSoulPanel.ts`); đã thử thu thập miễn phí, thăng cấp cây, kích hoạt, hóa thân, đổi 3 mảnh; chưa thử thu thập bằng vàng và hóa thần đặc biệt; tỉ lệ thu thập do máy chủ tự đặt |
| 71 | Linh thạch | `PetStonePanel` | có | thread thần thú | xong |
| 75 | Điêu khắc | `PetPVESystem` | có | thread thần thú | xong |
| 43 | R.luyện | `TrialsPassMainPanel` | gần đủ, thiếu `trialsTimerAward` | thread kiểm tra chế tạo | xong |
| 24 | Bí trận | `MagicArrayPanel` | có | thread hoàn thiện game | xong: `prayerPanel.ts`, `game/prayers.ts`; chỉ hiện khi nhân vật có exp chuyển sinh; mỗi cấp cần quân hàm chuyển sinh như bảng gốc (máy chủ kiểm tra) |
| 38 | Ảo cảnh | không có bảng, nút gọi `canEnterTreasureHunt` | có | thread hoàn thiện game | nút xong; chưa vào bản đồ thử vì sự kiện mở theo lịch |
| 41 | Kỳ thạch | `HulaPanel` | có | thread hoàn thiện game | xong với dữ liệu giả: `game/plaza.ts` (đếm điểm y như `gemplaza/queue.go`, sửa một bên phải sửa cả hai), `plazaField.ts`, `plazaPanel.ts`; chưa chơi thật (chủ nhật 14:00, cách tuần, nhóm từ 2 người) |
| 44 | Tula | `DotaPanel` | có | thread hoàn thiện game | xong với dữ liệu giả: `game/tula.ts`, `tulaField.ts`, `tulaPanel.ts`; chưa chơi thật (thứ bảy 15:30, cấp 80) |
| 55 | Hoan lạc | `TripleTownPanel` | có | thread hoàn thiện game | xong với dữ liệu giả: `game/triple.ts`, `tripleField.ts`, `triplePanel.ts`, `turnBox.ts`, `combo.ts`; chưa chơi thật (thứ bảy 12:30, nhóm từ 2 người) |
| 48 | Phụ bản | `AutoTaskPanel` | có (`autoTaskSweepSure/Cancel` chỉ là hàm cũ không nút nào gọi) | thread kiểm tra chế tạo | xong (`src/ui/sweepPanel.ts`); đã thử chạy, xếp hàng, hoàn thành bằng vàng, nhận thưởng, dừng; phụ bản 16 máy chủ còn đóng vì bản gốc không có bảng thưởng |
| 9 | Sự kiện mới | `NewServerActPanel` | thiếu `getActAwardInfo`, `takeActRankAward`, `takeSectionAward` | thread kiểm tra chế tạo | chờ phần máy chủ |
| 56 | Lợi tức mua sắm | `MonthWelfarePanel` | chỉ trả bảng rỗng; thiếu `getMonthWelfareZK`, `playMonthWelfareTurnTableOne`, `playMonthWelfareTurnTableAll` | trống | chờ phần máy chủ |
| -1 | Phúc lợi | `WelfarePanel` | chỉ trả bảng rỗng; thiếu `getMonthlyWelfare`, `gainMonthlyWelfare`, `buyManagePlan`, `takeManagePlanAward`. Bản gốc là sự kiện Tết 2017 | thread kiểm tra chế tạo | chờ phần máy chủ |

**Sự kiện chơi trên bản đồ** (41, 44, 55): sinh vật của sự kiện đặt qua `scene.pieces` (`world/pieces.ts`: `put, walk, face, change, life, sign, burst, take`), không phải NPC của máy chủ; rời bản đồ thì `onCleared` dọn hết. Vị trí, lời và hình lấy từ mã gốc bằng `tools/pack/fieldTable.ts` (`node tools/pack/run.mjs events`), ra `data/{triple,tula,plaza}.json` và `field/*.svg`.

### Các cửa sổ đúng từng điểm như bản gốc (25/12)

- Sổ ma thú, Shop VIP, Báo danh, Ủy thác, Trang Viên và ba bảng nhỏ của nó đặt chữ, nút, ô theo số đo lấy từ client cũ đang chạy. Công cụ: `src/ui/exact.ts` (`line`, `lines`, `press`, `box`, `shown`, `stepper`, `tabsAt`, `goodAt`, `price`), chữ quá dài thì nhỏ lại. Bảng mới nên dùng lại.
- Còn thiếu ở Trang Viên: xem lại trận (`replayPetFight` có ở máy chủ, bản web chưa có màn hình phát), nút mua Hoạt Lực Dược Thủy cạnh năng lượng (máy chủ thiếu `useItemGold2`). Mô tả tinh quái của bản gốc là tiếng Trung nên không hiện.
- Việc tiếp theo theo thứ tự: Ảo ma (`XiulianshiPanel`, 730x500; máy chủ ở `handlers/activity/tower_rooms.go`, cần `PetFightConf` trước), Bí cảnh, Đại tiệc, Lễ hội, R.luyện, Phụ bản, chiến đấu nhanh bằng thẻ (`bossDailyFinishByCard`, đang luôn từ chối), Đấu giá (`auctionSearch`, `closeAuction` còn rỗng).

### Sổ ma thú và Shop VIP
- `src/game/bosses.ts`, `src/ui/bossPanel.ts`. Danh sách trùm đọc từ `internal/domain/activity/boss_config.go` khi đóng gói (`tools/pack/bosses.ts`), nên đổi ở máy chủ thì chạy lại `node tools/pack/events.mjs`. Số lượt (mỗi con 4, cả ngày 32, VIP thêm) đi kèm câu trả lời của máy chủ, không đóng gói.
- Chiến đấu nhanh bằng vé (vật phẩm 7012): `bossDailyFinishByCard` của máy chủ không trừ vé, không trừ lượt và không trao thưởng, nhưng vẫn ghi một lần vào nhật ký hoạt động. Vì vậy nút Nhanh chỉ báo chưa có.
- `src/game/vipShop.ts`, `src/ui/vipShopPanel.ts`. Danh sách 71 món (`art/data/vipGoods.json`) cũng do `events.mjs` ghi. Giá đã giảm theo cấp VIP do máy chủ gửi, luôn trả bằng Vcoin.

### Bảng khắc
- `src/game/imprint.ts`, `src/ui/imprintPanel.ts`, `tools/pack/imprint.ts` (8 trang, giá và thuộc tính từng cấp, ghi `art/data/imprints.json` khi chạy `events.mjs`). Máy chủ trả lời bằng tin `onMYTCData`.
- Bản gốc thu tiền nạp (1299 Coin, 599 Go VPT); máy chủ mới thu vàng gấp 10 (12.990 và 5.990), nên bảng ghi đúng số vàng bị trừ.
- Điện thoại dọc: tổng thuộc tính và trang đang chọn dùng chung một chỗ, dòng "Tổng cộng" ở đầu danh sách để quay lại.

### Tinh cung và N.lượng
- `src/game/stars.ts`, `src/game/starMap.ts`, `src/ui/starPage.ts` (tab của bảng nhân vật), `src/ui/starMapPanel.ts` (bản đồ 12 cung, kết quả trận), `src/ui/starRunPanel.ts` (tự động). Kết quả trận Tinh Cung nằm trong câu trả lời `battlePlayEnd`, không có `rewards`.
- `src/game/energy.ts`, `src/ui/energyPanel.ts`: Năng Lượng Tự Nhiên. Máy chủ trả lời bằng tin (`onGetAstrologicData`, `onAstrologicStarsRefresh`, `onPickStar`), chỉ `lookFormula` trả lời trực tiếp. Kỷ lục của người khác luôn rỗng vì máy chủ không lưu, nên khung đó ghi công thức mình vừa hoàn thành.
- Vị trí, cỡ, màu và chữ trong các cửa sổ này lấy đúng số đo của bản gốc (`StarInstanceMap`, `TaskSweepPanel`, `StarAdditionPanel`, `StarSpeedUpPanel`, `StarEffectPanel`, `StarBattleReport`, `AstrologicPanel`), chỉ khung và phông chữ là mới. Bốn chỗ xê dịch vài chấm vì chữ Nunito rộng hơn: thời gian còn lại và tổng cấp ở tab Tinh Cung, cột số của Hiệu ứng quan sát, điểm ở bản đồ. Nút Thức tỉnh ở giữa tab Tinh Cung của bản gốc chưa có.
- Hình và số liệu: `pnpm pictures stars` ghi `art/stars/`, `art/data/stars.json`, `art/data/fairies.json`.

### Sao Lấp Lánh
- Tạm tắt từ 30/12/2026 theo ý Phan: hoạt động 12 có `enable` = false. Mở lại ở trang hoạt động của trang quản trị. Khi tắt, máy chủ không đưa danh sách gói và không bán (`send_combine_open.go`).
- `src/game/bundles.ts`, `src/ui/bundlePanel.ts`: vị trí theo `SendCombineActPanel` và `SendCombineItem`. Số lần mua máy chủ chỉ giữ trong bộ nhớ, khởi động lại là về 0. `BuySendCombine` đưa vật phẩm trước khi trừ tiền, túi đầy giữa chừng thì vật phẩm đã đưa không bị trừ tiền (cần sửa).

### Hồn pet (58, `PRSPanel`): đã đo, chưa viết
- Cửa sổ 640x490, 4 thẻ: Cây Chân Hồn, Thăng Cấp, Thần Hóa, Đổi Thần Dụ. Đo lại bằng `node tools/original/look.mjs PRSPanel`.
- Mở: `initPRSPanel(cid)` trả `{tid, actArr, actLimitObj, useSid, chipBag, excBag}`. Các lệnh khác không trả lời mà gửi về `updatePRSPanel`, `updatePRSChipBag`, `updatePRSExcBag`, `onReplacePRSShow {cid, prsUseId}`, `onGetPRSChip {t, id, num}`; số dư qua `onUPP` (`realSoulStone`, `realSoulCrystal`).
- `movePRSChip(cid, từ, đến, 1)` đưa cả chồng mảnh từ túi vào ô đổi, `2` là ngược lại. Ô đổi có 3 ô, túi mỗi trang 10 ô.
- Bảng: `TBL_PRS_TREE`, `TBL_PRS_SHOW`, `TBL_PRS_CHIP`. Hình: icon `4130220000603` đến `4130220000621`; dáng thần ở `sheets/creature/NPC_CRE_0012xx`.
- Giá lên cấp khác nhau: bản gốc ghi `costStone` của cấp đang có, máy chủ trừ `costStone` của cấp kế. Cần xem lại khi viết.

### Tinh Linh
- Mở bằng nút tinh linh cạnh khung pet góc trên bên trái, từ cấp 80, như `PetCanvas` của bản gốc. `src/game/fairies.ts`, `src/ui/fairyPanel.ts` (bảng chính), `fairyCare.ts` (nuôi dưỡng, cho ăn, hiệu quả), `fairySkills.ts` (học skill, thiết lập thứ tự), `fairyLooks.ts` (hoán đổi).
- Vị trí, cỡ, màu và chữ lấy từ số đo của `FairyManagerPanel` và các bảng con. Bản gốc kéo vật phẩm từ túi vào ô, ở đây bấm vào ô để đặt vật phẩm phù hợp kế tiếp. Bản gốc không có nút thả tinh linh nên ở đây cũng không có.
- Trong dữ liệu `ste` là Lực, `sta` là Nhẫn.

### Đố vui
- `src/game/quiz.ts` (giờ, đáp án, ba vật trợ giúp), `src/ui/quizPanel.ts`. Quy tắc và giờ mở (12:30, 20:00, ghi danh trước 5 phút) ở `internal/application/quizshow/show.go`.
- Câu hỏi: `node tools/pack/answers.mjs` ghi `art/data/answers/`, phải chạy một lần trên máy mới. File cố ý không chứa đáp án đúng, vì ai cũng tải được. Mê trận dùng chung file này.
- Đóng cửa sổ thì cuộc thi vẫn chạy, bấm nút để mở lại. `subAnswer` trả một số nên dùng `Session.askNumber`.
- Mới xem bằng dữ liệu giả, chưa chơi một vòng thật.

### Báo danh
- `src/game/attendance.ts`, `src/ui/attendancePanel.ts`. Hình: `node tools/pack/events.mjs` ghi `art/events/`, chạy một lần trên máy mới. Lịch vẽ bằng HTML vì nền gốc có chữ Hán.
- Chữ gốc ghi thưởng ngày cảm ơn theo tiền nạp, nhưng máy chủ tính theo vàng đã tiêu trong bảng này (ký bù, tăng tỉ lệ). Chữ mới nói đúng theo máy chủ.
- `data.daily_signin_lucky_tiers` chỉ có mốc của tháng 5/2026, và danh sách ngày vui vẻ chỉ có vật phẩm 4015 đã bị bỏ. Hai ngày này hiện không có quà cho đến khi có số liệu mới.

## Tiến Hóa pet
- `src/game/petEvolution.ts` (luật), `src/ui/evolutionPanel.ts` (540x445 theo trang đầu của `PetEvolutionPanel.as`; điện thoại dọc 330x580), dữ liệu `petEvolution.json` từ `packEvolutions` trong `tools/pack/petData.ts` (`pnpm pictures pets`).
- Sách Tiến Hóa (30/12/2026): `src/game/petBook.ts` (luật, thưởng cả hệ giống `pet_growth.go`), `src/ui/petBookPanel.ts` (756x510, đúng chỗ của `PetHandbook.as`), dữ liệu `petBook.json` từ `tools/pack/petBook.ts` (`pnpm pictures petBook`). Lệnh `activePet {num, pid}` và `activePetGold {num, pid, moneyType}`; bị từ chối thì chỉ có `onMidNote`, nên gọi bằng `askUnless`. Nút vàng chỉ hiện khi có VIP, không qua khóa vàng, như bản gốc. Chữ "Tổng Quan" ở trang pet là của bản gốc (không hiện tên pet). Cuộn giấy (`juanzhou_mc`): `src/ui/scroll.ts`, mở chậm 1,2 giây khi mở sách, 0,3 giây mỗi lần bấm mục; tờ giấy đục như Flash (mặt nạ trên timeline không tính độ trong, bản ở cổng 5174 vẽ mờ là sai). Phan duyệt giữ cửa sổ này 30/12. Mới thử với máy chủ giả.
- Chỉ hiện pet lớp 10 có mục trong sổ pet đã kích hoạt (`self.activePetObject[mục].actived`) và chưa tiến hóa. Máy chủ đòi thêm nhân vật cấp 120 và pet đã khóa.
- Trang Vũ Hóa (`featherPage.ts`) và Khế Ước (`contractPage.ts`) của cùng bảng, từ 29/12/2026: luật ở `game/petFeather.ts`, bảng số và hình do `tools/pack/growth.ts` lấy từ bản gốc (`pnpm pictures pets`). Bảng "Giác ngộ nhân vật" (`awakenPanel.ts`, `game/awaken.ts`) mở bằng nút "Giác ngộ" ở trang Tinh Cung.

## Client cũ (`client-demo`): vì sao chậm, đã sửa gì, khung nạp ở đâu
1. Nó chạy chính chương trình gốc: mã được dịch sang JavaScript khi một hàm được gọi lần đầu (`src/player/avm`), và mỗi khung hình vẽ lại cả màn hình bằng Canvas 2D trên một canvas (`flash/stage.ts`, `loop`).
2. Số đo ngày 25/12 trên máy Mac: đứng yên, đi lại, đánh quái và mở bảng đều 59 đến 60 hình/giây, mỗi lần vẽ 1 đến 2 ms. CPU giả lập chậm 4 lần: 47 hình/giây khi mở bảng, mỗi lần vẽ 13,6 ms, đi lại khoảng 24 hình/giây. Chưa đo cảnh đông người và điện thoại thật.
3. Các nhịp khựng đo được: vào trận 0,53 giây (mới giải thích được một phần), bấm chuột trong trận 0,2 giây, mở bảng 0,12 giây (0,65 giây ở CPU chậm).
4. Đợt lag nặng lúc 10:14 không do client: máy hết CPU vì một bản sao 2.000 file nằm trong thư mục dự án.
5. Đã sửa: đọc điểm ảnh khi bấm (từ khoảng 33 xuống dưới 1 ms khi card đồ họa bận). Phóng to hình chạy ở worker (`finerWorker.ts`).
6. Đã đo và bỏ: dịch trước mã của trận đấu và bảng, vì chỉ tốn 0,02 đến 0,04 giây trong cả cảnh.
7. Chưa làm, có ích nhất cho máy yếu: vẽ nền bản đồ và giao diện trên canvas riêng; giữ lại hiệu ứng phát sáng, đổi màu và hình cắt theo khuôn thay vì tính lại.
8. Khung: chương trình xin `/original/symbol/<số>/<trạng thái>.svg`; `tools/original/serve.ts` trả theo thứ tự `replacements/symbol-<số>.png`, `iconFor(số)`, `skinFor(số, hộp)` của `skins/index.ts`, rồi mới đến hình gốc. Hình mới phải cùng số và cùng kích thước hộp thì mọi bảng giữ nguyên chỗ; bốn góc được giữ khi kéo giãn.
9. `/?goc` mở client cũ với khung và icon của mình; `/?goc&icons=goc` là hình gốc hoàn toàn. Muốn thêm một bộ khung thứ hai thì thêm một tham số như `ownIcons` trong `flash/pictures.ts` và một nhánh trong `skinFor`.
10. Thư mục này chưa vào git, chỉ chạy bằng máy chủ dev ở 127.0.0.1, chưa có bản đóng gói, và cần cầu nối `tools/bridge`. Vite tải lại trang khi file đổi, nên người đang chơi phải đăng nhập lại. Đừng đổi `/?goc` thành khung mới khi tôi đang so layout.

## Trạng thái lúc 17:30 ngày 25/12: layout về đúng bản gốc

- Xong và đã lên 5191 (a75f3d8f): màn hình chính theo số đo gốc ở màn hình rộng từ 960 (`netBox`, `questGuide`, `eventBar`, `mapBar`, `sideMenu`, `chatBox`, `quickBar`, `bars`, `portraits`). Màn hình nhỏ giữ layout riêng.
- Nhân vật, pet, luyện pet, Hộ Vệ: khung đã cùng kích thước với bản gốc, chưa so từng chi tiết bên trong. Thú cưỡi chưa so được, vì nhân vật thử chưa mở (cần Sơ Cấp). Tiến Hóa thiếu các tab và lưới pet của bản gốc.
- Chưa làm: Kính Hỷ (nút đã có, chưa có bảng; `JXHD.as` gọi `getJXHDList` và `getJXHDAward`, máy chủ chỉ có cái đầu), VIP, xem người chơi khác, Tủ đồ, Hồn Khí, Danh hiệu, chữ đỏ "Đang báo danh" dưới nút sự kiện, đổi kênh, bản sửa Auto số 7 (`/mnt/project-files/auto/`).
- Ma Hồn dở dang, chưa commit: `src/game/petSoul.ts`, `tests/petSoul.test.ts`, `learnSouls` trong `session.ts`, `soulData` trong `data.ts`, `packSouls` trong `tools/pack/petData.ts`. Còn thiếu bảng và hình ngọc.

## Cửa sổ xếp lớp, phím tắt, tin sự kiện (25/12 tối)

- `src/ui/layers.ts`: cửa sổ nằm đè lên nhau ở giữa như bản gốc; bấm vào cửa sổ nào thì nó lên trên, kéo thanh tiêu đề để dời. Chỉ Shop, Kho và nút "Túi" của Pet mới đứng cạnh Túi đồ (`showWindow(ui, box, partner)`).
- `src/ui/keys.ts`: phím của bản gốc theo vị trí phím (gõ tiếng Việt không ảnh hưởng). ESC một lần đóng mọi cửa sổ. Chưa có phím A (tìm đối thủ), F (bay), R (thành tựu) vì các phần đó chưa có. Danh sách trong Trợ giúp phải khớp.
- z-index: cửa sổ từ 10, câu hỏi và thông báo từ 102, ô thông tin 150.
- Bản đồ thế giới: bấm địa danh là dịch chuyển ngay; chỉ hỏi khi không có phù và phải trả tiền (`fareFor().asks`). Trưởng nhóm có ô "Đưa cả nhóm đi".
- Tin cho cả máy chủ đi qua `onSystemMidMsg`, client-web hiện ở giữa phía trên (`place.news`). Thông báo riêng vẫn là `onSystemSay`.
- Kênh chat của từng thông báo theo `CallBack.as` gốc (`NOTES` trong `game/chat.ts`, 29/12): `onSystemSay` là [Hệ thống], `onBlueMsg` là [Thông báo], `onRedMsg` và `onSystemMidMsg` là [Sự kiện]. `onMidNote` và `a` chỉ hiện trên màn hình, không ghi vào chat. `onAddItem` là [Thông báo] "Nhận: tên món", tên mang màu phẩm chất.
- Biểu cảm: 23 hình của bản gốc trong `art/faces.webp` (ngoài git, làm nét bằng `~/Documents/mcgame-art/khung-goc/lam-bieu-cam.mjs`), bấm là gửi ngay, hiện trong khung chat và trên đầu 3 giây.

## Trận đấu (25/12, 21:35)

- Đang bật Auto thì không hiện bảng lệnh và không chờ (như `PetCmdCanvas.show` của bản gốc). Chỉ giữ 1,15 giây giữa hai lần gửi lệnh, vì máy chủ bỏ lệnh giống hệt gửi lại sớm hơn.
- `src/ui/petOrders.ts`: bảng nhỏ chỉ có chiêu chủ động của pet, thay cho cả cửa sổ Pet.
- `.own-states`: hiệu ứng của chính mình ở mép trên (BuffCanvas của bản gốc), rê chuột xem số lượt còn lại. Máy chủ gửi thêm `buffAdd.round`; chưa có số đó thì ghi "Trong trận này".
- Buff có `icon_code` 0 trong dữ liệu (171 trên 1.863) thì bản gốc cũng không vẽ gì.
- Hình của chiêu là do ta chọn, vì bốn cột hiệu ứng trong bảng chiêu gốc đều bằng 0. Sửa trong `BY_NAME` của `effects.ts`, rồi chạy `pnpm pictures` hoặc sửa cùng tên trong `art/data/effects.json`.
- Tìm đường: `Ground.nearestTo` tìm chỗ tới được gần điểm bấm nhất trước khi tìm đường. Trước đó mỗi lần bấm vào nước hay cây phải dò cả bản đồ hai lần.

## Hộp pet, sao, cửa sổ chọn quà (25/12, 22 giờ)

- `ui/petTip.ts`: hộp rê chuột của pet, chỗ nào cũng theo `TipCre.as`. Pet mang số 0 là pet chưa nhận (trong túi tự chọn): tư chất hiện "±20%".
- `ui/petStars.ts`: 12 sao, hình `star.webp` (sáng) và `stardark.webp` (tắt); sao trang bị là `gearstar.webp`. Bộ lấy hình `client-demo/tools/original/pictures.ts` bỏ qua bộ lọc màu của PlaceObject3 và tô cả chỗ trong suốt khi có cộng alpha: hình có hai thứ đó phải làm tay.
- Sao 9 đến 12 cộng thêm 0,1 / 0,3 / 0,35 / 0,4 vào phẩm chất trong hộp rê chuột (`starGrowth`), cửa sổ Pet thì không, đúng như bản gốc.
- `ui/giftPick.ts`: túi tự chọn theo `MultiItemPanel.as` (204x244). Tên và hình pet lấy từ `data/petTemplates.json` (`node tools/pack/run.mjs pets`).

## Bag at the side and lists under a place

- `ui/workshopBag.ts`: `foldBag` is the bag that folds out at the right (pages above, long box below), `bagHandle` its handle. The workshop uses it through `sideBag`, "Luyện pet" through `ui/trainBag.ts` (pets above, pills below, open from the start, not on an upright phone).
- A press puts the thing into the place that takes it: empty places first (`game/trainPlaces.ts`). On a page with several pet places the main pet is only changed at its own place.
- Lists to choose from stand under the pressed place (`listUnder` in `ui/original.ts`), above it when the screen ends. Explanations of a thing still stand beside the window (`tipOf`).

## Mail, achievements, daily events (25 Dec 2026)

- Mail (`game/mail.ts`, `ui/mailPanel.ts`): opened by a person of type 3 ("Thùng Thư ..."). `clickNpc` tells type 3, `npcFuncClick` answers with `initViewMailManagerPanel`. A player sends words only; money, things and "Thu phí" stay refused by the server, so the original's fields for them are not shown.
- Achievements (`game/achievements.ts`, `ui/achievementPanel.ts`): `Deeds` must exist before `session.enter`, because the log comes with `onChooseCharactor`. Finished ones first, then by points.
- Daily events (`game/daily.ts`, `ui/dailyPanel.ts`): the list stands in the program of the original (`DailyActPanel.as`). Days count from Sunday as on the server; the original showed them one day late. "Mở giao diện" opens a window by the panel number of the original (`windows` in `main.ts`).
- Data of both: `node tools/pack/run.mjs deeds`. Pictures at the bottom: `~/Documents/mcgame-art/khung-goc/lam-viec.mjs`.

### Lệnh không có câu trả lời

Hàm của máy chủ trả về `nil, nil` thì không gửi câu trả lời nào. Gọi bằng `ask` sẽ chờ 6 giây rồi báo "Máy chủ chưa trả lời" dù việc đã xong. Với các lệnh đó dùng `session.askQuiet` (im lặng 2 giây là xong, bị từ chối thì báo ngay) hoặc `sendOnly`. Ngày 26/12 đã rà hết: danh sách bạn, sư đồ, gửi thư, Năng Lượng Tự Nhiên, ký bù, Sổ Tay Ma Thú, chiêu của tinh linh, bang hội.

## Phím tắt và hướng dẫn giao diện (26/12)
Phím theo đúng bảng HelpPanel của bản gốc (`main.ts`, `ui/keys.ts`). Thiếu O vì túi tiện dụng đã bỏ, và CapsLock. "G.diện" trong Trợ giúp mở `ui/uiHelp.ts`: đánh số từng phần của màn hình; đổi tên lớp hoặc `aria-label` của một thanh thì sửa danh sách `PARTS`. NPC loại 6 mở kỹ năng, loại 14 mở đố vui (`Conversation.doors`).

## Số lẻ của pet (29/12)
`numberOf` cắt phần lẻ, nên không dùng cho `growRate`. Màu tên pet lấy qua `shownRank` (`game/pets.ts`), theo `colorByGrowRate` của bản gốc: đến 1.1 trắng, 1.3 lục, 1.6 lam, 2 tím, trên 2 cam.

## Màu theo bản gốc (29/12)
Vật phẩm, pet và nhiệm vụ dùng chung `--q-*` trong `ui/values.css`, đúng MSG_ITEM_COLOR; đừng làm dịu lại. Viền ô (`rim` trong `see`) theo Slot.as: chỉ trang bị, nguyên liệu, rune 503, lông vũ và vài món loại 550 của người chơi mới có viền màu; đồ bày trong shop không có. Tên nhiệm vụ theo `questColour`, thứ cần nộp theo `needColour` (phẩm chất yêu cầu), quái đỏ, NPC vàng.

## Động tác nhân vật và chiêu (29/12)

- Người chơi phải đóng gói từ `PC_*.swf_NEW.swf` (`PEOPLE` trong `tools/pack/pack.ts`). Tệp `PC_*.swf` cùng tên là bộ vẽ cũ, khác tư thế và màu. Quái và pet ở hai loại tệp giống nhau.
- Vũ khí lệch khỏi tay trong nhiều khung ra đòn là có sẵn trong bản gốc (kiểm 31/12), không phải lỗi đóng gói. `EQUIP_*.swf` và `EQUIP_*.swf_NEW.swf` vẽ cùng vị trí, chỉ khớp bộ người cũ `PC_*.swf`; bộ người mới đổi tư thế mà vũ khí không vẽ lại. `CharactorGraphic` trong tệp chính đặt hình ở `-midX + xoff`, `-footY + yoff` cho cả người lẫn vũ khí, không bù thêm, đúng như ta làm. Người chuyển sinh (011 đến 016) khớp với vũ khí 021 của họ. Thời trang không hiện vũ khí, như bản gốc.
- Mã 2050070 là nam, 2050080 là nữ. Hình làm nét của bộ đúng nằm ở `giao/sheets/creature/PC_*-new`.
- Bản gốc: `BH_RUN_FAST` = 1 (8 khung), `BH_RUN_NORMAL` = 2 (16 khung). Đi trên bản đồ luôn dùng số 2. Khi cưỡi thú: 8 đứng, 10 chạy thường (suy ra từ số khung, tên hằng không còn trong tệp nào).
- Chiêu bẩm sinh của pet dùng hiệu ứng cũ; hình mới `EFF_PLAYER_9000xx` không vào gói (`BIRTH_SKILLS` trong `redrawn.ts`), theo ý Phan.
- Quái Sổ Tay Cao Cấp (STCC) dùng ảnh gốc, theo ý Phan 30/12: 16 hình và 18 chân dung trong `client-web/tools/pack/handbookArt.ts`. Quái khác dùng chung hình cũng về ảnh gốc. Đổi danh sách thì chạy `node tools/pack/run.mjs redrawn` rồi `node tools/pack/run.mjs icons` (icon đổi màu vẽ từ chân dung). File phim gốc của các hình này không còn trong repo, bản đóng gói gốc nằm ở `~/Documents/mcgame-art/ban-cu`.
- Kiểm tra: `tests/figures.test.ts`.

## Hoạt cảnh trong trận (29/12)

- Nguyên nhân hình chiêu sai: bộ đóng gói chỉ vẽ một lớp hình dài nhất của file, bỏ tỉ lệ, góc xoay, màu, bộ lọc và các lớp khác; trận chạy hình theo nhịp ghi trong file (12 hoặc 30) và cắt ở 1,8 giây; cỡ và chỗ đặt đoán bằng tay; vài loại lấy nhầm hình trang sức nhân vật hoặc cửa sổ.
- `tools/pack/effect.ts` chạy mọi lớp hình theo thời gian, kể cả lệnh `stop` và `gotoAndPlay`, chỉ cho `EFF_PLAYER_0xxxxx` và `100xxx`. Nhịp luôn là 24 hình một giây, vì file nạp vào chạy theo sân khấu chính. Hình biến dạng (`morph`) đọc ở `client-demo/tools/original/morph.ts`.
- Độ đục cộng thêm chỉ áp trong viền của hình (`outline` trong `pictures.ts`), nếu không sẽ hiện ô vuông màu.
- Hình trên nền đen (403 dải ngân hà, 416 hoa lửa) được file gốc cộng sáng vào sân (`blend` = 8). `isAdded` trong `effect.ts` ghi `"blend":"add"` vào sheet và `playedOn` vẽ theo; thiếu nó thì hiện ô đen xoáy (lỗi Phan báo 29/12). Đã rà 79 hình chiêu trong gói, chỉ hai hình này cộng sáng ở lớp ngoài cùng.
- `EFFECTS` chỉ còn mã hình, số lần lặp và `wide`. Hình đặt gốc ở chân, cỡ 1. `wide` là hình phủ cả sân, hiện một lần khi chiêu trúng nhiều mục tiêu. Dữ liệu gốc không ghi chiêu nào dùng hình nào, nên bảng này là lựa chọn của mình.
- Động tác xong thì giữ hình cuối tới lượt kế (`holds` trong `actor.ts`, `relax` trong `arena.ts`), như bản gốc. Máy chủ gốc gửi lệnh đứng lúc nào thì không có nguồn, nên ai không có việc ở lượt kế thì đứng lại.
- Nhịp lượt (29/12, 10:40): phát lại đúng trận thật của Phan từ log máy chủ thì thấy trận dùng chiêu đóng sau 1 giây, hình chiêu dài 0,9 đến 2 giây bị cắt, số máu hiện ngay khi vừa giơ tay. Nay `round` trong `arena.ts` cho người ra chiêu giơ tay xong rồi mới trúng đòn, và chờ hình chiêu chạy hết (nhiều nhất 4 giây) mới sang lượt sau. Bản gốc lấy thời gian chờ từ máy chủ gốc, số đó không có nguồn, nên cách chờ này là lựa chọn của mình.
- Nhịp trận x1,25 (29/12, 19:45, Phan): hệ số `PACE` trong `world/fighter.ts`, một chỗ duy nhất. Áp cho chạy vào, đánh, trúng đòn, chạy về, đạn, hình chiêu, số máu và thời gian chờ giữa hai việc. Đứng yên, né và đồng hồ chọn lệnh giữ như cũ. Máy chủ không đếm giờ phát trận, nó chờ client báo `battlePlayEnd`, nên đổi hệ số không cần sửa máy chủ.
- Né đòn (29/12, Phan): `Dodge` trong `arena.ts` theo `dodge()` và `dodgeBack()` của `BattleCreatureView.as`: lệch hẳn sang bên rồi về. Lớp `EnterFrameMove` không có trong `docs/client`, đọc từ chương trình gốc: `play()` không tham số không dừng ở đích mà đi trọn một bước 58 điểm (41 ngang, 41 dọc) dù kịch bản ghi 30; không có hình trung gian; đứng lệch 2 hình (0,083 giây), về chỗ, thêm 1 hình rồi mới sang việc kế. Trước 17:50 bản mình trượt qua lại 30 điểm.
- Đã đối chiếu `asArr` và `frameLabel` của file `_NEW`: số khung và vòng lặp của mọi động tác khớp (đứng 27, chạy 16, đánh 10, trúng đòn 7, thủ 7, phép 12 khung, 24 khung một giây).
- 48 quái có động tác phép hướng 7 dài 87 hình thay vì 12: `even` trong `movie.ts` cắt cho bằng các hướng khác.
- Bản gốc dùng file `_NEW` cho mọi hình trong trận. 11 quái (`REDRAWN_BY_THE_ORIGINAL` trong `pack.ts`) có nét vẽ hoặc chỗ đặt khác thì lấy file `_NEW`. Nhiều file `_NEW` khác thiếu hẳn vài động tác, nên giữ file cũ.
- Động tác không có hình nào thì nhân vật giữ thế đứng, không biến mất (`isDrawn`).

## Chọn mục tiêu và né đòn (29/12/2026)

- Rê chuột khi đang ra lệnh: viền xanh quanh mọi người chiêu sẽ trúng, viền đỏ quanh người không chọn được, như `mouseOverHandler` của `BattleCreatureView.as`. `areaOf` trong `game/battle.ts` tính vùng (cặp trước sau, hàng ngang, chữ thập, ngẫu nhiên) và phải luôn bằng `target_resolver.go` của máy chủ. Vùng và số mục tiêu nằm ở cột 8 và 9 của `data/skills.json` (`pnpm pictures words`).
- Vùng "ngẫu nhiên" gồm người được chọn và những người còn sống đầu tiên theo số chỗ đứng, như `battleGetRandom`. Trước 29/12 máy chủ xếp người được chọn cuối danh sách rồi cắt bớt, nên chiêu có thể bỏ qua đúng người được chọn.
- Chiêu chỉ gây trạng thái (Mê Tâm) mà trạng thái không ăn thì máy chủ gửi `noBlow` ở `sSObj`; không có nó client tưởng là đánh hụt và cho mục tiêu né.

## Dòng bộ trang bị pet trong hộp vật phẩm (29/12/2026)

- `game/petSuit.ts` đếm các món cùng bộ trên cùng một pet, như `getPetEquSuitNum` của bản gốc và `petSuitBonuses` của máy chủ. Dòng đủ món hiện số thật theo màu của món kém nhất cần đến (lam nửa, tím đủ, cam gấp đôi). Dòng chưa đủ thì xám và hiện khoảng. Trước đó dòng nào cũng xám, chỉ là lỗi hiển thị.

## Link vật phẩm và pet trong chat (29/12/2026)

- Shift + bấm món đồ gửi `[@EQ|số món|tên|màu|0|0]` (đồ thường là `IT`), pet là `PET`, đúng dạng của bản gốc. Máy chủ điền lại tên đầy đủ và màu. Hàng chưa ai sở hữu (cửa hàng) vẫn gửi theo mẫu (`EQT`, `ITT`).
- Bấm vào tên mới hiện hộp của đúng món đó, bấm ra ngoài, X hoặc Esc thì ẩn (`ui/linkBox.ts`). Phan chốt 29/12: rê chuột không hiện gì. Đồ của người khác hỏi máy chủ bằng `gdc` (`game/namedInChat.ts`). Pet của người khác được trả đủ chỉ số sau trang bị, mệnh hồn, lông vũ (`handlers/gamedata/shown_pet.go`).
- Tên có thể chứa một cặp ngoặc vuông, như "Lôi Lân Ảnh [Tiến Hóa]". Mẫu đọc link ở `chatLinks.ts` và `chatfmt/links.go` phải giống nhau.

## Costumes on the figure (29 Dec 2026)

- A player's look is `dressResCode` when it is above 0, else `resCode` (`someone` in `game/session.ts`), as in the original. Costumes and changed figures are not dyed; `dye` keeps the colour for the class figure (`dyeOn`).
- `packSheet` packs all costumes of `TBL_EQUIPT_TEMPLATE` (position 21). Later ones exist only as `..._NEW.swf`. Two have no pictures in our copy (2060100200205 and 2060100200206): then `Actor` shows the class figure (`own`).
- Before this, a costume without a packed sheet left the old picture standing, so a dropped shape seemed to stay until a reload.

## Hình chiêu Hiệp Sĩ (29/12/2026)

- Bảng `KNIGHT` trong `game/classSkills.ts` là bộ của video Hiệp Sĩ lần 3. Phan tự chỉ hình cho Bài Sơn Đảo Hải (442), Ngưng Khí Quyết (447), Thiên Ma Giải Thể (443), Ám Hồn (446) và không chê các chiêu còn lại. Ma Tính 311, Nộ Lôi Chiến 309, Liệt Diệm 414, Hồng Liên Xung Trảm 444 là phỏng đoán.
- Từ 31/12/2026 hiệu ứng của Chiến Binh, Thợ Săn, Danh Y, Nhạc Công là bộ vẽ lại (Phan duyệt 10:59): `game/{warrior,hunter,healer,musician}Skills.ts`, số 930, 940, 950, 960. Mỗi chiêu có mười số, chữ số cuối cho biết hình nằm ở đâu (xem `game/drawnSkill.ts`). Lớp `middle` là một hình chung ở giữa mọi mục tiêu; đạn của chiêu không gây sát thương cũng bay tới các mục tiêu báo kèm (`beside`). Hình nằm ở `mcgame-art/bon-nghe/<nghề>/dong-goi`, đóng gói lại bằng `bon-nghe/script/dong-goi/pack.py`. Cường Dũ! của Danh Y chưa có hình mới.
- Từ 31/12/2026 chiêu của quái và boss cũng là bộ vẽ lại (Phan duyệt 11:45): `game/monsterSkills.ts`, 464 tên chiêu (Hào Quang May Mắn của Thỏ Baby để nguyên hình cũ), 131 bộ hình, số 980. Chiêu giống nhau dùng chung bộ. Tra theo tên sau chiêu của nghề, trước loại chung (`EFFECTS`), nên chiêu trùng tên với nghề giữ hình của nghề. Hình ở `mcgame-art/quai-boss/dong-goi`, đưa vào bằng `pnpm pictures redrawn`.
- `own`: hình trên người ra chiêu trước khi chạy vào (Bài Sơn Đảo Hải, 439). `around`: hình quét một lần quanh người ra chiêu, không hiện trên từng mục tiêu (Hoành Tảo Thiên Quân, 440). Máy chủ không gửi lệnh chạy vào khi chiêu trúng nhiều mục tiêu, nên `lunge` và `homeward` trong `arena.ts` tự cho chạy vào rồi về, như trong video.
- Chưa ghép: Ngọc Thạch Thiêu, Cường Hóa Tinh Chuẩn, Cường Hóa Bạo Nộ, Linh Hồn Võ Thánh, Ý Chí Tà Ma.

## Hình chiêu Chiến Binh và Danh Y (30/12/2026)

- Phan chốt: Phá Toái 319, Thần Chi Mệnh 325, Họa Địa Vi Lao giữ vòng chữ phong ấn (021), Xung Kích giữ hình cũ (010005). Thuẫn Kích không phải khối đá 303. Số của một nghề nằm gần nhau.
- Bộ thử 30/12 theo yêu cầu của Phan: Chiến Binh, Nhạc Sĩ và Danh Y lấy theo bảng của BB-MCG (họ chọn theo tác dụng chiêu và dáng hình, không phải dữ liệu gốc). Phan chốt để vậy (30/12), sẽ làm lại hình chiêu trước open test; Thợ Săn, Xạ Thủ, Hiệp Sĩ giữ như bản hiện tại. Theo lời Phan: Khai Sơn Chi Lực hiện tên rồi đánh như đòn thường (010008), Hậu Phát Chế Nhân là chữ V 320, Phá Toái 319, Xung Kích 010005, Họa Địa Vi Lao 021, Thần Chi Mệnh 325. `also` trong `Effect`: vừa có hình cả sân vừa có hình trên từng người. Tấm hình hiệu ứng đóng gói trước 29/12 bị lỗi vị trí, thiếu màu: dùng tấm cũ nào thì chạy lại `pictures sheet` (đã làm lại 312, 333, 450).
- Thiếu 321 đến 324, 326, 327, 330: đã tìm theo tên băm và cả bên trong file ở `frontend/s`, và trong danh sách của repo `luthebao/mcgame` (30/12), đều không có.
- Danh sách gốc "chiêu nào dùng số hiệu ứng nào" không tìm thấy (30/12): không có trong bảng dữ liệu, code Flash, file ở `frontend/s`, repo `luthebao/mcgame` và các bản fork đã xem. Số này do server gốc gửi trong trận. Repo `saianhhg93/BB-MCG` có bảng riêng ở `internal/application/combat/effectmap/skill_effects.json` (650 nhóm chiêu), nhưng nhiều khả năng là họ tự ghép: Phá Toái và Thần Chi Mệnh ở đó khác với số Phan nhớ (319, 325). Chỉ dùng để tham khảo.
- Trang xem hiệu ứng và dữ liệu chiêu: `~/Documents/mcgame-art/hieu-ung-goc/index.html`, dựng bằng `dong-tac-thu/cong-cu/trang-chieu.ts`. Ghi chú của Phan nằm trong trình duyệt, khóa `hieu-ung-goc` và `hieu-ung-goc-chieu`: đừng đổi tên khóa hay chỗ đặt file.
- Trang xem mọi hiệu ứng gốc theo số, có ô ghi tên chiêu: `~/Documents/mcgame-art/hieu-ung-goc/index.html` (dựng bằng `mcgame-art/dong-tac-thu/cong-cu/trang-goc.ts`). Không đưa lên mạng.

## Hình chiêu Xạ Thủ (29/12/2026)

- Bảng ở `client-web/src/game/classSkills.ts`, tra theo tên chiêu và nguyên tố. Server gửi `element` cạnh `skill` (`tellElement` trong `element_chain.go`), vì một tên như Phi Vũ có sáu nguyên tố.
- Hai chiêu liên của Thỏ Baby (Nhịp Đập Trái Tim, Quyến Luyến Không Rời, 30/12/2026): tia điện `900008` bay rồi nổ `900009`, vẽ bằng mã (`mcgame-art/dong-tac-thu/cong-cu/ve-tia.ts`), không phải hình gốc; `pnpm pictures redrawn` đưa vào. `aimed` xoay tia về phía mục tiêu và bay chậm 1,8 lần; `beat` cho nhịp liên trong `arena.ts`: hiện tên (`Beat.named`), ra đòn, trúng, nghỉ (`Beat.rest`), rồi mới tới tên của đòn sau, khoảng 1,6 đến 1,8 giây mỗi đòn (Phan, 30/12 17:25). `Beat.rest` có trước mọi chiêu có tên, không riêng chiêu liên.
- Tên chiêu nằm trên tấm cuộn của bản gốc (`world/skillBoard.ts`, hình `ui/original/skillboard.webp`, theo `SkillCanvas.as` 227x76, chữ 28 màu ff6b6b). Tên dài thì cuộn giãn ra. Khi server gửi `chain` cuộn bật nhẹ lại.
- `bullet` là đạn: tay giơ lên, đạn bay tới, rồi hình nổ mới hiện (`bolts` trong `arena.ts`).
- Đã thấy trên game mẫu, mã hình đọc từ các tệp trang đó tự tải: Phi Vũ hệ Thủy nổ xanh lá, Băng Trùy, Viêm Bạo 436 rồi 414, Vẫn Thạch 434 rồi 431, Đại Địa Chi Nộ 434 rồi 425, Hải Vương Hống 437 rồi 430 trên từng con (không có sóng lớn), Vân Phong Biến Chuyển 432 (nổ hồng; bộ hình của mình không có tấm này nên còn giữ lốc xoáy). Các chiêu khác chọn theo màu nguyên tố và video Phan xem.

## Bảng Xủ quẻ và khung thừa trên bản build (29/12/2026)

- Khác bản gốc theo ý Phan: bảng Xủ quẻ không tô đen cả màn hình, vẫn thấy bản đồ quanh bảng. Bản gốc tô đen (`blackImg` trong `PetSoulProductPanel.as`).
- lightningcss 1.33.0 nén `border-image: none` thành `border-image:` rỗng, trình duyệt bỏ dòng đó nên khung xanh phủ lên hình. Chỉ hỏng trên bản build, bản dev vẫn đúng. `keepFrameless` trong `vite.config.ts` đổi sang `border-image-source: none` lúc build.

## Mở nhiều hộp, túi cùng lúc (29/12/2026)

- Khác bản gốc theo ý Phan: dùng một hộp, túi hoặc bản đồ kho báu mà trong túi đồ còn từ 2 cái cùng loại, cùng khóa thì hiện bảng nhập số lượng (`askCount`, hình `InputPanel` của bản gốc), số đầu là 1, có nút Tối đa. Các món bản gốc đã cho dùng nhiều (`MANY` trong `game/bag.ts`) vẫn đi đường cũ `useMultiItem`.
- Nhiều túi pet không xếp chồng, nên server cộng mọi ô cùng loại, cùng khóa. Mỗi lần tối đa 100 (`MostBagsAtOnce`), dừng sau 4 giây.
- Hai lệnh riêng của client này: `bagsToOpen(mã món)` trả số mở được, 1 là phải mở từng cái; `openBags(mã món, số)` trả số đã mở. Luật ở `internal/application/item/open_bags.go`. Client không giữ danh sách túi, nên sửa ruột túi ở trang quản trị là đủ.
- Mở từng cái như cũ: túi tự chọn quà, danh hiệu, bùa của Ảo Cảnh, món không phải túi.
- Mỗi túi được mở rồi trừ ngay trước khi mở túi kế. Hết chỗ giữa chừng thì dừng, giữ lại phần chưa mở và nói lý do.
- Bản đồ chưa giám định mở nhiều thì giám định và mở luôn trong một bước; quà hiện chung trong cửa sổ bản đồ. Mở 1 cái vẫn như trước.

**Mây khi bay** (30/12/2026, Phan chọn mẫu A)

- Mây trôi: `src/world/sky.ts`; mây pet ngồi: `src/world/seat.ts` (một phần sau pet, một phần trước chân); mây sống bằng shader: `src/world/cloud.ts`. Mây lớp trên mỏng đi quanh người chơi.
- Hình tính bằng `~/Documents/mcgame-art/may-bay/ve-may.mjs`, `node tools/pack/run.mjs redrawn` chép thành `art/sky/{veil-1,veil-2,seat-back,seat-front}.webp`. Bốn file này phải có trên nhánh `art`. Mây gốc `cloud*.svg` vẫn được đóng gói nhưng không còn dùng.

## Danh sách mục tiêu trong trận (31/12/2026)

- Theo `BattleTargetCanvas.as`: 325x58, giữa màn hình, cách đáy 100, mặt 30x30, địch bên trái, ta bên phải, pet nằm dưới chủ. Vị trí ở `src/game/targetPlaces.ts`, vẽ ở `src/ui/targetList.ts`, `fight.ts` gọi `showTargets()`.
- Hiện khi đang chờ lệnh, ẩn khi mở cửa sổ chọn chiêu, đồ, pet, khi đã ra lệnh và khi tự động. Rê vào mặt nào thì các mục tiêu trúng chiêu sáng lên như rê vào con đó.
- Thêm so với bản gốc: mặt không chọn được thì mờ, mặt đã ngã thì xám.
- Đổi `own_pet_skills.go` thì chạy lại `pnpm pictures words`.
