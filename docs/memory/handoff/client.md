# Bàn giao: client mới (client-web)

Viết lúc 21:10 ngày 25/12/2026. Việc này chuyển sang thread "Hoàn thiện game và đẩy lên git". Tình trạng từng cửa sổ: `docs/memory/client-web.md`.

## Đã xong

- Màn hình chính theo số đo của bản gốc (a75f3d8f), đã lên 5191. So với bản gốc ở 1280x760; các nút và nút gập đã bấm thử trong bản sao cùng code. Chưa thử trong trận, và chưa thử khung nhiệm vụ với nhiệm vụ thật.
- Bảng Tiến Hóa của pet và nút sự kiện của nó (000ad691, d32907bf).

## Phan báo tối 25/12, chưa sửa dòng nào, mới xem code

Lời của Phan (qua người điều phối):

1. "Các phím tắt nhiều nút đang chưa hoạt động tốt, nhất là ESC, M"
2. "ấn vào 1 box sau đó ấn box tiếp theo đang bị hiện thành 2 cái sang ngang, logic này chỉnh hiển thị đè như đúng bản gốc, ấn ESC 1 lần thì tắt hết"
3. "ấn vào điểm trên bản đồ thế giới là dịch chuyển luôn. k cần chọn phù hay đi bộ, nếu k có phù thì mới hỏi"
4. "thông báo của sự kiện có thể để thế này cho dễ" (ảnh file_016EmRefvVMZEa3HNcwmdGYT)
5. "font chữ ở chat quá dày" (ảnh file_01PQx3GwrTbRwKstx2M7AZUL)
6. "Biểu cảm chưa dùng được (xem source gốc)"
7. "icon chuyển kênh lỗi" (ảnh file_012nET5n2yugJr6NRW3F37RU)

Những gì tìm được:

1. Client chưa có phím tắt mở cửa sổ nào. ESC chỉ được nghe trên chính cửa sổ (`frame.ts` `panel`, `original.ts` `originalWindow`), nên không có tác dụng khi con trỏ nhập không nằm trong cửa sổ. Phím của bản gốc theo `Language.as` (`MINIMAPCANVAS_S`, `SYSTEMBARCANVAS_S`, `MINIMAPCANVAS_U`): A chọn đối thủ, B túi, C nhân vật, E bang, F bay/xuống, H hỗ trợ, K kết giao, M bản đồ thế giới, ~ bản đồ hiện tại, N shop, P thiết lập, Q nhiệm vụ, R thành tựu, S kỹ năng, T nhóm, W pet, Z sự kiện, Caps Lock bản đồ nhỏ. Không tìm thấy chỗ bản gốc xử lý các phím này trong file .as.
2. `placesFor` và `arrange` trong `src/ui/original.ts` xếp các cửa sổ cạnh nhau; `tests/original.test.ts` đang kiểm đúng cách xếp đó, nên phải sửa cùng. Ở bản gốc, vài cửa sổ được gắn với nhau bằng `startFollow` (Shop, Giao dịch, Thư, Bang, các bảng con của Nhân vật). `mapPanel.ts`, `skillPanel.ts`, `questPanel.ts` tự gắn vào `ui`, không qua `showWindow`.
3. `src/ui/worldMap.ts`: bấm một điểm chỉ hiện thẻ có các nút; `jump` chỉ đi thẳng khi `fareFor` (`src/game/world.ts`) trả về `free`, tức là có phù còn hạn. Có phù dùng một lần thì vẫn hỏi.
4. Ảnh: tin mới nhất trong khung tối viền đỏ ở giữa phía trên, dưới đó là các dòng chữ trắng. Hiện `showPlace` trong `src/ui/hud.ts` chỉ có một dòng ở phía dưới, dòng sau thay dòng trước. Máy chủ báo sự kiện bằng `onSystemSay` cho mọi người (`world_boss_stage.go`, `outbreak.go`), cùng lệnh với tin riêng như "Túi đồ còn … ô trống".
5. `src/ui/chatBox.css`: chữ 700, tên 800, thêm viền `--outline`. Font Nunito có đủ độ dày từ 200 đến 1000.
6. Bản gốc: `EmotionCanvas.as`, bấm mặt nào thì gửi ngay mã đó (`/smile `, có dấu cách) bằng `say(mã, 0)`; `CreatureView.emotion` hiện hình trên đầu nhân vật 3 giây ở (-20,-120). Mã hình `GamePredef.EMOTION_CODE`, 2110200000001 đến 2110200000023, thư mục `emotion/`. Client mới chỉ chèn mã vào ô chat và đổi thành emoji (`FACES` trong `src/game/chat.ts`). Chưa tìm thấy file hình, và chưa thấy chỗ nào trong bản gốc gọi `emotion()`.
7. Icon là hình vẽ bằng CSS trong `src/ui/netBox.css` (`.round.channel::before`), không phải hình gốc. Tên kiểu ở bản gốc: `BtnChangeLine` (đồng hồ: `BtnServerClock`) trong `MiniMapCanvas.as`.

