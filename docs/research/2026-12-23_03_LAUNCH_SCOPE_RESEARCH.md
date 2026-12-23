# Phạm vi mở server: chức năng còn thiếu và đề xuất

Ngày 2026-12-23. Nguồn: `bin/rpccoverage` (so lệnh client gọi với lệnh server đăng ký), `ActivityCanvas.as` và các panel trong `docs/client`, dữ liệu trong database compose. Đây là đọc mã và truy vấn dữ liệu, **chưa chơi thử bằng client Flash**.

Client gọi 821 lệnh. Server có xử lý thật 377, dữ liệu mẫu 38, trả rỗng 5, thiếu 401.

## Bảng chấm điểm

Cần: mức cần trong 30 ngày đầu. Công sức: N nhỏ, V vừa, L lớn. Rủi ro: khả năng làm sai hại kinh tế game. Số lệnh đếm theo tên nên có thể lệch vài lệnh.

| Nhóm | Lệnh thiếu | Cần | Công sức | Rủi ro | Pháp lý | Đề xuất |
| --- | --- | --- | --- | --- | --- | --- |
| Thư | 5 | cao | V | cao | - | **Mở server** (prompt 9) |
| Gift code, xếp hạng, hỗ trợ | ngoài client | cao | V | cao | - | **Mở server** (prompt 10) |
| Boss thế giới | 6 | cao | V | vừa | - | **Mở server** |
| Tự làm nhiệm vụ | 14 | cao | V | vừa | - | **Mở server** |
| Ma tâm, huân chương, bảng khắc và lệnh lẻ | 27 | vừa | V | thấp | - | **Mở server** phần Ma tâm và huân chương, còn lại để sau |
| Đấu giá (đặt giá) | 3 | vừa | V | cao | - | Sau, khi thư chạy ổn |
| Cánh | 17 | vừa | L | vừa | - | Sau |
| Mê trận | 14 | vừa | L | vừa | - | Sau (yêu cầu cấp 120) |
| Thử luyện | 6 | vừa | V | vừa | - | Sau (yêu cầu cấp 120) |
| Phòng PVP | 13 | vừa | L | thấp | - | Sau |
| Bang hội, sư đồ, thú cưng lẻ | 11 | vừa | V | thấp | - | Sau |
| Trang bị thú cưng, thăng hoa, kỳ linh | 16 | thấp | V | vừa | - | Sau |
| Tìm lại phần thưởng, trở lại game | 12 | thấp | V | vừa | - | Sau |
| Thưởng sự kiện mở server | 5 | vừa | V | vừa | - | Sau, làm lại thành sự kiện do dashboard cấu hình |
| Huyết chiến | 4 | thấp | L | vừa | - | Sau |
| Thám hiểm bí cảnh | 18 | thấp | L | vừa | - | Sau |
| Đấu trường thú cưng sự kiện | 9 | thấp | V | thấp | - | Sau |
| Thẻ bài, đố vui | 20 | thấp | V | vừa | - | Sau |
| Minigame, hội mùa hè | 83 | thấp | L | vừa | - | Hoãn |
| Quay thưởng, mua gói, sự kiện nạp | 69 | thấp | L | cao | cần xem xét kỹ vật phẩm ngẫu nhiên trả tiền | Hoãn, không mở khi chưa rõ quyền thương mại |
| Liên server | 31 | không (một server) | L | vừa | - | Hoãn |
| Trang trí nhà | 8 | thấp | V | thấp | - | Hoãn |
| Tỏ tình, ước nguyện | 10 | thấp | V | thấp | - | Hoãn |

**Phạm vi tạm chọn (điều phối viên quyết ngày 2026-12-23, chủ dự án có thể đổi):** mở server với năm nhóm đầu. Các nhóm khác hoãn, không xóa mã.

**Sửa lại sau khi đọc kỹ (2026-12-23, prompt 11):** bảng chấm điểm ở trên đánh giá quá cao ba nhóm.

- Boss thế giới: cửa sổ boss mở bằng callback nằm trong `CallBack.as`. Bản trong repo bị cắt còn 17 dòng nên không biết tên callback. Cần file đầy đủ trước khi làm.
- Tự làm nhiệm vụ: là càn quét phụ bản cho cấp 100 trở lên, và phải tự qua phụ bản đó trước (`TASKSWEEPPANEL_U[21]`). Chưa cần trong 30 ngày đầu. Nút 48 đã tắt sẵn.
- Ma tâm và huân chương thám hiểm: server không có chỗ nào phát Ma tâm; điểm huân chương chỉ đến từ Thám hiểm bí cảnh (đang hoãn). Làm lệnh nâng cấp bây giờ thì không ai dùng được. Đã tắt nút 64 và 72.

