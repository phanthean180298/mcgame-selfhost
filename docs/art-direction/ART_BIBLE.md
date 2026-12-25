# Art Bible

Mô tả mỹ thuật của **bản gốc**, rút ra từ file gốc. Nét vẽ mới cho nhân vật, NPC và quái: xem [REMASTER_GUIDELINES](REMASTER_GUIDELINES.md). Ký hiệu và mã ảnh: xem [ASSET_INVENTORY.md](ASSET_INVENTORY.md).

## 1. Bản sắc chung

- **Một câu:** thị trấn học viện phép thuật vui tươi, nhìn từ trên chéo xuống, dựng 3D rồi xuất thành hình 2D, màu tươi, nước xanh lơ và giao diện như kính xanh.
- **Kỹ thuật hình** [SUY LUẬN]: nhân vật, nhà và cây trông như mô hình 3D dựng sẵn rồi xuất ảnh: khối tròn, bóng chuyển mềm, vân lặp lại giữa các vật cùng loại (G01, G02, G10). Đây vẫn là game 2D.
- **Hình khối** [THẤY]: tròn, phồng, hơi quá cỡ. Mũ nấm to hơn thân, giày to, lá chuối bản lớn, mái nhà dày (G02, G10, G11).
- **Màu** [THẤY]: chín bản đồ đo được độ bão hòa trung bình 50 đến 78% và độ sáng 46 đến 64%. Lục, vàng đất, xanh lơ là ba màu lặp lại nhiều nhất.
- **Nhiệt độ màu** [THẤY]: đất và gỗ ấm, nước và giao diện lạnh. Thế đối lập này có ở hầu hết khung hình (G03).
- **Viền** [THẤY]: nhân vật có viền tối mảnh, khoảng 1 px ở cỡ gốc, không đều. Cảnh vật không có viền mực, tách khỏi nền bằng bóng.
- **Ánh sáng** [THẤY]: bóng của cây và nhà đổ về phía dưới bên trái, mềm và trong (G01 bản đồ 7, G02).
- **Góc nhìn** [THẤY]: chéo từ trên xuống, không có đường tụ; vật ở xa không nhỏ lại (G01).
- **Mật độ** [THẤY]: chi tiết dồn ở rìa đường, bờ nước và quanh nhà; lối đi để trống cho nhân vật.
- **Cảm xúc** [SUY LUẬN]: hiền, tinh nghịch, thích khám phá. Quái buồn cười nhiều hơn đáng sợ; boss mới dữ (G10 rồng tím).

## 2. Nhân vật

| Mẫu ở G11 | Cao | Đầu, gồm tóc hoặc mũ | Tỷ lệ |
|---|---|---|---|
| Nam người chơi | 87 px | khoảng 30% | khoảng 3,3 đầu |
| Nữ người chơi | 81 px | khoảng 30% | khoảng 3,3 đầu |
| NPC nữ | 97 px | khoảng 28% | khoảng 3,5 đầu |
| Kẻ Lang Thang | 115 px | khoảng 27% | khoảng 3,7 đầu |
| Thỏ Lưu Manh | 75 px | khoảng 35%, chưa tính tai | khoảng 2,5 đầu |

Đo bằng mắt trên thước ở G11, sai số vài phần trăm.

- **Tay chân** [THẤY]: tay mảnh; chân thon ở đùi và loe thành giày to. Đôi giày là điểm neo của dáng đứng.
- **Tóc** [THẤY]: khối lớn, một màu mạnh (đỏ rượu, tím, bạc, hồng), là dấu hiệu nhận ra nhân vật ở cỡ nhỏ (G04, G10).
- **Mặt** [THẤY]: ở cỡ trong game chỉ còn mắt và lông mày; chi tiết mặt nằm ở ảnh chân dung (G03, G04).
- **Trang phục** [THẤY]: pha trường học, đường phố và kỳ ảo: áo sọc, tạp dề, găng, mũ thợ mỏ (G10).
- **Vũ khí** [THẤY]: to, gần bằng chiều cao cơ thể ở màn chọn nhân vật (G04, R15).
- **Hướng nhìn** [THẤY]: tám hướng trong dữ liệu; nhiều hướng dùng lại cùng hình lật gương. Quái có hai góc vẽ: trước chéo và sau chéo.
- **Đổi màu bằng mã** [THẤY]: game xoay tông màu của hình gốc theo mã trong dữ liệu. Nấm Xanh có mã 116 nên mũ xanh lục trong file thành **xanh dương, thân hồng** trong game (G12, khớp R22). Luôn xem màu sau khi áp mã.

Dấu hiệu khó quên: Thỏ Lưu Manh với áo sọc đỏ trắng, mào đỏ và quầng mắt (G11, R21); nấm mũ chấm trắng, miệng há (G10, R22).

## 3. Môi trường

