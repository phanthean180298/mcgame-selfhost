# Bảng màu

Mã HEX đo từ file gốc bằng cách gom màu mỗi hình thành bảy nhóm. Số phần trăm là diện tích. S là độ bão hòa trung bình, V là độ sáng trung bình. Màu gom nhóm là màu trung bình, không phải màu của một điểm ảnh cụ thể.

## Cảnh gốc

| Bản đồ | S / V | Màu chính |
|---|---|---|
| 1 Xuất Vân Thôn | 53 / 58 | `#637E32` 23% · `#B6B398` 22% · `#938D64` 19% · `#2B3D1E` 13% · `#1F89A6` 10% |
| 2 Đông Xuất Vân | 66 / 58 | `#59A425` 24% · `#224318` 17% · `#92A061` 16% · `#0D93BB` 12% · `#C1C393` 10% |
| 7 Quân Cổ Đạo | 70 / 64 | `#C3A041` 23% · `#539715` 21% · `#87BA34` 15% · `#3D4D13` 15% |
| 9 Đông Huyền Thành | 50 / 62 | `#C8C6BC` 20% · `#8A8C7F` 17% · `#6EA82D` 15% · `#C79D32` 10% · `#13B1B9` 8% |
| 16 Ngọc Phong Lâm | 78 / 57 | `#589A15` 31% · `#B89A38` 21% · `#373F0E` 20% · `#0E98CC` 7% |
| 25 Lưu Hỏa Tộc | 58 / 60 | `#3B3618` 22% · `#D7976E` 21% · `#5E8E27` 17% · `#875B39` 14% |
| 26 Quang Bình Nguyên | 68 / 61 | `#61961D` 23% · `#C29D4A` 21% · `#85A046` 19% · `#1299BE` 8% |
| 27 Trầm Thụy Lâm | 76 / 46 | `#52631A` 26% · `#728A1D` 22% · `#A0923C` 16% · `#0E768B` 4% |

Bộ khóa cho cảnh: cỏ `#59A425` đến `#61961D`, đất `#C29D4A` đến `#C3A041`, nước `#0D93BB` đến `#1299BE`, bóng `#224318` đến `#373F0E`.

## Giao diện gốc

Nút xanh đọc trực tiếp từng điểm ảnh ở cột giữa của hình gốc:

| Phần | Màu |
|---|---|
| Viền tối ngoài và trong | `#14394E` |
| Viền sáng | `#41BDD4` |
| Thân nút, từ trên xuống | `#006D6B` → `#01B49F` → `#01F5CF` |
| Nút xanh khi rê chuột | `#009A97` → `#02FAE7` |
| Nút tắt | `#4C4C4C` → `#7D7D7D` |
| Nút VIP | viền `#56FFFD`, thân `#FF7D00` → `#FFCA00` |
| Chữ trên nút xanh | `#FFFA7A` |
| Chữ trên nút VIP | `#FFBA77` |

Bảng (vùng bảng Pet, G07, gồm cả cảnh lộ ra phía sau): `#1E6173` 34% · `#183E3F` 19% · `#189AB3` 18%.

## Nhân vật và quái

| Hình | Màu trong file | Màu trong game |
|---|---|---|
| Nấm Xanh | mũ `#58D770`, `#32AA46`; thân `#C6EAED` | mũ xanh dương, thân hồng (mã 116) |
| Thỏ Lưu Manh | lông `#E6E0E2`, giày `#4D2B22`, sọc `#9E4C4C` | xoay tông theo mã −43 |
| Kẻ Lang Thang | `#231B19`, `#9F5F3B`, `#D09C5F` | xoay tông theo mã 106 |
| Nấm Bướm Hồng | mũ `#F293A5`, `#D16D7E`; thân `#F4E1D4` | xoay tông theo mã 43 |
| Nam người chơi | `#4A1119`, `#701A2D`, viền `#C68A3B` | tùy trang phục |

G12 mô phỏng phép xoay màu bằng trình duyệt. Riêng Nấm Xanh đã khớp với ảnh R22; ba con còn lại cần xem lại trong game trước khi vẽ.

## So với ảnh Phan gửi

| Vùng đo | S / V | Nhận xét |
|---|---|---|
| R17 Ngọc Phong Lâm mới | 69 / 57 | gần độ tươi của bản gốc, ấm và nhiều nâu hơn |
| R16 Quang Bình Nguyên mới | 69 / 64 | gần bằng bản gốc 68 / 61 |
| R19 Quân Cổ Đạo mới | 76 / 58 | tươi hơn và tối hơn một chút |
| Bảng gốc (G07) | 71 / 53 | trong, sáng |
| Bảng mới R07, R01, R05 | 56 đến 63 / 30 đến 36 | đục và tối hơn rõ rệt |

Kết luận: bản làm lại giữ khá sát tông màu cảnh, nhưng giao diện đã đi xa bản gốc. Các vùng cảnh ở R chỉ là một góc bản đồ nên so sánh chỉ mang tính tham khảo.

## Quy tắc

- Chênh lệch S và V trung bình của asset mới so với bản gốc không quá 8 điểm. Ngưỡng này là đề xuất.
- So màu sau khi áp mã màu của game.
- Không phủ một lớp màu chung lên toàn cảnh.
