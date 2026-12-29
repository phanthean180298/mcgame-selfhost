# Những chỗ game hiện tại khác bản gốc

Lập sáng 29/12/2026 theo yêu cầu của Phan. Đây là bản thống kê, chưa sửa gì.

**"Bản gốc"** là mã client Flash trong `docs/client` và bản mã nguồn mở đầu tiên của máy chủ (commit `8c516bdf`). **"Hiện tại"** là nhánh `dev` ở commit `550d2b7d`, client-web cổng 5191.

**Cách kiểm:** so tên lệnh, chữ và kích thước cửa sổ bằng máy; so dữ liệu với bản đầu tiên; đọc cấu hình đang chạy và ghi chú dự án. Không vào game chơi thử. Dòng có dấu (*) chỉ dựa vào ghi chú cũ, chưa kiểm lại trong code hoặc trong game.

**Cách dùng:** mỗi dòng có một mã. Phan chỉ cần nhắn mã và việc muốn làm, ví dụ "B4, B7 về gốc; C2 giữ".

## Tóm tắt

| Nhóm | Nội dung | Số dòng |
| --- | --- | --- |
| A | Khác vì Phan đã yêu cầu hoặc duyệt | 37 |
| B | Giao diện, thao tác khác mà tôi không thấy Phan yêu cầu | 31 |
| C | Tính năng thiếu hoặc mới có một phần | 33 |
| D | Số liệu dự án tự đặt vì bản gốc không ghi | 43 |
| E | Dữ liệu đã sửa so với bản đầu tiên | 6 |
| F | Đang sửa hoặc vừa sửa sáng nay | 11 |

Nên xem trước:

1. **Bảng Nhiệm vụ (B1)** là cửa sổ chính còn lại chưa theo bố cục gốc và chưa có ai sửa. Bảng Kỹ năng cũng vậy, Phan đã báo sáng nay (F2).
2. **Cửa sổ Auto (B2)** là bản tự làm hoàn toàn.
3. **Máu quái và công thức sát thương (D1, D2)** phần lớn là số ước lượng, ảnh hưởng mọi trận đánh.
4. **Boss Thế Giới và Võ Đài (C1, C2)** có phần máy chủ và có lịch, nhưng client-web không gọi lệnh nào của hai phần này.
5. **Bang hội (C5)** thiếu xây dựng, nghiên cứu kỹ năng và kho bang.

So tên lệnh: client gốc gọi 1.046 lệnh. 622 lệnh có ở cả máy chủ và client-web, 211 lệnh máy chủ có nhưng client-web chưa gọi, 213 lệnh máy chủ chưa có. Đây là so chữ nên chỉ gần đúng. Nhiều lệnh trong số đó thuộc sự kiện đã tắt hoặc phần Phan đã bỏ, nên không phải là số tính năng thiếu.

## A. Khác vì Phan đã yêu cầu hoặc duyệt

### Giao diện và hình

| Mã | Bản gốc | Hiện tại |
| --- | --- | --- |
| A1 | Chương trình Flash | Client mới bằng PixiJS và HTML (25/12) |
| A2 | Khung cửa sổ cũ | Khung B, bố cục bên trong giữ như gốc |
| A3 | Nhiều phông chữ | Một phông Nunito |
| A4 | Icon gốc | Icon gốc làm nét |
| A5 | Màn tải, đăng nhập, chọn nhân vật, logo cũ | Bản mới, duyệt 25/12 |
| A6 | Bản đồ thế giới cũ | Kiểu "Cuộn giấy cũ"; bấm địa danh là đi ngay, chỉ hỏi khi không có phù |
| A7 | Hình quái, NPC, nền bản đồ cũ | Vẽ lại map 1 đến 33 kiểu chibi; 9 thần thú mới |
| A8 | 252 hình gốc | Đã bỏ khỏi kho mã vì có hình thay thế; client Flash cũ thiếu hình ở những chỗ đó |
| A9 | Cốt truyện cũ | Hướng "Uống nước nhớ nguồn" đã duyệt |
| A10 | Có nhạc và âm thanh | Không có âm thanh |
| A11 | Thông báo sự kiện chỗ cũ | Ở giữa phía trên |
| A12 | ESC theo cách của bản gốc | ESC đóng tất cả |
| A13 | Tùy trình duyệt chạy Flash | Trận vẫn chạy; khi Auto thì không hiện bảng lệnh |
| A14 | Chiêu pet trong trận | Bảng riêng, chỉ có chiêu chủ động |

