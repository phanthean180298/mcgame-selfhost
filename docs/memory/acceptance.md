# Nghiệm thu client mới (`client-web/`)

Lập lúc 17:15 ngày 25/12/2026, cập nhật lúc 10:58 ngày 26/12/2026 ở commit 9b625671, bằng cách đọc code và tài liệu. Chưa chơi thử lại dòng nào: cột "Thử thật" chép từ `client-web.md` và các tài liệu liên quan. Bảng ghi theo code trên nhánh `dev`; client ở cổng 5191 và máy chủ chạy bản này từ 10:49 ngày 26/12.

Cách ghi:
- **Mở**: có = bấm vào thì có cửa sổ; chưa = chỉ báo "chưa có trong bản mới"; không hiện = nút bị giấu.
- **Bố cục**: đo = lấy số từ bản gốc (file `.as` hoặc `look.mjs`); ? = tài liệu không ghi đã đo.
- **Thử thật**: có = tài liệu ghi đã thử với máy chủ thật; giả = mới xem bằng dữ liệu giả; ? = tài liệu không ghi.

## Màn hình chính

Mẫu Phan gửi lúc 17:12: nút sự kiện hai hàng, mỗi hàng 8; cột nút phải; các nút tròn quanh nút Shop. Mọi nút trong hình phải mở được cửa sổ.

| Phần | Mở | Bố cục | Thử thật | Còn thiếu |
|---|---|---|---|---|
| Đăng nhập, chọn nhân vật, vào game | có | bản mới riêng | có | |
| Bản đồ, đi lại, cổng | có | | có | chưa thử điện thoại thật và cảnh đông người |
| Khung nhân vật, pet góc trái | có | đo | ? | nút VIP và tinh linh đã mở |
| Nút Kính Hỷ (`JXHD`) | có (`treatPanel.ts`) | đo | ? | máy chủ thiếu `getJXHDAward` |
| Hàng nút sự kiện | có | đo | | xem bảng sự kiện; chữ đỏ "Đang báo danh" chưa có |
| Nút quanh bản đồ: Shop, Cách chơi, Xếp hạng, PK, Thiết lập, Bản đồ, Trợ giúp | có | đo | ? | |
| Mạng, độ trễ, đổi kênh | có | đo | ? | đổi kênh mới mở bảng, chưa đổi thật |
| Khung chat | có | đo | ? | |
| 3 hàng ô phím nhanh | có | đo | ? | |
| Khung nhiệm vụ bên phải | có | đo | ? | |
| Nhấp vào người chơi khác: xem, giao dịch, mời đấu, xem trận | có | đo | ? | chat riêng đang mở ô nhắn tin |
| Thư | có (`mailPanel.ts`) | đo | ? | |

## Hàng nút dưới

| Nút | Mở | Bố cục | Thử thật | Còn thiếu |
|---|---|---|---|---|
| Hằng ngày (`DailyActPanel`) | có | đo | ? | |
| Thành tựu (`AchievementPanel`) | có | đo | ? | |
| PK (`PVPRoomListPanel`) | có | đo | ? | |
| N.vật | có | đo | có (mặc, tháo, cộng điểm) | Tủ đồ, Hồn Khí, danh hiệu đã mở, chưa ghi thử thật; lên cấp bằng mật khẩu cấp 2 chưa thử |
| Túi | có | đo | giả | khóa tiền, kéo đồ qua lại với bảng nhân vật; vật phẩm xem bảng dưới |
| Pet | có | đo | có | khóa pet chưa thử |
| Nhóm | có | cần đo lại | giả | bảng tìm nhóm (`GroupRecruitPanel`) |
| Chiêu | có | sai cỡ: 760x568, bản gốc 372x358 | có (học, nâng) | luyện, bang hội, thần khí chưa thử |
| Giao lưu | có | cần đo lại | giả | Kết bái |
| N.vụ | có | ? | có một phần | nhiệm vụ đánh quái và bỏ nhiệm vụ chưa thử |
| Bang | có | cần đo lại | giả | kho, xây dựng, kỹ năng bang của bản gốc cần đối chiếu |

## Menu phải

| Nút | Mở | Bố cục | Thử thật | Còn thiếu |
|---|---|---|---|---|
| Nạp | có cửa sổ đổi coin ra vàng | bản mới | | tính năng tắt đến khi Phan xác nhận quyền kinh doanh |
| Chế tạo | có | đo | giả | Thăng cấp cánh: thiếu số liệu gốc, máy chủ cũng chưa có |
| Luyện | có | ? | có, trừ dung hợp cao cấp, tẩy điểm | |
| Sản xuất | có | đo | ? | |
| Auto | có | bản mới riêng | có một phần | |
| Ủy thác | có | đo | ? | |
| Trang Viên | có | đo | ? | xem lại trận đã lưu |
| Đấu Pet (`PetArenaPanel`) | có | đo | ? | thiết lập kỹ năng pet: máy chủ không dùng |
| Bay / Xuống | có | | có | bay cả nhóm, người khác nhìn thấy chưa thử |