Phạm vi mở server còn lại: thư, gift code, xếp hạng, hỗ trợ. Boss thế giới thêm vào khi có `CallBack.as`.

## Đã tắt

25 nút trong `data_tbl_activity` mà phần chính của panel chưa có server: 9 tân server, 13 kiếp nạn vô ưu, 14 thẻ bài, 15 boss thế giới, 16 đố vui, 17 võ đài, 20 hoàn thành phụ bản, 22 phòng PVP, 25 lễ hội, 27 mê trận, 30 hồi phục, 32 tranh bá, 34 viễn chinh, 38 ảo cảnh, 41 kỳ thạch, 43 rèn luyện, 44 chiến trường, 55 tiêu trừ, 59 bí cảnh, 63 sinh nhật, 68 kỳ linh, 79 đại tiêu trừ, 80 huấn luyện, 81 tu luyện, 82 bảng khắc. Bật lại từng nút ở trang Activities của dashboard khi tính năng xong.

22 nút còn bật có phần chính chạy thật. Vẫn thiếu lệnh lẻ: 28 (`lookFormula`), 29 (`activePetGold`), 64 (nâng và phân giải Ma tâm), 72 (`levelUpEMedalByGold`). Bấm vào sẽ hiện "Tính năng này chưa mở."

## Vật phẩm chưa có tính năng

Trong 15 loại ở `phase4Stubs`, tám loại vẫn dùng được trong panel khác (đá pháp bảo 510, 511, 514, 519, 522, sao 551, 552, sách tinh linh 521) nên vẫn bán. Bảy loại vô dụng (515 câu cá, 517 túi tạm, 518 cánh, 523, 524, 525, 527) không mua được và quái không rơi: `internal/domain/item/unfinished.go`. Riêng Bột Mì 2391 và Tôm 2392 vẫn bán vì nhiệm vụ 13114, 13115 cần.

## Kịch bản chơi cấp 1 đến 30

Cách kiểm tra: với mỗi nhiệm vụ `min_level <= 30`, NPC, quái và vật phẩm nó cần có tồn tại trong dữ liệu không.

1. Cấp 1 đến 3: gặp NPC 240, 231, 232, 238, 237 nhận vũ khí, trang bị, pet; giao giấy ủy nhiệm; làm huy hiệu. Đi được.
2. Cấp 5 đến 9: đánh Kê Vương, điều tra chất độc, bang Răng Cửa. **Trước đây kẹt ở nhiệm vụ 171 (cấp 8), rồi 51, 175 và 19**: NPC không đưa vật phẩm cần giao. Đã sửa.
3. Cấp 10 đến 11: về Đông Huyền, học dịch chuyển theo hệ phái, rèn trang bị, pet. Hết cốt truyện chính ở nhiệm vụ 5189 (cấp 11).
4. Cấp 11 đến 30: nhiệm vụ phụ, chuỗi, treo thưởng, gia tộc. Không còn cốt truyện chính cho đến nhiệm vụ 692 (cấp 30).

125 nhiệm vụ giao hàng ở mọi cấp thiếu vật phẩm giao, nay cấp ngay khi nhận (xem `docs/memory/quest-start-grants.md`). Còn lại:

| Nhiệm vụ | Vấn đề |
| --- | --- |
| 31592, 31593, 31595, 31607, 31609, 6701, 6702, 3963, 4671, 31501, 31502 | quái cần đánh (1344, 1345, 1349, 1350, 1351, 1068, 1069, 641, 775, 1098, 1099) không xuất hiện ở bản đồ nào |
| 1665, 50666, 50697 đến 50700 | quái hoặc NPC của sự kiện cũ, tên còn tiếng Trung |
| 126 đến 129 | vật phẩm Bưu Kiện 1 đến 4 không có nguồn |
| 6051 đến 6056 | Dược Liệu Quý không có nguồn trong dữ liệu đã xét |
| 1793, 1794, 1796, 1797 | nấm và trái cây: chưa xác minh có hái được bằng kỹ năng sống không |
| 1683, 1684, 1691 đến 1693, 1762, 1798 đến 1801, 3617, 3618 | đổi thưởng sự kiện cũ, không có nguồn vật phẩm |

Chưa kiểm tra: tốc độ lên cấp, độ khó, kịch bản NPC, và chơi thật từ đầu đến cấp 30.
