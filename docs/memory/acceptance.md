# Nghiệm thu client mới (`client-web/`)

Lập lúc 17:15 ngày 25/12/2026, cập nhật lúc 21:00 ở commit 0ea87ea9, bằng cách đọc code và tài liệu. Chưa chơi thử lại dòng nào: cột "Thử thật" chép từ `client-web.md` và các tài liệu liên quan. Các luồng khác vẫn đang sửa, nên đối chiếu lại trước khi tin một dòng.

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
| Khung nhân vật, pet góc trái | có | đo | ? | nút VIP chưa mở; nút tinh linh đã mở |
| Nút Kính Hỷ (`JXHD`) | chưa | nút đã đặt đúng chỗ | | chưa có bảng; máy chủ có `getJXHDList`, thiếu `getJXHDAward` |
| Hàng nút sự kiện | có | đo | | xem bảng sự kiện; chữ đỏ "Đang báo danh" chưa có |
| Nút quanh bản đồ: Shop, Cách chơi, Xếp hạng, PK, Thiết lập, Bản đồ, Trợ giúp | có | đo | ? | |
| Mạng, độ trễ | có | đo | ? | đổi kênh |
| Khung chat | có | đo | ? | |
| 3 hàng ô phím nhanh | có | đo | ? | |
| Khung nhiệm vụ bên phải | có | đo | ? | |
| Nhấp vào người chơi khác: xem, giao dịch, mời đấu | chưa | | | chưa có cả nút |
| Thư | chưa | | | chưa có cả nút; máy chủ có `showMailP`, `takeMail`, `delMail` |

## Hàng nút dưới

| Nút | Mở | Bố cục | Thử thật | Còn thiếu |
|---|---|---|---|---|
| Hằng ngày (`DailyActPanel`) | chưa | | | |
| Thành tựu (`AchievementPanel`) | chưa | | | phần máy chủ đã có (b9b2e8b9), còn thiếu cửa sổ |
| PK (`PVPRoomListPanel`) | chưa | | | |
| N.vật | có | đo | có (mặc, tháo, cộng điểm) | Tủ đồ, Hồn Khí, danh hiệu, đổi tên; lên cấp bằng mật khẩu cấp 2 chưa thử |
| Túi | có | đo | giả | khóa tiền, kéo đồ qua lại với bảng nhân vật; vật phẩm xem bảng dưới |
| Pet | có | đo | có | Ma Hồn; khóa pet chưa thử |
| Nhóm | có | cần đo lại | giả | bảng tìm nhóm (`GroupRecruitPanel`) |
| Chiêu | có | sai cỡ: 760x568, bản gốc 372x358 | có (học, nâng) | luyện, bang hội, thần khí chưa thử |
| Giao lưu | có | cần đo lại | giả | Kết bái |
| N.vụ | có | ? | có một phần | nhiệm vụ đánh quái và bỏ nhiệm vụ chưa thử |
| Bang | có | cần đo lại | giả | kho, xây dựng, kỹ năng bang của bản gốc cần đối chiếu |

## Menu phải

| Nút | Mở | Bố cục | Thử thật | Còn thiếu |
|---|---|---|---|---|
| Nạp | chưa | | | cố ý tắt đến khi Phan xác nhận quyền kinh doanh |
| Chế tạo | có | đo | giả | thăng cấp cánh (máy chủ cũng chưa có) |
| Luyện | có | ? | có, trừ dung hợp cao cấp, tẩy điểm | |
| Sản xuất | có | đo | ? | |
| Auto | có | bản mới riêng | có một phần | |
| Ủy thác | có | đo | ? | |
| Trang Viên | có | đo | ? | đặt pet canh giữ, xem lại trận đã lưu |
| Đấu Pet (`PetArenaPanel`) | chưa | | | |
| Bay / Xuống | chưa | | | |

## Nút sự kiện

Người làm từng nút: bảng "Hàng nút sự kiện" trong [client-web.md](client-web.md).