## Nút sự kiện

Người làm từng nút: bảng "Hàng nút sự kiện" trong [client-web.md](client-web.md).

| Tình trạng | Nút |
|---|---|
| Mở được, tài liệu ghi đã thử một phần | Khóa học (80), Đại tiệc (63), Lễ hội (25), Hồn pet (58), Phụ bản (48) |
| Mở được, chưa ghi thử thật | Sự kiện hằng ngày (0), Tinh cung (2), Sao (12), Kiếp nạn (13), Thẻ bài (14), Xủ quẻ (18), Shop VIP (19), C.trường (22), Bí trận (24), Ấn chương (26), Mê trận (27), N.lượng (28), Tiến hóa (29), T.phú pet (35), Ấn thạch (39), R.luyện (43), Sổ ma thú (49), Lò luyện (51), Hắc diệu (57), Bí cảnh (59), C.hồn (61), Ma tâm (64), Báo danh (65), Pha lê (66), Cầu hồn (68), Linh thạch (71), H.chương (72), Điêu khắc (75), Tiêu trừ (79), Ảo ma (81), Bảng khắc (82) |
| Thử thật 26/12 với nhóm 2 người | Hoan lạc (55): vào một mình bị từ chối đúng lời, vào nhóm, đổi hướng, giảm số lần, đổi chỗ, đánh quái, lượt 5 phút, tiêu trừ nối hai lượt (điểm 1 lên 10), quái đổi hướng, BXH; hai máy thấy cùng một sân. nhận thưởng sau 14:00 đúng một lần (Túi Quà Hạng 1 Tiêu Trừ, chưa mở túi) |
| Thử thật 26/12 với hai nhân vật | Tula (44): vào từ 15:30, 16:00 chia hai phe, quân lính ra mỗi 3 phút và đi dọc đường, thắng một lính được 1 điểm, đánh người phe kia được ghi vào Tiêu diệt, đứng xa hoặc đánh phe mình bị từ chối đúng lời, Chiến cuộc và Xếp hạng đúng số. Thưởng sau trận: bên thắng nhận Chiến Ca Khải Hoàn, bên thua nhận Mạt Binh Lịch Mã, hạng 1 thêm Vinh Quang Cường Giả, mỗi túi đúng một lần, bấm sai hay bấm lại bị từ chối. Ai rời mạng trong trận thì khi vào lại vẫn ở chiến trường, bấm Sứ Giả hoặc Vệ Binh Dịch Chuyển, chọn Về thành. Chưa thử: người chơi tự phá tháp và thành, mở túi thưởng |
| Mở được, mới xem dữ liệu giả | Đố vui (16), Kỳ thạch (41); nút sau mở theo lịch |
| Nút gọi thẳng máy chủ, chưa vào bản đồ thử | Ảo cảnh (38) |
| Chờ phần máy chủ | Sự kiện mới (9), Lợi tức mua sắm (56), Phúc lợi (-1) |

Số được bật lấy từ `data.data_tbl_activity` (`enable`), 41 dòng.

## Do NPC hoặc bảng khác mở

| Phần | Mở | Còn thiếu |
|---|---|---|
| Nói chuyện, nhận và trả nhiệm vụ | có, thử thật | nhiệm vụ vòng |
| Cửa hàng NPC, Shop lớn | có, bố cục đo; xe hàng mới xem dữ liệu giả | shop điểm đã đổi thử một món |
| Kho (`BankPanel`) | có, bố cục đo, chưa thử trong game | mở trang bằng vàng |
| Đấu giá (`AuctionPanel`) | chưa | máy chủ cũng chưa có: `auctionSearch`, `closeAuction` chỉ là hàm rỗng |
| Giao dịch (`TradePanel`) | có, bố cục đo, thử thật 26/12 (tiền, vàng, vật phẩm giữa hai nhân vật) | đang mở để thử, gồm cả vàng; khóa lại trước khi có người ngoài chơi; pet chưa thử |
| Kết hôn (`MarriageManagerPanel`, `WeddingBookPanel`) | có, bố cục đo, mới xem với dữ liệu giả | cầu hôn và đám cưới thật chưa thử |
| Trị liệu, dịch chuyển, bái sư | có, chưa thử | |
| Thú cưỡi | có, bố cục đo | |
| Hộ Vệ | có | |
| Tinh linh (`FairyManagerPanel`), mở từ góc trái trên, cấp 80 | có, bố cục đo | |
| Bản đồ khu vực, thế giới | có, bố cục Phan chọn | dịch chuyển cả nhóm chưa thử |
| Bảng kho báu | có | chưa mở thử trong game |
| Cách chơi | có | |
| Trợ giúp | có, G.diện đã mở | GM, Tân thủ: bản gốc là trang web riêng |
| Thiết lập | có | |

## Vật phẩm

Theo [item-inventory.md](item-inventory.md), mục "What a player can use, and what not yet". Tài liệu ghi các số này lấy từ dữ liệu, chưa thử trong game.