- **Mặt đất** [THẤY]: cỏ hạt mịn, đường đất nứt hoặc lát đá, mép đường mờ dần vào cỏ (G02).
- **Nước** [THẤY]: xanh lơ, vân sáng như lưới, hoa sen hồng, cá, đá bậc (G02).
- **Cây** [THẤY]: lá chuối lớn, tre, cây tán vàng lục, cây cổ thụ thân đỏ rễ nổi (G01 bản đồ 2, 7, 16).
- **Kiến trúc** [THẤY]: mái dày, tường cong, vật thể khổng lồ gắn vào nhà. Đông Huyền Thành có cổng vàng và mái tượng; Xuất Vân Thôn có mái ngói xanh và quảng trường đài phun nước (G01).
- **Tỷ lệ** [THẤY]: nhà lớn hơn nhân vật nhiều lần nhưng cửa vẫn vừa người; trên màn 1200 × 760 nhân vật cao khoảng 95 px (G03).
- **Các lớp** [THẤY]: cả bản đồ là một ảnh phẳng, nhân vật đứng đè lên. [THIẾU] chưa kiểm tra bản đồ nào có lớp che phía trước.
- **Địa danh biểu tượng** [SUY LUẬN]: quảng trường đài phun nước Xuất Vân Thôn, đầm sen Đông Xuất Vân, quảng trường tròn Đông Huyền Thành, tượng Tinh Linh Thành.

## 4. Giao diện

- **Bảng** [THẤY]: nền xanh lam đậm trong mờ, nhìn xuyên thấy cảnh; viền đôi xanh sáng; hoa văn cuộn ở góc; tiêu đề vàng ở giữa; nút đóng tròn đỏ góc phải (G05 đến G08).
- **Nút** [THẤY]: xanh ngọc chuyển sáng dần xuống, vệt bóng phía trên, chữ vàng; nút phụ màu cam; nút tắt màu xám (G03, G07).
- **Bố cục** [THẤY], theo G03:
  - Trên trái: chân dung, máu, năng lượng; dưới đó là pet.
  - Trên giữa: hai hàng icon hoạt động.
  - Trên phải: tọa độ, mạng, nút Shop tròn vàng lớn.
  - Phải: cột nút chức năng. Dưới trái: chat. Dưới phải: hàng icon chính.
- **Icon** [THẤY]: icon hoạt động là hình nhiều màu kèm chữ to ngay trên hình; icon chính là biểu tượng nhỏ viền dày.
- **Túi đồ** [THẤY]: sáu cột; trang vật phẩm ở trên, ngăn pet ở dưới, tiền ở đáy (G06). R04 giữ đúng thứ tự này.
- **Màu trạng thái** [THẤY]: máu đỏ cam, năng lượng xanh; tên người chơi vàng, tên quái và NPC trắng; viền vật phẩm lục, lam, tím, cam (G03, G05, R04).
- **Thói quen thao tác** [SUY LUẬN]: người chơi cũ tìm túi, pet, nhân vật ở góc dưới phải, tìm Shop ở góc trên phải và đóng bảng ở góc trên phải.
- **Chữ** [THIẾU]: chưa có ảnh chụp font gốc.

## 5. Hiệu ứng và chuyển động

Số liệu đọc từ file, không đoán từ ảnh tĩnh.

[THẤY] Cả 19 mẫu nhân vật đọc được có 704 khung, 24 khung mỗi giây: 8 hướng × 88 khung. Tên động tác lấy từ nhãn trong `NPC_CRE_100027`:

| Động tác | Khung trong 88 | Số khung | Thời gian |
|---|---|---|---|
| Đứng thở | 1 đến 27 | 27 | 1,13 giây |
| Đi | 28 đến 35 | 8 | 0,33 giây |
| Chạy | 36 đến 51 | 16 | 0,67 giây |
| Đánh thường | 52 đến 61 | 10 | 0,42 giây |
| Chết | 62 | 1 | hình giữ |
| Trúng đòn | 63 đến 69 | 7 | 0,29 giây |
| Đỡ | 70 đến 76 | 7 | 0,29 giây |
| Dùng phép | 77 đến 88 | 12 | 0,50 giây |

- [THẤY] Số hình vẽ thật ít hơn nhiều: bốn quái Đông Xuất Vân mỗi con chỉ có 19 đến 20 hình; nam người chơi 74; rồng tím 68. Khung còn lại dùng lại hình cũ.
- [THẤY] Một số hình đi và chạy được làm nhòe sẵn theo chuyển động.
- [THẤY] Hiệu ứng mẫu là hình đơn giản, màu mạnh: tia nổ, lốc xoáy, vòng phép có chữ, chữ Z khi ngủ (G13).
- [THẤY] Sàn đấu là vòng hoa văn xanh phủ mờ lên bản đồ; hai phe đứng chéo nhau (R20).
- [THIẾU] Chưa quay một trận đấu đầy đủ nên chưa kết luận về nhịp chiêu thức, rung màn hình hay số sát thương.