### Cách chơi

| Mã | Bản gốc | Hiện tại |
| --- | --- | --- |
| A15 | Tự hồi bằng thuốc, túi cứu thương | Hồi đầy miễn phí sau trận, bỏ túi cứu thương |
| A16 | Không có đường thì tự tìm cách đi | Dùng Tiêu Diêu Phù: phù tuần, tháng đi ngay, còn lại hỏi trước |
| A17 | Trang bị giảm độ bền, phải sửa | Không giảm |
| A18 | Thời trang có hạn | Dùng vĩnh viễn |
| A19 | Phân giải theo bản gốc | Ra nguyên liệu thấp hơn 1 cấp, cao nhất cấp 5 |
| A20 | Tỉ lệ chế đồ không ghi rõ | Theo cấp nguyên liệu; cấp 5 là 95% tím, 5% cam |
| A21 | Mật Bảo phải mở công thức | 66 công thức mở sẵn, 60 lần mỗi ngày |
| A22 | Nấu ăn, thuốc cấp 1 cần sách | Không cần |
| A23 | Mở rộng túi có hạn; sắp xếp chờ 30 giây | 20 trang túi và rương, 40 trang pet, bỏ túi tạm, sắp xếp không chờ |
| A24 | Có điểm thưởng | Bỏ |
| A25 | Pet có trung thành và thọ mệnh | Luôn 100 và luôn đầy |
| A26 | Đồ khóa không dùng được cho pet tự do | Dùng được, pet thành pet khóa |
| A27 | Giờ boss cũ | Super 8 giờ, boss map 1 giờ mỗi kênh; 13 boss của kênh 1 có ở mọi kênh |
| A28 | Bản đồ kho báu phải tới nơi đào | Mở tại chỗ, quà đã duyệt |
| A29 | Liên kích tối đa 25%, phản kích 30% | Bỏ trần; phản kích trả cả ma pháp và liên kích được |
| A30 | Có Linh Long, Linh Lung | Bỏ |
| A31 | Sách kỹ năng ghi sai cấp hoặc sai mô tả | Sửa theo đúng kỹ năng |
| A32 | Nạp thẳng ra vàng | Donate, coin và mốc quà riêng; **đang tắt** |
| A33 | Đấu giá có; giao dịch có | Đấu giá để sau; giao dịch và chuyển vàng đang mở để thử |
| A34 | Góp nguyên liệu vào kho bang | Tạm đóng |
| A35 | Pet học kỹ năng bẩm sinh | Có trong dữ liệu thì luôn nhận đủ |
| A36 | Tự động đánh cơ bản | Có hệ thống tự động (giao diện của nó xem B2) |
| A37 | Kỹ năng thần thú cũ | Bộ thần thú và kỹ năng mới; số lấy từ web còn chờ Phan xem |

## B. Giao diện, thao tác khác mà tôi không thấy Phan yêu cầu

Tôi tìm trong ghi chú dự án và không thấy yêu cầu nào cho các dòng này. Nếu Phan đã yêu cầu ở đâu đó thì báo tôi chuyển sang A.

### Cửa sổ và bố cục