| Dùng được | Bị từ chối, món đồ vẫn còn |
|---|---|
| 516 túi có ruột trong `data.bag_contents` (gồm túi tự chọn phù văn, đá thiên phú, thú thạch: đã mở thử thật 5211, 5917, 6028), túi Kết Tinh Thần Dụ (đã mở thử 5298), 214 huy chương danh hiệu, sách tiền, rương kinh nghiệm, thuốc, bùa dịch chuyển và dò tìm, đổi tên, thẻ biến hình, 13 món ăn cho pet | Túi ngẫu nhiên và chìa khóa (thiếu tỉ lệ), gói "Tốn Phí", thẻ ly hôn 122, Ma Tâm, quả và sách tinh linh, mồi câu, điểm danh dự và công trạng |

## Trận đánh

| Phần | Trong client mới | Thử thật |
|---|---|---|
| Gặp quái, đánh thường, chiêu, tự động, thắng, thua, bỏ chạy, bắt pet, pet cùng đánh | có | có |
| Vị trí cột lệnh, đếm giờ, tên chiêu, bảng Thông tin | có, đo | ? |
| Hình chiêu | có, 35 loại | dữ liệu gốc không ghi chiêu nào dùng hình nào, đây là lựa chọn của mình |
| Hồi sinh bằng Hình Nhân, trùm trên bản đồ, đánh nhóm, đánh với người | có | chưa |
| Né, đứng dậy, đổi chỗ, bạo kích, chiêu nhiều mục tiêu | có | ? |
| Cài đặt trận (`BattleSettingPanel`) | mở được từ bảng Tự động | đã thử một trận |
| Túi cứu thương (`BloodAddPanel`) | bỏ theo ý Phan 26/12 | hồi đầy miễn phí sau mỗi trận |
| Xem trận của người khác (`startWatch`) | có | ? |

Số liệu trận còn thiếu nguồn: [battle-audit.md](battle-audit.md).

## 262 cửa sổ của bản gốc

Danh sách: `~/Library/Caches/mcgame-client-web/original/windows.json`. Tìm theo tên lớp trong code và tài liệu của client mới: 13 tên có trong code, 66 tên chỉ có trong tài liệu, 183 tên không có ở đâu. Con số này không phải số cửa sổ còn thiếu, vì client mới đặt tên khác (`FazendaPanel` là `farmPanel.ts`, `ChatPanel` là `chatBox.ts`).

Các nhóm trong 183 tên cần quyết định hoặc đối chiếu:
- Thi đấu liên máy chủ (`Cross…`, `PKGamePanel`, `DotaPanel`): 17 cửa sổ trở lên. Chưa kiểm tra phần máy chủ.
- Sự kiện theo mùa (`WorldCup…`, `VDAYPanel`, `DoubleElevenPanel`, `QxWishesPanel`, `SummerGames`, `RedEnvelopePanel`...): không nằm trong 41 sự kiện đang bật.
- Quay thưởng và mua sắm (`LotteryPanel`, `LuckDrawPanel`, `LottoPanel`, `RebateEverydayPanel`...): không nằm trong 41 sự kiện đang bật.
- Phần thường ngày dễ bị thiếu: `GroupRecruitPanel`, `GuildWarehousePanel`, `GuildSkillDevPanel`, `CallBoardPanel`, `TemporaryBagPanel`, `BattleSettingPanel`, `BloodAddPanel`. Đã có: thư, kết hôn, tìm lại nhiệm vụ, Hồn Khí.

## Còn lại, theo cái người chơi gặp trước

1. Chơi thử thật các dòng còn "?" và "giả".
2. Chưa có cửa sổ: đấu giá (Phan để sau, phần máy chủ đang dở ở nhánh `auction-house-wip`). Kết bái mới có trang danh sách.
3. Chờ phần máy chủ hoặc số liệu gốc: ba nút sự kiện 9, 56, -1 và Thăng cấp cánh. Danh sách số liệu thiếu: [missing-original-numbers.md](missing-original-numbers.md).

## Ai làm phần còn thiếu (chia lại lúc 17:17 ngày 25/12)

| Luồng | Phần |
|---|---|
| client | Kính Hỷ, VIP, xem người chơi khác, Tủ đồ, Hồn Khí, danh hiệu, Ma Hồn |
| vật phẩm | thư, giao dịch |
| chế tạo | đấu giá, cả phần máy chủ |
| trận đánh | xem trận, mời đấu |
| kho báu | sự kiện 24, 38, 41, 44, 56; kết hôn, kết bái |
| làm nét | C.hồn, Hắc diệu, H.chương, Lò luyện |
| các bảng | Hằng ngày, Thành tựu, PK, Đấu Pet, Bay/Xuống, tìm nhóm, Thiết lập, các tab của Cách chơi và Trợ giúp |

Nút sự kiện khác: theo bảng trong [client-web.md](client-web.md); chỗ nào khác nhau thì theo bảng này. Từ 21:02 ngày 25/12 Phan gom các phần sửa game về một luồng "Hoàn thiện game và sửa lỗi", nên bảng trên chỉ còn để tra lại. Luồng hộp thoại NPC đã đóng.
