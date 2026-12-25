# Thần thú: các chỉ số bản gốc để trống

**Cập nhật 25/12:** 9 kĩ năng dưới đây đã có số từ các trang web cũ và đã vào code: Duy Trì Tín Ngưỡng (bản thường), Tự Nhiên Thuẫn đơn và quần thể, Năng Lượng Oanh Tạc, Ác Ma Chi Kích, Lời Ngọt Ngào, Hào Quang Ái Thần, Huyết Mê cấp 3, Tiếng Sét Phẫn Nộ. Cột "đang chạy" của chúng là trạng thái trước đó. Số và nguồn: `divine-pet-proposed-stats.md`, mục 0.

Rà ngày 25/12/2026 trên bảng `data.*` (136 dòng thần thú, khoảng 1.320 dòng kĩ năng có ghi loài pet, 572 món trang bị pet, 250 bộ), đối chiếu với client gốc và code máy chủ. Chỉ đọc dữ liệu, không thử trong game. Số đề xuất chờ Phan duyệt: `divine-pet-proposed-stats.md`.

- **Trống** nghĩa là bảng, mô tả kĩ năng và client đều không có số. Kết luận này chỉ dựa trên các nguồn đang có trong repo.
- 136 dòng gồm 83 dòng là pet (cả bản tiến hóa) và 53 dòng là quái hoặc hộ vệ thần điện (1327-1362, 1482, 2078-2113).

## 1. Trống, cần số của Phan

### Kĩ năng thần thú có sẵn

| Kĩ năng | Thần thú | Bản gốc thiếu | Máy chủ hiện làm |
|---|---|---|---|
| Duy Trì Tín Ngưỡng (4018, 4025, 4026, 5113-5118) | Hoàng Tử Thiên Sứ | mức tăng tốc độ, liên kích, bạo kích, miễn giảm | không có tác dụng |
| Tự Nhiên Thuẫn đơn và quần thể (3562, 3573-3577, 5119-5124) | Dứa Mật | lượng HP hồi mỗi lượt; vài cấp quần thể thiếu cả mức tăng phòng ngự | đơn thể và 3575-3577 có phòng ngự, không hồi máu; 5119-5124 không có tác dụng |
| Năng Lượng Oanh Tạc (4017, 4023, 4024, 5101-5106) | Công Chúa Ác Ma | sức đánh ("cực lớn") ở 9 dòng | đánh 100% công |
| Ác Ma Chi Kích, Tình Yêu Ngụy Kế, Lời Ngọt Ngào (3307-3323) | Ác Ma Quấy Phá, Thiên Sứ Mít Ướt | sức đánh | đánh 100% công |
| Mũi Tên Cupid (3309, 3315, 3316) | Thiên Sứ Mít Ướt | sức đánh | đánh 100% công, trạng thái vẫn chạy |
| Hào Quang Ái Thần (3310, 3317, 3318) | Thiên Sứ Mít Ướt | lượng hồi máu | hồi 100% lực trị liệu |
| Huyết Mê (4042-4044) | Kim Hổ | tỉ lệ và lượng hồi | đóng |
| Sinh Mệnh Luân Hồi (6932-6934) | Burin | lúc nào kích hoạt (hai mô tả khác nhau) | đóng |
| Truyền Nhân Naga (5947-5949) | Kỳ Kỳ | thời gian của ba trạng thái | đóng |
| Nhật Tiến Đấu Kim (6959-6961) | Jery | lượng | đóng |
| Thần Hộ Thân (6845-6847) | Moltres | tỉ lệ | đóng |
| Đầu Đào Báo Lý (6839-6841, 6851-6856), phần tăng trạng thái có lợi | Moltres | tỉ lệ và trạng thái nào | chỉ hồi máu |
| Tàn Tâm (6891-6899) | Võ Sĩ Shiba | sức đánh và mức tăng mỗi tầng Khắc Ấn | đánh 100% công, không tính tầng |
| Chiến Đấu Máu Lửa (702049), phần phản đòn | Bạch Hổ Cuồng Nộ | lượng phản đòn | chỉ chạy phần tăng công |
| Trảm Linh (6903-6911) | Võ Sĩ Shiba | sát thương cố định theo cấp | không gây sát thương |
| Tiếng Sét Phẫn Nộ (5417), Điện Từ Cực Mạnh (5461) | Nấm Điện | sức đánh, tỉ lệ trạng thái | đánh 100% công |
| Nạp Năng Lượng Điện (5464) | Nấm Điện | lượng hồi máu | hồi 100% lực trị liệu |