| Mã | Bản gốc | Hiện tại | File |
| --- | --- | --- | --- |
| B1 | Bảng Nhiệm vụ 500 x 396 | Rộng tới 660, bố cục tự làm: danh sách trái, chi tiết phải, nút "Đi làm" | `questPanel.ts` |
| B2 | Không có cửa sổ này. Gốc chỉ có "Cài đặt trận" và "Ủy thác offline" | Cửa sổ Auto tự làm 330 x 550: danh sách việc, mức hồi máu, chọn chiêu, nhật ký | `autoPanel.ts` |
| B3 | Nạp là trang web của nhà phát hành | Cửa sổ "Đổi vàng", "Quà mốc" tự làm (đang tắt) | `exchangePanel.ts` |
| B4 | Một bố cục cho mọi màn hình | Màn hẹp, điện thoại có bố cục dọc riêng ở nhiều cửa sổ: Bang, Giao lưu, Pet, Shop, Xếp hạng, Trang viên, Tinh cung | nhiều file |
| B5 | Thiết lập có nhạc, chất lượng ảnh, tốc độ | Bỏ ba mục này | `settingsPanel.ts` |
| B6 | Thú cưỡi có tab "Đổi Th.Cưỡi" | Thiếu tab (*) | `mountPanel.ts` |
| B7 | Tinh Cung có nút Thức tỉnh ở giữa | Thiếu nút (*) | `starMapPanel.ts` |
| B8 | Ấn Thạch có hình cơ thể | Thay bằng nhân vật đứng (*) | `sealPanel.ts` |
| B9 | Lễ hội có dải hình | Viết bằng chữ (*) | `fairPanel.ts` |
| B10 | Túi đồ không gập | Có phần túi gập bên phải ở một số bảng (*) | `trays.ts` |
| B11 | Trợ giúp có bảng phím gốc | Bảng phím viết lại, chỉ ghi phím bản mới có | `helpPanel.ts` |
| B12 | Tên sự kiện đầy đủ | Vài tên rút gọn: "C.trường", "R.luyện", "Sổ ma thú" | `eventBar.ts` |
| B13 | Danh sách NPC trên bản đồ | Thêm mục "Người và cổng ở đây" | `mapPanel.ts` |
| B14 | Nút khung chat, thanh phím nhanh theo hình gốc | Thêm chữ hoặc nhãn riêng: "Auto bật/tắt", "Khóa thanh", "Ẩn khung chat" | `quickBar.ts`, `chatBox.ts` |

### Thao tác và lời báo

| Mã | Bản gốc | Hiện tại |
| --- | --- | --- |
| B15 | Bật PK không hỏi | Hỏi lại một lần |
| B16 | Kéo thả đồ vào ô ở xưởng, luyện pet, tinh linh, phù văn | Chọn từ danh sách hoặc nhấn (*) |
| B17 | Phân giải ấn chương hỏi mật khẩu cấp 2 | Không hỏi (*) |
| B18 | Có phím O và CapsLock | Chưa có |
| B19 | Đăng nhập khi đang ở nơi khác | Thêm lựa chọn "Vào và ngắt nơi kia" |
| B20 | Đăng nhập có đăng ký và nhãn 16+ | Chưa có trên màn đăng nhập (*) |
| B21 | Màn chọn nhân vật có xóa, khôi phục, đặt mật khẩu xóa | Không có, dù máy chủ có lệnh |
| B22 | Lời báo của bản gốc | 162 file có thêm câu tự viết, chủ yếu là lời từ chối ("Chưa ... được") và dòng báo trống |
| B23 | Mỗi chiêu có hình riêng | Dữ liệu gốc để trống cột hình chiêu nên dự án tự chọn trong 35 loại |
| B24 | Lịch sự kiện hằng ngày lệch 1 ngày ở mức thưởng | Đã sửa cho đúng ngày (*) |
| B25 | Trả hoặc bỏ nhiệm vụ chỉ cập nhật NPC liên quan | Cập nhật dấu của mọi NPC trên bản đồ |
| B26 | Ô Auto trong trận ghi số lượt còn lại | Không ghi, vì bản mới không giới hạn lượt |
| B27 | Người khác đổi trang trí thì thấy ngay | Có thể không thấy ngay (*) |

### Máy chủ có thêm mà bản gốc không có

| Mã | Phần thêm |
| --- | --- |
| B28 | Trang quản trị, cảnh báo bot và tài khoản dùng chung địa chỉ |
| B29 | Bản lưu nhân vật mỗi 2 giờ, mã quà tặng |
| B30 | Giới hạn giờ chơi trẻ em 60 phút mỗi ngày, độ tuổi 16+, tối đa 1.500 người cùng lúc |
| B31 | Chặn bấm lặp quá nhanh, từ chối mua khi giá đã đổi, bắt có đủ ô trống trước khi mở túi |

## C. Tính năng thiếu hoặc mới có một phần

### Bản gốc có, người chơi dễ gặp