| Tình trạng | Nút |
|---|---|
| Mở được, thử thật chưa ghi | Báo danh (65), Tinh cung (2), N.lượng (28), Sổ ma thú (49, thiếu chiến đấu nhanh), Shop VIP (19), Tiến hóa (29, chỉ một trang), Sao (12), Ấn chương (26), T.phú pet (35), Bảng khắc (82) |
| Mở được, mới xem dữ liệu giả | Đố vui (16) |
| Đang làm | Mê trận (27); Hồn pet (58) đã đo, chưa viết |
| Chưa làm, có trong mẫu của Phan | Xủ quẻ (18), Thẻ bài (14), Kiếp nạn (13), Sự kiện hằng ngày (0), Ấn thạch (39), Lễ hội (25), C.trường (22) |
| Chưa làm, còn lại | Tiêu trừ (79), Khóa học (80), Ảo ma (81), Bí cảnh (59), Đại tiệc (63), Lò luyện (51), H.chương (72), Ma tâm (64), Pha lê (66), Cầu hồn (68), C.hồn (61), Hắc diệu (57), Linh thạch (71), Điêu khắc (75), R.luyện (43), Phụ bản (48) |
| Máy chủ đang bật nhưng client giấu nút vì chưa có icon, chưa ai nhận | 24 (`BtnZhenFaXiuLian`), 38 (`Huanjingxunbao`), 41 (`Zumaguangchang`), 44 (`Xiuluozhanchang`), 55 (`tripleTownBtn`) |
| Chờ phần máy chủ | Sự kiện mới (9), Lợi tức mua sắm (56), Phúc lợi (-1) |

Số được bật lấy từ `data.data_tbl_activity` (`enable`), 41 dòng.

## Do NPC hoặc bảng khác mở

| Phần | Mở | Còn thiếu |
|---|---|---|
| Nói chuyện, nhận và trả nhiệm vụ | có, thử thật | nhiệm vụ vòng |
| Cửa hàng NPC, Shop lớn | có, bố cục đo; xe hàng mới xem dữ liệu giả | Nạp Vcoin, shop điểm |
| Kho (`BankPanel`) | có, bố cục đo, chưa thử trong game | mở trang bằng vàng |
| Đấu giá (`AuctionPanel`) | chưa | máy chủ cũng chưa có: `auctionSearch`, `closeAuction` chỉ là hàm rỗng |
| Giao dịch (`TradePanel`) | chưa | máy chủ có sẵn, nhưng phải sửa trước: có thể tách bớt chồng đã khóa nên đối phương nhận ít hơn (xem item-inventory.md) |
| Kết hôn (`MarriageManagerPanel`, `WeddingBookPanel`) | có, bố cục đo, mới xem với dữ liệu giả | cầu hôn và đám cưới thật chưa thử |
| Trị liệu, dịch chuyển, bái sư | có, chưa thử | |
| Thú cưỡi | có, bố cục đo | |
| Hộ Vệ | có | |
| Tinh linh (`FairyManagerPanel`), mở từ góc trái trên, cấp 80 | có, bố cục đo | |
| Bản đồ khu vực, thế giới | có, bố cục Phan chọn | dịch chuyển cả nhóm chưa thử |
| Bảng kho báu | có | chưa mở thử trong game |
| Cách chơi | có | Pet, Lợi ích, Thông báo, Độ năng nổ |
| Trợ giúp | có | GM, G.diện, Tân thủ |
| Thiết lập | có | 6 ô còn mờ |

## Vật phẩm

Theo [item-inventory.md](item-inventory.md), mục "What a player can use, and what not yet". Tài liệu ghi các số này lấy từ dữ liệu, chưa thử trong game.

| Dùng được | Bị từ chối, món đồ vẫn còn |
|---|---|
| Túi ghi rõ đồ bên trong (khoảng 270), túi pet có phẩm chất (khoảng 35), 214 huy chương danh hiệu, sách tiền, rương kinh nghiệm, thuốc, bùa dịch chuyển và dò tìm, đổi tên, thẻ biến hình, 13 món ăn cho pet | Túi ngẫu nhiên và chìa khóa (thiếu tỉ lệ), gói "Tốn Phí", thẻ ly hôn 122, Ma Tâm, quả và sách tinh linh, mồi câu, điểm danh dự và công trạng |

## Trận đánh