### Kĩ năng không nằm trong danh sách khởi đầu của thần thú nào

- Không có độ lớn: Suy Yếu Linh Hồn (4019, 4029, 4030), Duy Trì Tốc Độ (4020, 4031, 4032), Khóa Mục Tiêu (5090-5094), Cuồng Nộ (6868), Atula Mode (6818), Cuồng Chiến Mode (6819), Cuồng Chiến (6830), Chúc Phúc Minh Phủ (6836), Thán Tư Tường (6837, 6838). Hiện không có tác dụng.
- Độc không ghi lượng ("theo cấp quái"): Gai Hút Máu (5796-5799), Phong Chi Phệ (6425).
- Không ghi sức đánh: Tấn Công Cấp Tốc, một số cấp (đánh 100% công).
- Không ghi lượng hồi: Cung Chúc Tân Hỷ (3245), Tự Hồi Phục (3817-3819, chỉ có mức sàn 7%), Kết Giới Tà Năng (3422, phần hồi).
- Cuồng Bạo Huyết (4052-4054): mức tăng công theo số trạng thái xấu và mức trần.
- Bách Biến Trùng Kích (6712-6720), Trùng Kích Truy Kích (6724-6750): có sức đánh và tỉ lệ chung (ô `buff_rate`), không ghi trạng thái nào ra nhiều hay ít.
- Nuốt Chửng (4021, 4033, 4034): lượng HP và MP hồi cho mỗi trạng thái nuốt được.
- Linh Điểm Liệt Kích: chỉ cấp 2380 thiếu sức đánh trong mô tả (đánh 100% công).
- Phá Toái (1098-1715), phần "debuff càng nhiều, sát thương càng cao" và phần hồi máu.
- Không có mô tả: Thiên Hựu (4746), Ấn Ký Diệt Phách (6523), Yêu Lôi Long Quyển (6531, 6534).

### Tỉ lệ và số lượt của trạng thái (mọi pet)

- Đã rà các kĩ năng chủ động của pet có dòng trạng thái: không dòng nào thiếu tỉ lệ. Chữ "xác suất nhất định" đều có số ở ô `buff_rate`.
- Pháo Kích (Dê Con II) không ghi số lượt, máy chủ dùng 1 lượt đúng như chữ "trong lượt đó".

### Kĩ năng của quái, không phải của pet

- Khoảng 150 kĩ năng quái không ghi sức đánh (nhiều dòng dùng chung câu "Hãy dùng cơn giận dữ của ta..."), máy chủ đánh 100% công. 14 kĩ năng hồi của quái chỉ ghi "hồi toàn bộ" hoặc không ghi lượng.

### Bảng của thần thú

- **Mệnh Hồn trắng và lục** của chính xác, né tránh, bạo kích, miễn giảm sát thương vật lý (thuộc tính 8, 9, 13, 31): 80 dòng (8 viên, 10 cấp), chữ "Tăng chính xác" cũng thiếu số. Viên lam, tím, cam ở cấp 1 là 1 / 2 / 4. Máy chủ hiện cộng 0.
- **Kĩ năng khởi đầu**: 87 dòng không có danh sách. Trong đó 43 là quái hoặc hộ vệ thần điện, 33 là bản tiến hóa. 11 pet gốc thật sự thiếu: Hổ Bì Dương, 4 Tân Niên Tiểu Ngưu, Tân Niên Kim Ngưu, Du Bảo, Chim Ưng, Nấm Điện bản trưởng thành, Hỏa Ngưu Vương, Ác Long Sơ Sinh. Nhận các pet này thì ô kĩ năng trống.

### Tỉ lệ không có trong bảng và client