| Mã | Tính năng | Tình trạng |
| --- | --- | --- |
| C1 | Boss Thế Giới | Máy chủ có lệnh và lịch thứ 2, 4, 6 lúc 14:30. Client-web không gọi lệnh nào, nút sự kiện đang tắt |
| C2 | Võ Đài Đông Huyền | Như trên, lịch Chủ nhật 18:50 |
| C3 | Thăng cấp cánh | Máy chủ chưa có, thiếu số liệu gốc |
| C4 | Thức tỉnh trang bị, tinh cung | Máy chủ có lệnh, client-web chưa gọi |
| C5 | Bang hội: xây dựng, nghiên cứu kỹ năng, kho bang, mở thêm chỗ | Máy chủ có lệnh, client-web chưa gọi. Kỹ năng bang không lên được cấp 2 (*) |
| C6 | Kết bái | Mới có trang danh sách |
| C7 | Đấu giá | Chưa có, đã hẹn để sau |
| C8 | Ly hôn (thẻ 122) | Chưa có |
| C9 | Chuyển sinh và 12 kỹ năng chuyển sinh | Chưa có |
| C10 | Khế ước pet, lông vũ pet, thiết lập kỹ năng pet, xem lại trận pet | Client-web chưa có |
| C11 | Thợ nhuộm, nhuộm cánh | Chưa dùng được |
| C12 | Chiến đấu nhanh Sổ Tay Ma Thú (vé 7012) | Máy chủ báo đóng |
| C13 | Tự động hoàn thành phụ bản 16 | Thiếu bảng quà |
| C14 | Mở khóa tiền | Máy chủ có lệnh, client-web chưa gọi |
| C15 | Hướng dẫn tân thủ | Client-web chưa có |
| C16 | Liên hệ GM | Lệnh rỗng |
| C17 | Shop đổi điểm 8 và 9 | Xem được, không đổi được |
| C18 | Phúc lợi, quà đăng nhập liên tục, quà theo cấp, Lợi tức mua sắm, Sự kiện mới | Có nút nhưng chưa mở, thiếu bảng quà |
| C19 | Quà hạng Đại Tiêu Trừ và Đại Tiệc | Chưa phát |
| C20 | Hái Nấm | Chạy theo lịch nhưng không có thưởng |
| C21 | Thưởng hạng Hội chợ và trò chơi nhỏ | Máy chủ chưa phát |
| C22 | Nhiệm vụ treo thưởng | Thiếu 2 nguyên liệu trang bị trong phần thưởng của 553 nhiệm vụ |
| C23 | Một số quyền VIP | Báo "chưa hỗ trợ" |
| C24 | NPC Đạo Sư, Chuyển Dịch Bang, Phát Lương, Đoạt Bảo Kỳ Binh và NPC mã 47, 186, 211, 937, 1153, 1502, 1572, 1666, 1860 | Báo "Tính năng đang phát triển" |
| C25 | Túi quà | 516 túi có nội dung. Khoảng 114 túi người chơi có thể gặp mà chưa có nội dung, 78 túi thiếu tỉ lệ, 66 túi tự chọn chưa rõ |
| C26 | Trạng thái và chiêu gốc không ghi số (6 loại độc, Tà Hỏa của boss) | Không có tác dụng |
| C27 | Thành tựu 5064, 5065 | Chưa có (*) |

### Sự kiện và phần đang tắt

| Mã | Nhóm | Tình trạng |
| --- | --- | --- |
| C28 | Liên máy chủ: Tranh Bá, đấu đội, đấu pet liên máy chủ | Chưa có |
| C29 | Huyết Chiến Cổ Bích, Viễn Chinh Vô Ưu, Tranh Bá PK, PK 5v5, sự kiện Câu Cá | Chưa làm, đang tắt |
| C30 | Theo mùa: World Cup, Valentine, 11/11, kỷ niệm, lì xì | Máy chủ chưa có |
| C31 | Quay thưởng: Lottery, LuckDraw, Bingo, Lật bài, Đãi vàng | Chưa có hoặc đang tắt |
| C32 | Khuyến mãi nạp: mua chung, hoàn tiền ngày, đặt trước, quà nạp và tiêu vàng, máy chủ mới | Máy chủ chưa có |
| C33 | Nút sự kiện đã tắt so với bản đầu tiên | 9 Sự kiện mới, 15 Boss Thế giới, 17 Võ đài, 20 Hoàn thành Phụ bản, 30 Hồi phục, 32 Tranh bá PK, 34 Viễn chinh. Nút 48 Phụ bản được bật thêm |

## D. Số liệu dự án tự đặt vì bản gốc không ghi

Client gốc không chứa công thức của máy chủ. Các số dưới đây đang chạy thật.

### Trận đánh