## Dở dang: Ma Hồn

Code đã commit cùng file này, chưa nối vào nút nào: `src/game/petSoul.ts`, `tests/petSoul.test.ts` (đạt), `learnSouls` trong `session.ts`, `soulData` trong `data.ts`, `packSouls` trong `tools/pack/petData.ts`. Còn thiếu bảng, và 38 hình ngọc nằm trong `equip/EQUIP_WING_*.swf` phải vẽ ra từ swf. Nút "M.Hồn" ở `petPanel.ts` vẫn báo chưa có. Số đo của bảng 770x410 (bản gốc `PetSoulPanel.as`):

- Danh sách pet (10,33) 128x296, nút trang (13,337). Phần ngọc bắt đầu ở left 140, vòng tròn ở (45,56).
- Tám ô, cộng thêm (10,20): (112,2) (204,40) (236,123) (204,204) (112,242) (32,204) (0,123) (32,40). Trang 1 và 2 ở (215,282) và (257,282). Hình pet (160,217).
- Túi 4x4 bước 70, right 5, y 23, 290x286. Chữ soulInfo (30,9), soulExp (200,8), soulChip (192,23).

## Còn lại

- Bảng kỹ năng: đang 760x568, `SkillManager.as` là 372x358.
- Nhân vật, pet, luyện pet, Hộ Vệ: khung đúng cỡ, chưa so chi tiết bên trong. Bảng Hộ Vệ hiện số lẻ dài như "+58836.0938". Tiến Hóa thiếu tab và lưới pet. Thú cưỡi chưa so được với PeakLien120: cần Sơ Cấp.
- Chưa có: Kính Hỷ, VIP, xem người chơi khác, Tủ đồ, Hồn Khí, Danh hiệu, cửa sổ đổi kênh, chữ đỏ dưới nút sự kiện (`ACTIVITY_STATE`), nút Bay.
- Kính Hỷ: `JXHD.as` gọi `getJXHDList` (máy chủ có) và `getJXHDAward` (chưa có). Chưa đọc nội dung trả lời mà bản gốc cần.
- Bản sửa Auto số 7 chưa đưa vào. Người điều phối chỉ chỗ là `/mnt/project-files/auto/`. Nó được làm từ khoảng 77ccaf99, nên chạy `git apply --check` trước.
- Chưa đo độ mượt trên 5191 khi máy rảnh.

## Bẫy

- Trong trận: giữ `serveFight(choice, …)` và `leaveFight()` của `skillPanel.ts`, `petPanel.ts`, `choice` trong `petSkills.ts`, class "in-fight" (`src/ui/forFight.ts`). `main.ts` tạo PetPanel và SkillPanel trước Fight.
- Bản client gốc và hình gốc không commit. Không viết vào `client/`, không dùng code trong đó.
- Tài khoản thử peak1 đến peak6 có thú cưỡi `lv` 19 mà thiếu `exp`: đừng cho thú ăn trên các tài khoản này.
- Đồ thử đã thêm cho Test160 (nhân vật 105, admin2), chưa trả lại: pet 1941, 1942, 1943, 1934, 1939, 1919, 1741; thuốc ở ô túi 21 đến 28; gold_bind +40.
- Đo bảng gốc: `cd client-web && node tools/original/look.mjs <TênPanel>`, mỗi lần một bảng; hàng cần dữ liệu người chơi thì đọc thêm file .as.

## File chưa commit trong client-web

`src/ui/eventWindows.ts`, `src/ui/portraits.ts` và phần đổi chỗ dòng `roads` trong `src/ui/data.ts`: chỉ là thứ tự dòng hoặc dòng trống, không có tính năng. Không rõ của thread nào.

## Dựng lại 5191

Commit trước, rồi chạy `make client-build` ở thư mục gốc. Lệnh này chỉ dựng commit cuối, bỏ qua file chưa commit. Tải lại trang để thấy bản mới. Nếu 5191 không chạy thì dùng `make client`.