- Rút kĩ năng đá năng lượng, dòng thiên phú khi tẩy hoặc ghép, Mệnh Hồn khi xủ quẻ: chia đều. Thắp sáng pha lê 50 / 40 / 30 / 20%.
- Dung hợp thành công: hệ số phẩm chất mới rơi đều trong khoảng của màu kế tiếp.
- Bắt pet: 20% cộng tối đa 65% theo máu đã mất, chỉnh theo chênh lệch cấp, chặn trong 5-95%.
- Thức tỉnh: mỗi lần thất bại cộng 1%, thiếu nguyên liệu tính 10 vàng một món.

## 2. Trước ghi là thiếu, nay đã tìm ra nguồn

- **Kích Thích Tiềm Năng** (3744-3755, đủ 4 loại x 3 cấp): "hệ số phẩm chất" gồm phẩm chất cơ bản cộng phẩm chất cường hóa, tức `growRate + growRateAdd` (`Language.as:1702`, `PetManagerPanel.as:4215`). Đã có code (`internal/domain/pet/growth_passives.go`), chưa thử trong game. Cấp 2 và 3 của loại Ngưng Tụ ghi HP 220 và 290 không kèm "x hệ số phẩm chất"; máy chủ vẫn nhân như cấp 1, vì nếu không cấp cao lại cho ít HP hơn. Đây là suy luận.
- **Cân Bằng Chi Thược** (3763, 3771, 3772): mỗi điểm tinh thần tăng 0,05 / 0,1 / 0,15% công ma pháp. "Tinh thần" nhiều khả năng là chỉ số Thần của client; đây là suy luận từ tên. Đã có code cùng file, chưa thử trong game.

- **Di Hình Hoán Vị** (6751-6753): số ở kĩ năng đi kèm 6754-6756, giải trạng thái 20 / 30 / 40%, kháng +80 / 120 / 150 trong 1 lượt. Đã có code (25/12): "giải trừ tất cả Buff" được hiểu là các trạng thái có hại.
- **Sức Mạnh Phán Quyết** (7047-7049): 110 / 130 / 150% gây Trào Phúng, 2 lượt. Đã có code (25/12), tính trên mục tiêu bị Lôi Đình Thần Phạt đánh trúng và còn sống.

## 3. Có số trong chữ, bộ đọc kĩ năng chưa dùng

Không phải chỗ trống, là việc code còn lại: Thánh Linh Duy Trì (5508-5510, giải 1 trạng thái mỗi lượt), Vô Tận Thiên Khung (4870-4872, SP thần khí giảm 85%), Sinh Tử Đồng Lộ (4881-4883, chia 50% sát thương), Tiếng Kêu Phẫn Nộ (6920-6928, phần mất máu 16% mỗi lượt), "vô hiệu với BOSS" của Khóa Linh Hồn và Xích Thú.

## 4. Trống hoặc bằng 0 nhưng không phải thiếu số

- Thiên phú: 84 dòng giá trị 0 là 36 dòng cấp 0 và 48 dòng "Thiên Phú Thạch" chưa có thuộc tính.
- Hộ vệ: 4 dòng cấp 1 bằng 0, client cũng tính như vậy.
- Trang bị: cả 572 món có dòng chính, cả 250 bộ có đủ hai chỉ số. 89 bộ không có chữ kĩ năng: 18 bộ thường (ô 1-6) và 71 bộ độc quyền (ô 7-8); máy chủ chỉ cộng chỉ số.
- Phản Xạ (Nhím Xanh, 5142-5144): chữ không ghi số nhưng bảng trạng thái có 30 / 40 / 50%.
- Khế ước, Thăng Hoa, kĩ năng Thức Tỉnh, đá pet: đủ số.
- Pet gốc có tư chất, máu, trưởng thành và công thủ đầy đủ. Một số pet có tốc độ, chính xác, né, bạo, liên kích, phản kích bằng 0 (ví dụ Dứa Mật, Dê Con, Hổ Bì Dương); bản tiến hóa thường cũng bằng 0 nên nhiều khả năng là cố ý. `resi_defy` trống ở 86 dòng, `msg` và `aiid` là ô phụ.
- Có nguồn trong client: tỉ lệ cường hóa sao, dung hợp thường, dung hợp cao cấp, ảo hóa, Đá May Mắn, lông vũ tiến hóa, giá mở ô kĩ năng, khoảng tẩy tủy tối đa 1,2 lần.