| Mã | Phần | Số đang dùng |
| --- | --- | --- |
| D1 | Máu quái thường | Suy ra từ bảng máu 22 boss năm 2010 |
| D2 | Phòng ngự và sát thương | Thang 300 + 5 x cấp, +2% mỗi cấp, dao động 90 đến 110% |
| D3 | Liên kích, phản kích | Đòn mạnh 60% và 50% đòn thường |
| D4 | Khắc hệ | x1,25 và x0,75 |
| D5 | Trần | Né 50%, giảm sát thương 75%, bạo kích 100% |
| D6 | SP | +5 mỗi lượt, +5 mỗi đòn phải chịu |
| D7 | Số hiệp | Tối đa 30 |
| D8 | Bắt pet | 20 + 65 x phần máu đã mất, tối đa 95. Auto bắt pet nhiệm vụ thì luôn thành công (*) |
| D9 | Quái chọn chiêu và mục tiêu | Ngẫu nhiên; boss hồi máu khi dưới 70%, hồi MP khi dưới 30% |
| D10 | Kinh nghiệm và tiền từ quái | +5% hoặc -10% mỗi cấp chênh; tiền là cấp x 5 |
| D11 | Chỉ số mỗi điểm cộng | 8,5 HP, 4,07 MP, 2,57 thủ, 1,6 công |
| D12 | Chiêu pet không ghi phần trăm | 100% |
| D13 | Quái nhiệm vụ | Cấp bằng nửa cấp yêu cầu (*) |
| D14 | Thổ Tân Ma Hoàn | 100 x cấp; hai chỗ của bản gốc ghi khác nhau (100 và 1.000) |
| D15 | 17 quái Sổ Tay Ma Thú | Hệ số lớn 2,5; bản gốc 1,00 |

### Trang bị, pet, tinh linh

| Mã | Phần | Số đang dùng |
| --- | --- | --- |
| D16 | Lỗ, nguyên tố, linh hồn, tiền tố cánh | Lỗ khi chế 40/30/20/10 (*), còn lại chia đều |
| D17 | Mật Bảo | Đã sửa 29/12: sao 60/30/10 lấy từ bảng `tbl_plan` của bản gốc |
| D18 | Thần khí | Tẩy 50/30/18/2 |
| D19 | Tinh linh | Bạo 5% và 1%, đổi 550 vàng, 20 và 10 lần mỗi ngày |
| D20 | Tinh cung, thức tỉnh, thăng hoa | +0,05 mỗi bậc; mỗi lần trượt cộng 1%; 10 vàng mỗi món |
| D21 | Chân hồn pet | 10% và 20%, 60 đá, 5 lượt miễn phí |
| D22 | Linh thạch, thiên phú, Mệnh Hồn | Các kết quả chia đều |
| D23 | Pha lê | 50/40/30/20 |
| D24 | Kỳ Linh | 2% ra dòng đầy; nhận cấp 150, bản gốc phải trên 150 |
| D25 | Bảng khắc, Huy chương | Thu vàng thay tiền nạp, giá x10 (12.990 và 5.990) |

### Sự kiện và hoạt động

| Mã | Phần | Số đang dùng |
| --- | --- | --- |
| D26 | Mê trận, Thử luyện, Tháp ảo ma, Chín boss, Bí cảnh, Điêu khắc, Hành lang, Kiếp nạn | Cấp quái, số quái và phần lớn quà. Tầng 11 Hành lang chờ Phan |
| D27 | Tula | Máu lính 1.000, trụ 30.000, mỗi đòn 100 |
| D28 | Kỳ Thạch | Rương 3%, mìn 5%, 3 lượt |
| D29 | Tiêu trừ, Đại Tiêu Trừ | 12% dấu đặc biệt; 5 điểm mỗi viên |
| D30 | Lễ hội, Đại Tiệc, Ma Pháp Bí Trận | Exp x2, 2.000 phiếu; exp theo điểm; bạo 10% |
| D31 | Phòng PVP, đấu trường pet | Thắng 3 điểm, thua 1 điểm; điểm pet tự đặt |
| D32 | Boss Thế Giới, Bảo Vệ Vô Ưu, Chu Ma Điện, Cường Đạo, Ác Linh, Ảo Cảnh | Cấp và số quái tự đặt |
| D33 | Sự kiện theo kênh | Mở ở mọi kênh |
| D34 | Màu nhiệm vụ treo thưởng | 40/30/20/8/2 |
| D35 | Kinh nghiệm nhiệm vụ vòng | 0,095 x vòng x mức chuẩn |

### Đời sống và cửa hàng