| Phần | Trong client mới | Thử thật |
|---|---|---|
| Gặp quái, đánh thường, chiêu, tự động, thắng, thua, bỏ chạy, bắt pet, pet cùng đánh | có | có |
| Vị trí cột lệnh, đếm giờ, tên chiêu, bảng Thông tin | có, đo | ? |
| Hình chiêu | có, 35 loại | dữ liệu gốc không ghi chiêu nào dùng hình nào, đây là lựa chọn của mình |
| Hồi sinh bằng Hình Nhân, trùm trên bản đồ, đánh nhóm, đánh với người | có | chưa |
| Né, đứng dậy, đổi chỗ, bạo kích, chiêu nhiều mục tiêu | có | ? |
| Cài đặt trận (`BattleSettingPanel`), túi cứu thương (`BloodAddPanel`) | không thấy trong code | |
| Xem trận của người khác (`startWatch`) | không thấy trong code | |

Số liệu trận còn thiếu nguồn: [battle-audit.md](battle-audit.md).

## 262 cửa sổ của bản gốc

Danh sách: `~/Library/Caches/mcgame-client-web/original/windows.json`. Tìm theo tên lớp trong code và tài liệu của client mới: 13 tên có trong code, 66 tên chỉ có trong tài liệu, 183 tên không có ở đâu. Con số này không phải số cửa sổ còn thiếu, vì client mới đặt tên khác (`FazendaPanel` là `farmPanel.ts`, `ChatPanel` là `chatBox.ts`).

Các nhóm trong 183 tên cần quyết định hoặc đối chiếu:
- Thi đấu liên máy chủ (`Cross…`, `PKGamePanel`, `DotaPanel`): 17 cửa sổ trở lên. Chưa kiểm tra phần máy chủ.
- Sự kiện theo mùa (`WorldCup…`, `VDAYPanel`, `DoubleElevenPanel`, `QxWishesPanel`, `SummerGames`, `RedEnvelopePanel`...): không nằm trong 41 sự kiện đang bật.
- Quay thưởng và mua sắm (`LotteryPanel`, `LuckDrawPanel`, `LottoPanel`, `RebateEverydayPanel`...): không nằm trong 41 sự kiện đang bật.
- Phần thường ngày dễ bị thiếu: `MailManagerPanel`, `MarriageManagerPanel`, `GroupRecruitPanel`, `GuildWarehousePanel`, `GuildSkillDevPanel`, `CallBoardPanel`, `TemporaryBagPanel`, `FindBackPanel`, `BattleSettingPanel`, `BloodAddPanel`, `DecoratePanel`.

## Thứ tự nên làm, theo cái người chơi gặp trước

1. Các nút trong mẫu của Phan còn chưa mở: Xủ quẻ, Thẻ bài, Kiếp nạn, Sự kiện hằng ngày, Ấn thạch, Mê trận, Lễ hội, C.trường, Kính Hỷ, Đấu Pet, Bay/Xuống.
2. Hàng nút dưới: Hằng ngày, Thành tựu, PK. Góc trái: VIP.
3. Thư, giao dịch, xem người chơi khác. Đấu giá cần làm máy chủ trước.
4. Trang trong bảng đã có: Tủ đồ, Hồn Khí, danh hiệu, Ma Hồn, Hôn nhân, Kết bái, 6 ô Thiết lập.
5. Các nút sự kiện còn lại, và 5 sự kiện đang bật mà bị giấu.
6. Chơi thử thật: Chế tạo, Nhóm, Bang, Giao lưu, Trang Viên, đánh nhóm, đánh với người, hồi sinh, trùm trên bản đồ.

## Ai làm phần còn thiếu (chia lại lúc 17:17 ngày 25/12)

| Luồng | Phần |
|---|---|
| client | Kính Hỷ, VIP, xem người chơi khác, Tủ đồ, Hồn Khí, danh hiệu, Ma Hồn |
| vật phẩm | thư, giao dịch |
| chế tạo | đấu giá, cả phần máy chủ |
| trận đánh | túi cứu thương, cài đặt trận, xem trận, mời đấu |
| kho báu | sự kiện 24, 38, 41, 44, 55, 56; kết hôn, kết bái |
| làm nét | C.hồn, Hắc diệu, H.chương, Lò luyện |
| các bảng | Hằng ngày, Thành tựu, PK, Đấu Pet, Bay/Xuống, tìm nhóm, Thiết lập, các tab của Cách chơi và Trợ giúp |

Nút sự kiện khác: theo bảng trong [client-web.md](client-web.md); chỗ nào khác nhau thì theo bảng này. Hiện mọi phần đều có người làm. Luồng hộp thoại NPC đã đóng.