| Mã | Phần | Số đang dùng |
| --- | --- | --- |
| D36 | Câu cá, hái thuốc | Tỉ lệ đều nhau |
| D37 | Trồng cây | 25 sức lực mỗi lần |
| D38 | Kỹ năng sống | +20 thuần thục mỗi lần (*) |
| D39 | Shop VIP | Xoay mỗi 4 giờ, giảm 2 đến 50% theo VIP, làm mới 20 vàng |
| D40 | Lễ đường | Mở 1 giờ, 200 khách |
| D41 | PK và bay | Tầm PK 1.000 điểm ảnh; bay từ cấp 50 |
| D42 | Túi "ngẫu nhiên 1 món" | Các món chia đều tỉ lệ |
| D43 | Gói quà hết hạn 8/4/2026 | Vẫn bán (*) |

## E. Dữ liệu đã sửa so với bản đầu tiên

Không có vật phẩm, trang bị hay nhiệm vụ nào bị thêm hoặc xóa.

| Mã | Bảng | Đã đổi |
| --- | --- | --- |
| E1 | Vật phẩm (6.469 dòng) | 77 tên, 78 mô tả, 38 dòng công dụng: chủ yếu chữ lỗi, chữ Trung, Nhật, Bồ. 8 món đổi cấp yêu cầu, có sách kỹ năng từ 1 lên 80 |
| E2 | Trang bị (1.873 dòng) | 3 tên |
| E3 | Nhiệm vụ (5.531 dòng) | 125 nhiệm vụ được điền món đồ phát khi nhận, trước đó để trống. Phần điền này theo quy tắc của dự án (23/12): nhiệm vụ cần đúng một món mà không nơi nào khác cho |
| E4 | Câu đố (3.628 dòng) | 15 câu bị Excel đổi ngày thành số, đã trả lại ngày; 3 đáp án viết hoa |
| E5 | Nút sự kiện (84 dòng) | 8 nút đổi bật hoặc tắt (C33); 9 nút đổi cờ hiển thị |
| E6 | Bảng thêm mới | Nội dung túi quà, quy tắc vật phẩm, lịch sự kiện, cảnh báo |

## F. Đang sửa hoặc vừa sửa sáng nay

### Đang sửa hoặc vừa báo

| Mã | Phần | Thread |
| --- | --- | --- |
| F1 | Bảng Pet: bỏ ô chi tiết bên phải, trang bị và kỹ năng về thao tác gốc | Sửa các bug Phan phát hiện |
| F2 | Bảng Kỹ năng: gốc 372 x 358, hiện rộng tới 760 và bố cục tự làm. Phan yêu cầu về gốc lúc 08:17 | như trên |
| F3 | Chỉ chuột vào pet và các ô trong bảng Luyện không hiện thông tin | như trên |
| F4 | Lỗi nghiêm trọng: vào trận khi nhân vật đang chết | như trên |
| F5 | Bấm tên nhân vật hoặc pet ngoài trận để hồi đầy (Phan yêu cầu, không có trong bản gốc) | như trên |

### Đã đưa về gốc trong ngày 29/12

| Mã | Phần |
| --- | --- |
| F6 | Màu tên pet, màu nhiệm vụ và vật phẩm, chữ số tiền trong shop |
| F7 | Cách xoay màu icon, quái và mỏ |
| F8 | Khung thông tin vật phẩm; nhấp một lần nhấc đồ, nhấp đôi để dùng |
| F9 | Thông báo nhận đồ và kênh chat |
| F10 | Dấu trên đầu NPC |
| F11 | Các ô trong trận: cột lệnh, bảng Thông tin, đếm giờ, ô Auto |

## Chưa kiểm được

- Tôi chưa mở từng cửa sổ để so hình cạnh nhau. Các cửa sổ có số đo cố định phần lớn trùng kích thước gốc, nhưng chữ, màu và khoảng cách bên trong vẫn có thể lệch.
- Nhiều cửa sổ sự kiện mới xem bằng dữ liệu giả, chưa thử với máy chủ thật.
- Không có mã máy chủ gốc của nhà phát hành, nên nhóm D không thể đối chiếu đúng hay sai. Chỉ có thể tìm thêm nguồn trên web.

Nguồn chi tiết: [missing-original-numbers.md](../memory/missing-original-numbers.md), [battle-audit.md](../memory/battle-audit.md), [bags-without-contents.md](../memory/bags-without-contents.md), [acceptance.md](../memory/acceptance.md), [client-web.md](../memory/client-web.md).
