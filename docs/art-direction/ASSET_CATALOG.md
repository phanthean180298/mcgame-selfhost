# Danh mục hình đã vẽ lại

Tra bảng này trước khi vẽ một quái hay NPC mới: cùng dáng thì đổi màu, không vẽ lại. Bảng do `~/Documents/mcgame-art/dxv-con-lai/dung-lai/danh-muc.py` tạo từ dữ liệu game (26/12/2026).

- Thư mục tính từ `~/Documents/mcgame-art/`; mỗi nơi có `may-tinh/` và `dien-thoai/`, tệp nằm ở `sheets/creature/`.
- Client đổi màu bằng `hue-rotate(màu)` rồi `brightness(sáng%)`, nên một tệp dùng cho mọi màu. Sáng 0 nghĩa là giữ nguyên.
- Trong ngoặc là bản đồ có quái đó trong bảng quái theo bản đồ; không có ngoặc là quái chỉ gọi từ nhiệm vụ, tháp, sự kiện hoặc NPC.
- Hai tệp cùng dáng nhưng khác cỡ: chạy `ghep.mjs` để chuyển hình sang, `tim.mjs` để tìm bản trùng dáng.
- Chân dung 100x100 của các dáng đã vẽ: `dxv-con-lai/chan-dung/` và `ban-do-<số>/chan-dung/`, bên trong là `art/icons/creature/`.

## Đang vẽ lại (đừng làm nét những thứ này)

Ghi vào đây trước khi vẽ, để hai việc vẽ lại và làm nét không đè lên nhau. Xong thì chuyển xuống các bảng dưới.

| Hình | Từ |
|---|---|
| Kỳ Kỳ `NPC_CRE_100029` (pet thần thú): mọi tư thế và chiêu Huyết Cuồng Loạn | 26/12/2026 |

Bản đồ 1 đến 33 đã vẽ xong và ở trong client (Phan duyệt 26/12/2026).

Còn lại: Quái Nhân `NPC_CRE_001065` (bản đồ 4 và 6) vẫn dùng hình cũ, chờ vẽ riêng.

## Nấm râu trắng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000016` | gốc | đủ tư thế, trước và sau (20 ảnh) | `thu-ai/dong-goi` |
| `NPC_FUNC_100016` | dùng lại | chỉ đứng thở (3 ảnh) | `dxv-con-lai/dung-lai/dong-goi` |
| `NPC_CRE_200009` | dùng lại, phóng 1,92 lần, mũ nhạt hơn | đủ tư thế, trước và sau (20 ảnh) | `dxv-con-lai/dung-lai/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000016` | -137 / 115 | Nấm Yêu Huyết Hồng, Nấm Yêu Huyết Hồng【Sổ Tay Ma Thú】 |
| `NPC_CRE_000016` | -90 / 0 | Mê Ảo Yêu Nấm 【Mê Huyễn Ám Quái】 (Tầng 3 Mê Huyễn Động, Tầng 4 Mê Huyễn Động) |
| `NPC_CRE_000016` | 22 / 115 | Nấm Lục (Vân Đài) |
| `NPC_CRE_000016` | 116 / 0 | Nấm Bắt Được, Nấm Thủ Vệ, Nấm Xanh (Đông Xuất Vân) |
| `NPC_CRE_000016` | 173 / 104 | Nấm Đỏ (Thiện Tĩnh Địa) |
| `NPC_FUNC_100016` | -137 / 0 | NPC Nấm Yêu Huyết Hồng (lv40) (Trầm Thụy Lâm) |
| `NPC_CRE_200009` | -180 / 0 | Nấm Vương Tiền Nhiệm 【Trấn Ma Tháp】 |
| `NPC_CRE_200009` | 0 / 0 | Nấm Hộ Vệ, Nấm Vương 【Vòng】 |
| `NPC_CRE_200009` | 17 / 0 | Sư Phụ Của Tiểu Nấm Yêu 【Trấn Ma Tháp】 |
| `NPC_CRE_200009` | 101 / 107 | Nấm Vương Quấy Nhiễu Bang Hội |
| `NPC_CRE_200009` | 180 / 116 | Nấm Vương, Nấm Vương【BOSS Quốc Khánh】 |

## Kẻ cướp mũ len

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000001` | gốc | đủ tư thế, trước và sau (20 ảnh) | `dxv-con-lai/dong-goi` |
| `NPC_FUNC_100001` | dùng lại | chỉ đứng thở (3 ảnh) | `dxv-con-lai/dung-lai/dong-goi` |
| `NPC_CRE_200014` | dùng lại, phóng 1,34 lần | đủ tư thế, trước và sau (20 ảnh) | `dxv-con-lai/dung-lai/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000001` | -136 / 114 | Quân Sư Cẩu Đầu, Quân Sư Cẩu Đầu【Sổ Tay Ma Thú】 |
| `NPC_CRE_000001` | -64 / 0 | Sơn Tặc |
| `NPC_CRE_000001` | 0 / 0 | Bang Hung, Bang Hung Cường Đạo 【Nhiệm Vụ Cường Đạo Bang Hội】, Bang Hung Phi Tặc, Đại Đạo Bánh Kem 【Quái Sự Kiện Sinh Nhật】, Lưu Manh Lâu La, Nhị Đương Gia, Phản Tặc Mật Thất |
| `NPC_CRE_000001` | 64 / 114 | Hồ Tặc Đội Trưởng, Sa Tặc Cuồng Phong (Thiên Lục Châu), Sa Tặc Lâu La, Thủ Lĩnh Hồ Tặc |
| `NPC_CRE_000001` | 95 / 107 | Kẻ Lang Thang Hộ Vệ 【Vòng】 |
| `NPC_CRE_000001` | 106 / 0 | Kẻ Lang Thang (Đông Xuất Vân), Lê Dương Hồ Tặc (Lê Dương Thôn) |
| `NPC_FUNC_100001` | 0 / 0 | NPC Hồ Tặc (Lê Dương Thôn), NPC Lâu La Hắc Lĩnh (?), NPC Quân Sư Cẩu Đầu (lv20) (Thiên Lục Châu), NPC Thủ Lĩnh Hồ Tặc (Lê Dương Thôn) |
| `NPC_FUNC_100001` | 52 / 0 | NPC Thủ Lĩnh Sa Tặc (Thiên Lục Châu) |
| `NPC_CRE_200014` | -136 / 114 | Sa Tặc Lão Nhị (Thiên Lục Châu) |
| `NPC_CRE_200014` | 0 / 0 | Thủ Lĩnh Sa Tặc 【Vòng】 |
| `NPC_CRE_200014` | 64 / 114 | Sa Tặc Thủ Lĩnh |
| `NPC_CRE_200014` | 101 / 107 | Thủ Lĩnh Sa Tặc Quấy Nhiễu Bang Hội |

## Nấm nơ bướm

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000015` | gốc | đủ tư thế, trước và sau (20 ảnh) | `dxv-con-lai/dong-goi` |
| `NPC_FUNC_100015` | dùng lại | chỉ đứng thở (3 ảnh) | `dxv-con-lai/dung-lai/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000015` | -140 / 110 | Nấm Đông Cô (Vân Đài) |
| `NPC_CRE_000015` | 0 / 0 | Bang Hung【Tiểu Quái Bang Hội 2】, Lâu La 【Tiểu Quái Niên Thú 2】, Lâu La【Tiểu Quái Gia Tộc 2】, Nấm Lâu La |
| `NPC_CRE_000015` | 42 / 101 | Nấm Huyết Sắc (Trầm Thụy Lâm) |
| `NPC_CRE_000015` | 43 / 0 | Nấm Bướm Hồng (Đông Xuất Vân) |
| `NPC_CRE_000015` | 82 / 84 | Nấm Ăn Thịt (Lê Dương Thôn) |
| `NPC_CRE_000015` | 102 / 180 | Nấm Kim Điệp (Thiện Tĩnh Địa) |
| `NPC_CRE_000015` | 107 / 0 | Nấm Kim Điệp Thần Côn 【Trấn Ma Tháp】 (Trấn Ma Tháp) |
| `NPC_CRE_000015` | 140 / 97 | Nấm Cực Độc (Tháp Khắc Nguyên) |
| `NPC_FUNC_100015` | 0 / 0 | NPC Lâu La Hắc Lĩnh (?) |

## Thỏ mào đỏ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001070` | gốc | đủ tư thế, trước và sau (19 ảnh) | `dxv-con-lai/dong-goi` |
| `NPC_FUNC_100070` | dùng lại | chỉ đứng thở (3 ảnh) | `dxv-con-lai/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001070` | -180 / 0 | Thỏ Hoang Điên Loạn (Kỵ Bình Nguyên) |
| `NPC_CRE_001070` | -43 / 0 | Thỏ Đạo Tặc, Thỏ Làm Loạn, Thỏ Lưu Manh (Đông Xuất Vân), Thỏ Tinh Nghịch |
| `NPC_CRE_001070` | -19 / 0 | Quái Vật Làm Loạn【Quái Vật Gia Tộc 20】 |
| `NPC_CRE_001070` | 0 / 0 | Bang Hung【Tiểu Quái Bang Hội 5】, Lâu La 【Tiểu Quái Niên Thú 5】, Lâu La【Tiểu Quái Gia Tộc 5】, Quái Vật Làm Loạn【Quái Nhiệm Vụ Bang Hội 20】, Thỏ Con Chiến Tướng, Thỏ Con Lưu Manh, Thỏ Hoang Lâu La |
| `NPC_CRE_001070` | 62 / 0 | Thỏ Đại Ca (Đông Xuất Vân), Thỏ Điên Răng Vổ, Thỏ Điên Răng Vổ【Sổ Tay Ma Thú】 |
| `NPC_CRE_001070` | 95 / 107 | Thỏ Lưu Manh Hộ Vệ 【Vòng】 |
| `NPC_FUNC_100070` | 0 / 0 | NPC Lâu La Hắc Lĩnh (?), NPC Thỏ Điên Răng Vổ (lv10) (Đông Xuất Vân), NPC Thỏ Ham Ăn (?), NPC Thỏ Tinh Nghịch (?) |

## Thỏ mũ chóp

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100060` | gốc | chỉ đứng thở (3 ảnh) | `dxv-con-lai/dong-goi` |
| `NPC_CRE_001060` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100060` | 0 / 0 | NPC Thỏ Ngọc (?) |
| `NPC_FUNC_100060` | 94 / 0 | NPC Bang Chủ Răng Cửa (Đông Xuất Vân) |
| `NPC_CRE_001060` | -117 / 0 | Bang Chủ Răng Cửa Tiền Nhiệm 【Trấn Ma Tháp】 |
| `NPC_CRE_001060` | -63 / 0 | Thỏ Ngọc, Thỏ Ngọc 【Trung Thu Quái】 |
| `NPC_CRE_001060` | -16 / 0 | Ngài Thỏ 【Trấn Ma Tháp】 (Trấn Ma Tháp) |
| `NPC_CRE_001060` | 0 / 0 | Bang Chủ Răng Cửa 【Vòng】, Ma Ánh Trăng, Phân Thân Thỏ Ngọc 【Trung Thu Quái】, Thỏ Chiến Tướng (Quân Cổ Đạo), Thỏ Làm Loạn【Đại Quái Tết Lao Động】 |
| `NPC_CRE_001060` | 33 / 0 | Bang Chủ Răng Cửa |
| `NPC_CRE_001060` | 80 / 98 | NPC Thỏ Làm Loạn (?) |
| `NPC_CRE_001060` | 101 / 107 | Bang Chủ Răng Cửa Quấy Nhiễu Bang Hội |

## Nấm mũ xanh, bướu nhỏ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100014` | gốc | chỉ đứng thở (3 ảnh) | `dxv-con-lai/dong-goi` |
| `NPC_CRE_000014` | CHƯA VẼ: cần thêm tư thế đánh, chạy, mặt sau | bản cũ |  |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100014` | 0 / 0 | NPC Nấm Vương (Đông Xuất Vân) |
| `NPC_CRE_000014` | -173 / 116 | Tiểu Nấm Yêu |
| `NPC_CRE_000014` | -90 / 0 | Nấm Tiểu Yêu 【Trấn Ma Tháp】 (Trấn Ma Tháp) |
| `NPC_CRE_000014` | -69 / 116 | Nấm, Nấm Yêu |
| `NPC_CRE_000014` | 95 / 107 | Nấm Hộ Vệ 【Vòng】 |

## Dáng A Vũ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000026` | gốc | chỉ đứng thở (3 ảnh) | `thu-ai/dong-goi` |
| `NPC_CRE_200058` | CHƯA VẼ: cần thêm tư thế đánh, chạy, mặt sau | bản cũ |  |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000026` | 0 / 0 | NPC A Vũ (Đông Xuất Vân), NPC Cook (Bàng Bối Thành), NPC Hướng Đạo Lục Châu (Thiên Lục Châu), NPC Người Lái Đò Lộ Cốc (Lê Dương Đảo), NPC Tiệm Trang Sức Saiba (Bàng Bối Thành) |
| `NPC_CRE_200058` | 43 / 0 | Địa Hộ Pháp, Hỏa Hộ Pháp, Phong Hộ Pháp, Thủy Hộ Pháp |

## Thương nhân béo

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000057` | gốc | chỉ đứng thở (3 ảnh) | `dxv-con-lai/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000057` | 0 / 0 | NPC Chuyên Viên Phát Lương (Tiên Lạp Thành), NPC Đại Vị Vương (Nông Trường Số 1, Nông Trường Số 2), NPC Máy Bán Hộp Quà May Mắn (Đông Huyền Thành), NPC Người Giao Hàng (Đông Huyền Thành), NPC Nhân Viên Nhà Hàng Thu Mua (?), NPC Nhân Viên Thu Mua (?), NPC Quản Lý Shop Bang Hội (Bang Hội), NPC Shop Điểm Thưởng Giác Đấu (Đông Huyền Thành), NPC Shop Dũng Khí (Đông Huyền Thành), NPC Thương Nhân Đạo Cụ (Đông Xuất Vân, Lạp Tuyết Địa, Lê Dương Bắc, Thiện Tĩnh Địa), NPC Thương Nhân Ngày Tết (Đông Huyền Thành), NPC Thương Nhân Sản Phẩm Hôn Lễ (?), NPC Thương Nhân Thần Bí (Anh Vũ Cảnh, Băng Tuyết Nguyên, Chỉ Phong Cốc, Cổ Đạo, Hộ Chi Địa, Hư Không Mạc, Kỵ Bình Nguyên, Kỳ Thạch Địa, Lạp Tuyết Địa, Lê Dương Bắc, Lê Dương Đảo, Lê Dương Nam, Linh Lan, Mật Đạo 1, Mật Đạo 2, Mê Quang Tự, Ngọc Phong Lâm, Phục Ma Cốc, Quân Cổ Đạo, Quang Bình Nguyên, Tháp Khắc Nguyên, Thiên Lục Châu, Trầm Thụy Lâm, Tuyết Lâm, Vân Lộc Sơn), NPC Tiệm Tạp Hóa Ông Triệu (Xuất Vân Thôn), NPC Vòng Xoay Ma Lực (Đông Huyền Thành) |

## Thợ săn khăn đầu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000002` | gốc | chỉ đứng thở (3 ảnh) | `dxv-con-lai/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000002` | 0 / 0 | NPC Chủ Tiệm Trang Bị (Tiên Lạp Thành), NPC Lão Ngư Phu (Lê Dương Thôn), NPC Lão nông phu (Nông Trường Số 1), NPC Người Lái Đò Harker (Tử Tức Đảo), NPC Người Lái Đò Hồ Đại (Lê Dương Bắc), NPC Người Lái Đò Vương Đại (Tháp Khắc Nguyên), NPC Nông Dân John (Điêu Linh Thôn), NPC Thợ Săn A Phàm (Tiên Lạp Thành), NPC Thợ Săn Edward (Đông Xuất Vân), NPC Thợ Săn Vương Ngũ (Vân Đài), NPC Tiệm Vũ Khí A Nhĩ (Xuất Vân Thôn, Xuất Vân Trong Mộng), NPC Tiệm Vũ Khí Madoff (Ký Ức Tinh Linh Thành, Tinh Linh Thành), NPC Tiệm Vũ Khí Mark (Đông Huyền Thành) |

## Cụm cây ăn quả

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000055` | gốc | một ảnh | `dxv-con-lai/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000055` | 0 / 0 | NPC Cây Ăn Quả (?), NPC Đại Thụ Nông Trường (?), NPC Hoa Quả (Đông Xuất Vân, Lê Dương Bắc, Lê Dương Đảo) |
| `NPC_FUNC_000055` | 47 / 70 | NPC Cây Táo (?) |

## Cụm nấm tươi

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000056` | gốc | một ảnh | `dxv-con-lai/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000056` | 0 / 0 | NPC Nấm Dại (?), NPC Nấm Tươi (Đông Xuất Vân, Lê Dương Bắc, Lê Dương Đảo) |

## Gà lông màu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000002` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-3/dong-goi` |
| `NPC_FUNC_100002` | dùng lại | chỉ đứng thở (3 ảnh) | `ban-do-3/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000002` | -72 / 0 | Gà Tây Cuồng Nộ 【Quái Vật Sự Kiện Lễ Tạ Ơn】, Hỏa Kê (Thiện Tĩnh Địa) |
| `NPC_CRE_000002` | -65 / 0 | Hỏa Kê Cháy Rụi 【Trấn Ma Tháp】 |
| `NPC_CRE_000002` | 0 / 0 | Bát Vị Kê 【Lang Động】, Gà Tây May Mắn, Kê Vương 【Vòng】, NPC Thất Sắc Kê (?), Quái Vật Giáng Sinh 【Quái Vật Giáng Sinh 3】, Thất Sắc Kê, Thất Sắc Kê【Sổ Tay Ma Thú】, Thất Vị Kê (Vân Đài), Thất Vị Kê Lâu La, Thất Vị Kê Tiểu Ma【Tiểu Binh Ma Thần】, Thất Vị Kê Tiểu Yêu 【Yêu Vương Viễn Cổ】, Thất Vũ Kê, Thủ Lĩnh Thất Vị Kê (Vân Đài), Tiểu Quái Tết  【Quái Sự Kiện Tết 3】, Tiểu Yêu Bánh Kem3 |
| `NPC_CRE_000002` | 101 / 107 | Kê Vương Quấy Nhiễu Bang Hội |
| `NPC_CRE_000002` | 180 / 0 | Chiến Kê 【Trấn Ma Tháp】 (Trấn Ma Tháp) |
| `NPC_FUNC_100002` | 0 / 0 | NPC Bát Vị Kê (?), NPC Gà Tây Cuồng Nộ (?), NPC Lâu La Hắc Lĩnh (?), NPC Thất Sắc Kê (lv5) (Vân Đài) |
| `NPC_FUNC_100002` | 1 / 0 | NPC Kê Vương (Vân Đài), NPC Kê Vương Giả (?) |

## Gốc cây có mặt

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000004` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-3/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000004` | -112 / 0 | Cổ Thụ Lá Khô (Quang Bình Nguyên) |
| `NPC_CRE_000004` | -89 / 133 | Cây Mê Ảo (Tầng 1 Mê Huyễn Động) |
| `NPC_CRE_000004` | 0 / 0 | Cây Ăn Quả Nhỏ, Cổ Thụ Tiểu Ma【Tiểu Binh Ma Thần】, Tiểu Cổ Thụ (Vân Đài), Tiểu Thụ Yêu Lâu La |

## Lính giáp bạc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000010` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-3/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000010` | 0 / 0 | NPC Binh Sĩ Tiền Tuyến (Chiến Trường Vĩnh Dạ), NPC Cận Vệ Cảng (Đông Huyền Thành), NPC Cận Vệ Đông Huyền (Lê Dương Nam), NPC Chỉ Huy Trưng Binh (Đông Huyền Thành), NPC Đại Sứ Quảng Bá Hội Vui Chơi (Tinh Linh Thành), NPC Dần - Cận Vệ Quyến Cố (Quyến Cố Thành), NPC Dịch Chuyển Ảo Ma Tháp (Ảo Ma Tháp), NPC Dịch Chuyển Chiến Trường (Chiến Trường Achilles), NPC Dịch Chuyển Giác Đấu (Giác Đấu Đông Huyền), NPC Điểm Dịch Chuyển Trấn Ma Tháp (Đông Huyền Thành), NPC Hướng Dẫn Giác Đấu (Đông Huyền Thành), NPC Mẹo - Cận Vệ Quyến Cố (Quyến Cố Thành), NPC Nhân Viên Thẩm Định (Đông Huyền Thành, Học Viện Đông Huyền), NPC Quân Đoàn Trưởng Đông Huyền (Đông Huyền Thành), NPC Quản Lý Bang Hội Chiến (Đông Huyền Thành), NPC Quản lý Chuyển Dịch Bang Hội (Đông Huyền Thành), NPC Quản Lý Liên Đấu Server (Quyến Cố Thành), NPC Sứ Giả Ảo Cảnh (Đông Huyền Thành), NPC Sứ Giả Bí Cảnh (Đông Huyền Thành), NPC Sứ Giả Dịch Chuyển (Ào Cảnh Tầng 20), NPC Sứ Giả Dịch Chuyển Ảo Cảnh (Phòng Chờ 1, Phòng Chờ 2, Phòng Chờ 3), NPC Sứ Giả Đoạt Bảo Kỳ Binh (Đông Huyền Thành), NPC Sứ Giả Đổi Thưởng PK (Đông Huyền Thành), NPC Sứ Giả Ma Điện (Chu Ma Điện, Tử Tức Đảo), NPC Sứ Giả Viên (Vân Đài), NPC Thần Hộ Oss (Đăng Vân Địa), NPC Thủ Vệ Ảo Ma Tháp (Bàng Bối Thành), NPC Trưởng Cận Vệ Đông Huyền (Đông Huyền Thành), NPC Trưởng Cận Vệ Mật Đạo (Lê Dương Bắc), NPC Trưởng Cận Vệ Tiên Lạp (Tiên Lạp Thành), NPC Vệ Sĩ (Lê Dương Thôn), NPC Vệ Sĩ Bàng Bối (Bàng Bối Thành), NPC Vệ Sĩ Gia Tộc (Đông Huyền Thành, Đông Võ Đài Đông Huyền, Tây Võ Đài Đông Huyền), NPC Vệ Sĩ Quyến Cố (Quyến Cố Thành), NPC Vệ Sĩ Tinh Linh (Tinh Linh Thành), NPC Vệ Sĩ Xuất Vân (Xuất Vân Thôn) |
| `NPC_FUNC_000010` | 1 / 0 | NPC Binh Sĩ Bị Nạn (?), NPC Đội Trưởng Viễn Chinh (Chiến Trường Vĩnh Dạ) |
| `NPC_FUNC_000010` | 48 / 108 | NPC Linh Tuần Tra Quyến Cố (Thánh Ước Địa) |
| `NPC_FUNC_000010` | 180 / 125 | NPC Quang Dực Vương (Mê Quang Tự) |

## Chiêu Tài Mao

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_400011` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-3/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_400011` | 0 / 0 | NPC Chiêu Tài Mao (Vân Đài), NPC Sứ Giả Kháng Chiến (Đông Huyền Thành), NPC Sứ Giả Nguyên Tiêu (Đông Huyền Thành), NPC Thần Tài (Quyến Cố Thành) |

## Tân Thủ Sứ tóc hồng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000001` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-1/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000001` | 0 / 0 | NPC Chim Khách Tiên Tử (Đông Huyền Thành), NPC Chuyên Viên Phúc Lợi (Đông Huyền Thành), NPC Đại Sứ Ái Mộ (Đông Huyền Thành), NPC Đại Sứ May Mắn (Đông Huyền Thành), NPC Đổi Điểm Thưởng WorldCup (Đông Huyền Thành), NPC Đông Huyền Sứ (Đông Huyền Thành), NPC MC  Trả Lời Ăn Ý (Trả Lời Ăn Ý), NPC Người Tiến Cử (Xuất Vân Thôn), NPC Nhân Viên Bố Trí Hội Trường (Hội Trường Phân Chia), NPC Nhân Viên Dịch Chuyển Lễ Đường (?), NPC NPC Trừ Ma (Đông Huyền Thành), NPC Quản Lý Lễ Đường (Quyến Cố Thành), NPC Quản Lý Phúc Lợi Bang Hội (Bang Hội), NPC Sứ Giả Anh Linh (Đông Huyền Thành), NPC Sứ Giả Bỏ Phiếu (Đông Huyền Thành), NPC Sứ Giả Đại Chiến Phu Thê (Đông Huyền Thành), NPC Sứ Giả Đền Bù (Đông Huyền Thành), NPC Sứ Giả Đổi Điểm Tiềm Năng (Đông Huyền Thành), NPC Sứ Giả Đông Huyền (Đông Huyền Thành), NPC Sứ Giả Giáng Sinh (Đông Huyền Thành), NPC Sứ Giả Hồn Khí (Đông Huyền Thành), NPC Sứ Giả Lễ Tạ Ơn (Đông Huyền Thành), NPC Sứ Giả Long Tộc (Đông Huyền Thành), NPC Sứ Giả Môi Trường (Đông Huyền Thành), NPC Sứ Giả Năm Mới (Đông Huyền Thành), NPC Sứ Giả Phục Sinh (Đông Huyền Thành), NPC Sứ Giả Quốc Khánh (Đông Huyền Thành), NPC Sứ Giả Sinh Nhật (Đông Huyền Thành), NPC Sứ Giả Socola (Đông Huyền Thành), NPC Sứ Giả Sự Kiện (Đông Huyền Thành), NPC Sứ Giả Sự Kiện Halloween (Đông Huyền Thành), NPC Sứ Giả Sự Kiện Lễ Lao Động (Đông Huyền Thành), NPC Sứ Giả Sự Kiện Lễ Phục Sinh (Đông Huyền Thành), NPC Sứ Giả Sự Kiện Tết (Đông Huyền Thành), NPC Sứ Giả Sự Kiện Tết Nguyên Tiêu (Đông Huyền Thành), NPC Sứ Giả Sự Kiện Tết Thanh Minh (Đông Huyền Thành), NPC Sứ Giả Tề Tựu (Đông Huyền Thành), NPC Sứ Giả Thần Tu (Quyến Cố Thành), NPC Sứ Giả Thất Tịch (Đông Huyền Thành), NPC Sứ Giả Thi Đấu Dành Cho Cặp Đôi (Đông Huyền Thành), NPC Sứ Giả Thủ Hộ Jery (Đông Huyền Thành), NPC Sứ Giả Tình Nhân (Đông Huyền Thành), NPC Sứ Giả Valentine Trắng (Đông Huyền Thành), NPC Sứ Giả Vui Vẻ (Đông Huyền Thành), NPC Tân Thủ Sứ (Xuất Vân Thôn), NPC Thiên Sứ Sự Kiện (?), NPC Thợ Trồng Hoa (Anh Vũ Cảnh), NPC Thương Nhân Khánh Hỷ (Đông Huyền Thành), NPC Tiệm Trang Sức Khả Vi Nhi (Đông Huyền Thành) |

## Thủ Kho

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000013` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-1/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000013` | 0 / 0 | NPC Nhân Viên Bảo Quản Vật Phẩm (Quyến Cố Thành, Xuất Vân Trong Mộng), NPC Thôn Trưởng Điêu Linh (Điêu Linh Thôn), NPC Thủ Kho (Bàng Bối Thành, Tiên Lạp Thành, Tinh Linh Thành, Xuất Vân Thôn) |

## Trưởng Thôn Stoff

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000014` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-1/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000014` | 0 / 0 | NPC  Trưởng Thôn Stoff (Xuất Vân Trong Mộng), NPC Ký Hiệu 5 Phút (?), NPC Trưởng Thôn Stoff (Xuất Vân Thôn), NPC Xương Rồng Ma (?) |
| `NPC_FUNC_000014` | 18 / 0 | NPC Thủ Thư (Đông Huyền Thành) |

## Y Tá Loli

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000059` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-1/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000059` | 0 / 0 | NPC Bác Sĩ Lý (Đông Huyền Thành), NPC Y Sĩ Chiến Trường (Chiến Trường Bang Hội), NPC Y Tá Loli (Xuất Vân Thôn), NPC Y Tá Vương (Đông Huyền Thành) |

## Ông Vương bán thuốc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000067` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-1/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000067` | 0 / 0 | NPC Dược Sĩ (Tinh Linh Thành), NPC Quản Lý Đấu Trường (Cạnh Kỹ Trường), NPC Tiệm Thuốc Bác Sĩ Vương (Đông Huyền Thành), NPC Tiệm Thuốc Ông Vương  (Xuất Vân Trong Mộng), NPC Tiệm Thuốc Ông Vương (Xuất Vân Thôn), NPC Tiệm Thuốc Raul (Quyến Cố Thành) |
| `NPC_FUNC_000067` | 25 / 0 | NPC Sứ Giả Hoán Đổi (Tầng 3 Lục Tiên Cảnh) |

## Isla bán trang bị

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000068` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-1/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000068` | 0 / 0 | NPC Chủ Tiệm Tạp Hóa (Tinh Linh Thành), NPC Đại Sư Kỹ Năng Sống (Điêu Linh Thôn), NPC Tiệm Tạp Hóa Leni (Quyến Cố Thành), NPC Tiệm Trang Bị Isla (Xuất Vân Thôn) |

## Mỹ Mỹ bán pet

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000069` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-1/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000069` | 0 / 0 | NPC Sứ Giả Đổi Thần Thú (Đông Huyền Thành), NPC Tiệm Pet Amy (Ký Ức Tinh Linh Thành, Tinh Linh Thành), NPC Tiệm Pet Mỹ Mỹ (Xuất Vân Thôn, Xuất Vân Trong Mộng), NPC Tiệm Pet Phiêu Phiêu (Quyến Cố Thành), NPC Tiệm Pet Tôn Lệ (Đông Huyền Thành) |

## Thùng thư

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000065` | gốc | một ảnh | `ban-do-1/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000065` | 0 / 0 | NPC Thùng Thư Tiên Lạp (Tiên Lạp Thành), NPC Thùng Thư Tinh Linh (Tinh Linh Thành), NPC Thùng Thư Xuất Vân (Xuất Vân Thôn) |
| `NPC_FUNC_000065` | 71 / 0 | NPC Thùng Thư Bàng Bối (Bàng Bối Thành) |
| `NPC_FUNC_000065` | 83 / 0 | NPC Thùng Thư Đông Huyền (Đông Huyền Thành) |

## Tiểu Sơn Quái

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000018` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000018` | -152 / 116 | Sơn Quái Hoang Mạc (Kỵ Bình Nguyên) |
| `NPC_CRE_000018` | -71 / 116 | Tiểu Sơn Quái (Thiện Tĩnh Địa) |
| `NPC_CRE_000018` | 0 / 0 | Du Giả Bí Cảnh, Quái Độc Bí Cảnh |
| `NPC_CRE_000018` | 95 / 107 | Sơn Quái Hộ Vệ 【Vòng】 |

## Thủ Lĩnh Sơn Quái

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000019` | dùng lại | đủ tư thế, trước và sau (20 ảnh) | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000019` | -139 / 129 | Khâu Lăng Sơn Quái Lâu La |
| `NPC_CRE_000019` | -91 / 134 | Độc Nhãn Đào Quặng Thủ Lĩnh |
| `NPC_CRE_000019` | 0 / 0 |  Vận Xui Hôm Nay, Độc Nhãn Đào Quặng 【Vòng】, Ma Toái |
| `NPC_CRE_000019` | 51 / 135 | Thủ Lĩnh Độc Nhãn |
| `NPC_CRE_000019` | 53 / 125 | Độc Nhãn Ốc Đảo (Thiên Lục Châu) |
| `NPC_CRE_000019` | 83 / 132 | Độc Nhãn Xanh Đội Trưởng, Độc Nhãn Xanh Tiểu Binh |
| `NPC_CRE_000019` | 97 / 132 | Độc Nhãn Da Xanh (Lạp Tuyết Địa) |
| `NPC_CRE_000019` | 101 / 107 | Độc Nhãn Đào Khoáng Quấy Nhiễu Bang Hội |
| `NPC_CRE_000019` | 101 / 134 | Độc Nhãn Đào Quặng, Thủ Lĩnh Sơn Quái (Thiện Tĩnh Địa), Trưởng Lão Sơn Quái, Trưởng Lão Sơn Quái【Sổ Tay Ma Thú】 |
| `NPC_CRE_000019` | 126 / 86 | Khâu Lăng Sơn Quái (Trầm Thụy Lâm) |
| `NPC_CRE_000019` | 179 / 116 | Độc Nhãn Tinh (Quang Bình Nguyên) |

## Trưởng Lão Vô Ưu Tộc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000009` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000009` | 0 / 0 | NPC Đại Hiền Triết Fetocci (Ký Ức Tinh Linh Thành, Tinh Linh Thành), NPC Đạo Sư Lưu Hỏa (Lưu Hỏa Tộc), NPC Khảo Quan Đánh Giá Xếp Loại Nghề (Đông Huyền Thành), NPC Long Bối Tế Tự (Bàng Bối Thành), NPC Trưởng Lão Vô Ưu Tộc (Thiện Tĩnh Địa), NPC Tướng Quân Cô Thôn (Điêu Linh Thôn), NPC Võ Sĩ Thượng Cổ (Cạnh Kỹ Trường) |

## Bia Kỉ Niệm

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000042` | gốc | một ảnh | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000042` | 107 / 0 | NPC Bia Kỉ Niệm (Thiện Tĩnh Địa) |
| `NPC_FUNC_000042` | 180 / 0 | NPC Bia Mộ Orca (Trầm Thụy Lâm) |

## Trưởng Lão Sơn Quái

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100019` | dùng lại | chỉ đứng thở (3 ảnh) | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100019` | 0 / 0 | NPC Độc Nhãn Đào Quặng (Lạp Tuyết Địa), NPC Trưởng Lão Sơn Quái (lv15) (Thiện Tĩnh Địa) |

## Ám Dạ Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100036` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100036` | 180 / 0 | NPC Ám Dạ Long (Anh Vũ Cảnh, Thiên Lục Châu, Thiện Tĩnh Địa) |

## Tinh Hỏa Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100090` | dùng lại | chỉ đứng thở (3 ảnh) | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100090` | 12 / 0 | NPC Tinh Hỏa Long (Anh Vũ Cảnh, Lê Dương Đảo, Thiện Tĩnh Địa) |

## Ẩn Phong Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100092` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100092` | -131 / 0 | NPC Ẩn Phong Long (Anh Vũ Cảnh, Lê Dương Đảo, Thiện Tĩnh Địa) |

## Trưởng Lão Cảnh Địa

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100100` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-4/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100100` | 0 / 0 | NPC Bác Học Vô Ưu (?), NPC Chuyển Dịch Thánh Đường (Thiên Đường Thần Thánh), NPC Chuyển Dịch Thiên Không (Thiên Không Thành), NPC Đại Sứ Lao Động (?), NPC Đại Sứ Lễ Hội May Mắn (Đông Huyền Thành), NPC Huyền Nội Lão Nhân (Ác Ma Đảo, Rừng Rậm Số, Thế Giới Chân Lý), NPC Kẻ Gác Cổng Địa Ngục (Đông Huyền Thành), NPC MC  Hộp Quà Bí Ẩn (Hộp Quà Bí Ẩn), NPC Người Thần Bí (Tầng 3 Kho Báu Đại Mạc), NPC Nguyệt Lão (?), NPC Nhân Viên Gương Mẫu (?), NPC Pháp Sư (Chiến Trường Vĩnh Dạ), NPC Sơn Thần Vân Lộc Sơn (Tầng 4 Lang Huyệt Động), NPC Sứ Giả Câu Đố Đèn (?), NPC Sứ Giả Câu Hỏi Quốc Khánh (?), NPC Sứ Giả Đổi Bánh (Đông Huyền Thành), NPC Sứ Giả Mở Lễ Vu Lan (Đông Huyền Thành), NPC Sứ Giả Sự Kiện Vong Hồn (?), NPC Sứ Giả Tài Thần (?), NPC Sứ Giả Tết Đoan Ngọ (Đông Huyền Thành), NPC Sứ Giả Trung Thu (Đông Huyền Thành), NPC Thần Tình Yêu (?), NPC Trưởng Lão Cảnh Địa (Thiện Tĩnh Địa), NPC Trưởng Lão Câu Đố Đèn (?), NPC Trưởng Lão Hồng Bao (?), NPC Trưởng Lão Quyến Cố (Quyến Cố Thành) |
| `NPC_FUNC_100100` | 38 / 90 | NPC Sứ Giả Thần Thánh (Thần Di Cảnh) |
| `NPC_FUNC_100100` | 47 / 121 | NPC Ác Ma Thần Quan (Thánh Ước Địa) |

## Hải Tinh Vương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000008` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-5/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000008` | -51 / 121 | Hải Tinh Vương (Lê Dương Thôn), Hấp Huyết Hải Tinh (Lê Dương Thôn) |
| `NPC_CRE_000008` | 0 / 90 | Hải Tinh Phệ Hồn, Hải Tinh Phệ Hồn【Sổ Tay Ma Thú】 |
| `NPC_CRE_000008` | 41 / 0 | Hải Tinh Lấp Lánh 【Trấn Ma Tháp】 (Trấn Ma Tháp) |
| `NPC_CRE_000008` | 91 / 130 | Cát Hải Tinh (Thiên Lục Châu) |
| `NPC_CRE_000008` | 97 / 101 | Cầu Gai Sần Sùi |
| `NPC_CRE_000008` | 109 / 131 | Thạch Hải Tinh (Lê Dương Nam) |
| `NPC_CRE_000008` | 156 / 130 | Bá Vương Hải Tinh (Lê Dương Đảo), Hải Tinh Bềnh Bồng 【Phụ Quái Phi Hành lv65】, Hải Tinh Bềnh Bồng 【Sổ Tay Ma Thú】 |
| `NPC_CRE_000008` | 180 / 101 | Ngũ Giác Thạch |

## Mã Não Tinh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000017` | gốc | đủ tư thế (18 ảnh) | `ban-do-5/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000017` | -103 / 117 | Phỉ Thúy Hư Không 【Phụ Quái Phi Hành lv65】, Phỉ Thúy Hư Không 【Sổ Tay Ma Thú】, Phỉ Thúy Tinh (Lê Dương Đảo) |
| `NPC_CRE_000017` | -19 / 0 | Quái Vật Làm Loạn【Quái Vật Gia Tộc 50】 |
| `NPC_CRE_000017` | 0 / 0 | Bang Hung【Tiểu Quái Bang Hội 1】, Cận Vệ【Tiểu Quái 2 Sự Kiện Lễ Lao Động】, Lâu La 【Tiểu Quái Niên Thú 1】, Lâu La【Tiểu Quái Gia Tộc 1】, NPC Tinh Linh Nước (?), Quái Vật Làm Loạn【Quái Nhiệm Vụ Bang Hội 50】, Thủy Lam Bọt Lâu La, Tiểu Thủy Bào, Tinh Linh Nước, Tinh Linh Nước【Ngày Môi Trường】 |
| `NPC_CRE_000017` | 39 / 0 | Thủy Bào Đạo Tặc, Thủy Bào Làm Loạn, Thủy Lam Bọt (Lê Dương Bắc) |
| `NPC_CRE_000017` | 132 / 173 | Bọt Thủy Tinh, Bọt Thủy Tinh【Sổ Tay Ma Thú】 |
| `NPC_CRE_000017` | 180 / 111 | Mã Não Tinh (Lê Dương Thôn), Nô Bọc Hỗn Loạn  【Phụ Quái Phi Hành lv75】, Nô Bọc Hỗn Loạn【Sổ Tay Ma Thú】 |

## Mammon

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001090` | gốc | đủ tư thế (18 ảnh) | `ban-do-5/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001090` | 0 / 0 | Mammon (Lê Dương Thôn) |
| `NPC_CRE_001090` | 12 / 0 | Tinh Hoả Long |

## Lan Lan

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000016` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-5/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000016` | 0 / 0 | NPC A Linh (Ngọc Phong Lâm), NPC Cậu Bé Thôn Làng (Đông Huyền Thành), NPC Lan Lan (Lê Dương Thôn), NPC Nhân Viên Ngân Hàng (Đông Huyền Thành), NPC Tiệm Trang Bị Lisa (Tinh Linh Thành), NPC Tiểu Hoa (Lê Dương Bắc), NPC Tiểu Phương (Đông Huyền Thành) |
| `NPC_FUNC_000016` | 0 / 89 | NPC Michi Lạc Đường (Mị Hoặc Lâm) |
| `NPC_FUNC_000016` | 153 / 108 | NPC Hoar (Thánh Ước Địa) |

## Thủy Tinh Bào

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100017` | dùng lại | chỉ đứng thở (3 ảnh) | `ban-do-5/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100017` | 0 / 0 | NPC Lâu La Hắc Lĩnh (?) |
| `NPC_FUNC_100017` | 132 / 173 | NPC Thủy Tinh Bào (lv55) (?), NPC Thủy Tinh Bào (lv56) (Lê Dương Thôn) |

## Gấu Bảo Thạch

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100025` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-5/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100025` | 0 / 0 | NPC Thảo Nguyên Gấu Vương (Tháp Khắc Nguyên), NPC Tiểu Hùng Ham Ăn (?), NPC Trị Liệu Sư (Ngọc Phong Lâm) |
| `NPC_FUNC_100025` | 180 / 0 | NPC Gấu Bảo Thạch (Lê Dương Thôn) |

## Bạch Tuộc Độc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000009` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000009` | -180 / 180 | Bạch Tuộc Độc (Lê Dương Nam), Lão Bạch Tuột |
| `NPC_CRE_000009` | -117 / 0 | Hải Tặc Vương 【Trấn Ma Tháp】 |
| `NPC_CRE_000009` | 0 / 0 | Bạch Tuộc Độc Lâu La, Bạch Tuộc Kịch Độc, Bang Hung【Tiểu Quái Bang Hội 4】, Lâu La 【Tiểu Quái Niên Thú 4】, Lâu La【Tiểu Quái Gia Tộc 4】 |
| `NPC_CRE_000009` | 70 / 0 | Ma Chương Song Sinh Quang Ám 【Trấn Ma Tháp】 |
| `NPC_CRE_000009` | 85 / 0 | Bạch Tuộc Nóng 【Trấn Ma Tháp】 (Trấn Ma Tháp) |

## Ốc Đội Trưởng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000013` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000013` | -140 / 101 | Ốc Đội Trưởng (Lê Dương Nam) |
| `NPC_CRE_000013` | -19 / 0 | Quái Vật Làm Loạn【Quái Vật Gia Tộc 60】 |
| `NPC_CRE_000013` | 0 / 0 | Quái Vật Làm Loạn【Quái Nhiệm Vụ Bang Hội 60】 |

## Gấu Siêu Mập

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000035` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000035` | -180 / 0 | Lâu La Phù Thủy |
| `NPC_CRE_000035` | 0 / 0 | Gấu Trúc (Trầm Thụy Lâm), Sa Trần Mục Sư |
| `NPC_CRE_000035` | 113 / 0 | Gấu Trúc Vương |
| `NPC_CRE_000035` | 180 / 96 | Gấu Siêu Mập 【BOSS Phi Hành lv65】, Gấu Siêu Mập【Sổ Tay Ma Thú】, NPC Gấu Siêu Mập (lv65) (Lê Dương Nam), NPC Siêu Nhân Gấu Trúc (lv100) (Linh Lan), Siêu Nhân Gấu Trúc, Siêu Nhân Gấu Trúc【Sổ Tay Ma Thú】 |

## Hoàng Tử Ếch

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001064` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001064` | 0 / 0 | Ếch Xanh Chiến Sĩ, Ếch Xanh Tiểu Ma【Tiểu Binh Ma Thần】, Ếch Xanh Tiểu Yêu, Quái Vật Giáng Sinh 【Quái Vật Giáng Sinh 4】, Thần Chết, Tiểu Quái Tết  【Quái Sự Kiện Tết 4】, Tiểu Yêu Bánh Kem4 |
| `NPC_CRE_001064` | 77 / 0 | Hoàng Tử Ếch (Lê Dương Nam) |
| `NPC_CRE_001064` | 91 / 0 | Kỵ Sĩ Ếch |
| `NPC_CRE_001064` | 174 / 0 | Ếch Xanh Medusa (Lê Dương Nam) |

## Beelzebub

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001093` | gốc | đủ tư thế (18 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001093` | -180 / 106 | Asmodeus (Hư Không Mạc) |
| `NPC_CRE_001093` | 0 / 0 | Beelzebub (Lê Dương Nam) |
| `NPC_CRE_001093` | 82 / 0 | Đinh Thủy Long |

## Pha Lê

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000034` | gốc | một ảnh | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000034` | 0 / 0 | NPC Khoáng Ngọc (Kỵ Bình Nguyên, Thiên Lục Châu), NPC Năng Lượng Bảo Thạch (?), NPC Pha Lê (Cổ Đạo, Lê Dương Nam, Phục Ma Cốc, Vân Lộc Sơn), NPC Pha Lê Ma Hóa (?) |

## Tượng Đá

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000047` | gốc | một ảnh | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000047` | 0 / 0 | NPC Càn (Vùng Đất Cạm Bẫy), NPC Cấn (Vùng Đất Cạm Bẫy), NPC Chấn (Vùng Đất Cạm Bẫy), NPC Khảm (Vùng Đất Cạm Bẫy), NPC Ly (Vùng Đất Cạm Bẫy), NPC Tượng Đá (Lê Dương Nam), NPC Tượng Người Thủ Hộ (Thiên Đường Thần Thánh) |

## Hải Tinh Hút Hồn

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100008` | dùng lại | chỉ đứng thở (3 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100008` | 180 / 28 | NPC Hải Tinh Hút Hồn (lv65) (Lê Dương Nam) |

## Ốc Đại Đội Trưởng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100011` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100011` | 0 / 0 | NPC Lâu La Hắc Lĩnh (?) |
| `NPC_FUNC_100011` | 180 / 0 | NPC Ốc Đại Đội Trưởng (Lê Dương Nam) |

## Thần Chết

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100064` | dùng lại | chỉ đứng thở (3 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100064` | 0 / 0 | NPC Chiến Sĩ Hắc Lĩnh (?), NPC Thần Chết (Lê Dương Nam) |

## Misalu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100066` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100066` | 180 / 0 | NPC Misalu (Lê Dương Nam) |

## Võ Sĩ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_300001` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_300001` | 0 / 0 | NPC Điều Tra Viên Kho Báu Sa Mạc (Hư Không Mạc), NPC Đội Nghiên Cứu (Tầng 4 Sự kiện Kho Báu Đại Mạc, Tầng 5 Sự kiện Kho Báu Đại Mạc), NPC Kho Sách Bàn Địa (Bàn Địa Tộc), NPC Nhà Nghiên Cứu (Tầng 2 Sự kiện Kho Báu Đại Mạc), NPC Nhà Thám Hiểm (Kỵ Bình Nguyên), NPC Thành Viên Đội Nghiên Cứu (Tầng 3 Sự kiện Kho Báu Đại Mạc), NPC Võ Sĩ (Lê Dương Nam) |

## Tiêu Khắc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_300009` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-6/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_300009` | 0 / 0 | NPC Chuyển Dịch Mark (Đông Huyền Thành), NPC Chuyển Dịch Terry (Trầm Thụy Lâm), NPC Tiêu Khắc (Lê Dương Nam) |

## Gấm Vóc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000038` | gốc | một ảnh | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000038` | 0 / 0 | NPC Gấm Vóc (Ngọc Phong Lâm, Quân Cổ Đạo, Vân Lộc Sơn), NPC Vải (Lê Dương Đảo, Quang Bình Nguyên, Thiên Lục Châu) |

## Thợ Làm Trúc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000045` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000045` | 0 / 0 | NPC Lão Âu (Vân Lộc Sơn), NPC Thợ Làm Trúc (Quân Cổ Đạo), NPC Y Tiên (Linh Lan) |

## Du Khách

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000053` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000053` | 0 / 0 | NPC Chủ Tiệm Pet (Tiên Lạp Thành), NPC Du Khách (Quân Cổ Đạo), NPC Thợ Nhuộm (Quyến Cố Thành) |

## Trúc Lâm Hiền Triết

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000061` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000061` | 0 / 0 | NPC Ảo Địa Ẩn Giả (Kỳ Thạch Địa), NPC Đạo Sư Luyện Sinh Mệnh (?), NPC Đạo Sư Tu Luyện Phòng Ngự Ma Pháp (?), NPC Đạo Sư Tu Luyện Phòng Ngự Vật Lý (?), NPC Đạo Sư Tu Luyện Tốc Độ (?), NPC Khảo Quan (?), NPC Khảo Quan Chuyên Gia (?), NPC Sứ Giả Dịch Chuyển Đại Mạc (Hư Không Mạc), NPC Sứ Giả Dịch Chuyển Lang Huyệt (Vân Lộc Sơn), NPC Sử Giả Mở Phụ Bản (Tiên Lạp Thành), NPC Sứ Giả Quản Lý Phụ Bản (Tiên Lạp Thành), NPC Thủ Cốc Nhân (Cổ Đạo), NPC Trúc Lâm Hiền Triết (Quân Cổ Đạo) |
| `NPC_FUNC_000061` | 0 / 55 | Hiền Triết Trúc Lâm, Phân Thân Hiền Triết |

## Trúc Lâm Tiên Tử

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000064` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000064` | 0 / 0 | NPC Trúc Lâm Tiên Tử (Quân Cổ Đạo) |
| `NPC_FUNC_000064` | 180 / 96 | NPC Briget (Không Gian Tĩnh Mịch) |

## Trúc Lâm Mãnh Thú

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100079` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100079` | 0 / 0 | NPC Chiến Tướng Hắc Lĩnh (?), NPC Trúc Lâm Mãnh Thú (Quân Cổ Đạo) |

## Hồn Ma

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200018` | gốc | chỉ đứng thở (3 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200018` | 0 / 0 | NPC Ám Dạ Ma Ảnh (?), NPC Địa Sát Ma Ảnh (?), NPC Hỏa Dực Ma Ảnh (?), NPC Hồn Ma (Quân Cổ Đạo), NPC Phong Hồn Ma Ảnh (?), NPC Quang Diêu Ma Ảnh (?), NPC Thần Tướng (?), NPC Thủy Nguyệt Ma Ảnh (?) |
| `NPC_FUNC_200018` | 180 / 96 | NPC A Tây (Tháp Trí Tuệ) |

## Búp Bê Đầu To

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001075` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001075` | 0 / 0 | Búp Bê Đầu To (Quân Cổ Đạo), Ếch Sen Chiến Sĩ, NPC Bảo Bảo Lạc Đường (Đông Huyền Thành), NPC Đồng Đồng (Anh Vũ Cảnh), NPC Tiệm Vật Phẩm Nhiệm Vụ (Tiên Lạp Thành) |
| `NPC_CRE_001075` | 151 / 0 | Búp Bê Máy (Quân Cổ Đạo) |

## Trúc Yêu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001081` | gốc | đủ tư thế (18 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001081` | -165 / 96 | Yêu Quái Ẩn Trúc, Yêu Quái Ẩn Trúc【Sổ Tay Ma Thú】 |
| `NPC_CRE_001081` | 0 / 0 | Quái Vật Giáng Sinh 【Quái Vật Giáng Sinh 6】, Tiểu Quái Tết  【Quái Sự Kiện Tết 6】, Tiểu Yêu Bánh Kem6, Trúc Tinh |
| `NPC_CRE_001081` | 1 / 0 | Thanh Trúc Tiểu Ma【Tiểu Binh Ma Thần】, Thanh Trúc Tiểu Yêu 【Yêu Vương Viễn Cổ】, Tiểu Quái Ẩn Trúc, Tiểu Quái Ẩn Trúc【Sổ Tay Ma Thú】, Trúc Yêu (Quân Cổ Đạo) |
| `NPC_CRE_001081` | 180 / 96 | NPC Yêu Quái Ẩn Trúc (lv90) (Quân Cổ Đạo) |

## Cây Nắp Ấm

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001082` | gốc | đủ tư thế, trước và sau (20 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001082` | 0 / 100 | Cây Nắp Ấm (Quân Cổ Đạo), Nắp Ấm Tinh, Nắp Ấm Tinh【Sổ Tay Ma Thú】 |
| `NPC_CRE_001082` | 71 / 0 | Thảo Tinh Linh 【Lục Tiên Cảnh】 (Tầng 3 Lục Tiên Cảnh, Tầng 4 Lục Tiên Cảnh) |

## Thần Chết (lv95)

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001129` | gốc | đủ tư thế (18 ảnh) | `ban-do-7/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001129` | -40 / 94 | Thân Tín Của Phù Thủy |
| `NPC_CRE_001129` | 0 / 0 | Bang Hung【Tiểu Quái Bang Hội 7】, Lâu La 【Tiểu Quái Niên Thú 7】, Lâu La 【Tiểu Quái Sự Kiện Bắt Cua 2】, Phù Thủy Đen (Tử Tức Đảo), Tiểu Cương Thi Ham Tiền |
| `NPC_CRE_001129` | 0 / 100 | Đồng Bọn Kẻ Xâm Lược【Quái x2 Điểm Thưởng Võ Đài Đô |
| `NPC_CRE_001129` | 180 / 96 | NPC Thần Chết (lv95) (Quân Cổ Đạo), Thần Chết 【BOSS Phi Hành lv95】, Thần Chết 【Sổ Tay Ma Thú】 |

## Thực Thần

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000027` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-8/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000027` | 0 / 0 | NPC Thực Thần (Tháp Khắc Nguyên) |

## Rink

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000033` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-8/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000033` | 0 / 0 | NPC Lính Tuần Tra (Kỵ Bình Nguyên), NPC Người Tìm Nước (Cổ Đạo), NPC Rink (Tháp Khắc Nguyên), Rink Kẻ Phục Thù |

## Cột Totem Sói

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000046` | gốc hoặc đổi từ dáng đã vẽ | một ảnh | `ban-do-8/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000046` | 0 / 0 | NPC Cột Totem Sói (Tháp Khắc Nguyên), NPC Totem Địa Cận Vệ (?), NPC Totem Hỏa Cận Vệ (?), NPC Totem Linh Phong (?), NPC Totem Linh Phong 2 (?), NPC Totem Linh Phong 3 (?), NPC Totem Linh Phong 4 (?), NPC Totem Linh Phong 5 (?), NPC Totem Phong Cận Vệ (?), NPC Totem Quang Cận Vệ (?), NPC Totem Thủy Cận Vệ (?) |
| `NPC_FUNC_000046` | 36 / 0 | NPC Thần Di Tích (Cổ Thành) |

## Thủ Vệ Sói Mẹ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000023` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-8/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000023` | -161 / 134 | Tư Tế Tộc Sói |
| `NPC_CRE_000023` | -152 / 93 | Lang Nhân Béo |
| `NPC_CRE_000023` | -117 / 0 | Sói Vui Vẻ 【Trấn Ma Tháp】 |
| `NPC_CRE_000023` | -90 / 0 | Hộ Vệ Tim Sói 【Trấn Ma Tháp】 (Trấn Ma Tháp) |
| `NPC_CRE_000023` | -89 / 134 | Dũng Sĩ Sói |
| `NPC_CRE_000023` | -34 / 134 | Tiểu Tốt Sói |
| `NPC_CRE_000023` | -23 / 105 | Sói Tể Nhân |
| `NPC_CRE_000023` | 0 / 0 | Binh Lính Tộc Sói 【Lang Động】 (Tầng 1 Lang Huyệt Động, Tầng 2 Lang Huyệt Động, Tầng 3 Lang Huyệt Động, Tầng 4 Lang Huyệt Động), Bóng Của Sói 【Lang Động】, Linh Hồn Sói 【Lang Động】, Sói Yêu Quái 【Lang Động】, Thị Vệ Totem 【Lang Động】 |
| `NPC_CRE_000023` | 0 / 106 | Chiến Thần Sói, Chiến Thần Sói【Sổ Tay Ma Thú】, Tướng Lĩnh Sói (Kỵ Bình Nguyên) |
| `NPC_CRE_000023` | 86 / 120 | Thủ Vệ Sói Mẹ (Tháp Khắc Nguyên) |
| `NPC_CRE_000023` | 86 / 134 | Tù Trưởng Tộc Sói |
| `NPC_CRE_000023` | 101 / 0 | Sói Tinh Giáng Sinh【Quái Giáng Sinh】 |
| `NPC_CRE_000023` | 180 / 0 | Chiến Sĩ Sói (Kỵ Bình Nguyên) |

## Mẫu Dạ Xoa

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000024` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-8/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000024` | -104 / 104 | Sói Mẹ Hung Ác, Tuần Binh Sói Mẹ (Tháp Khắc Nguyên) |
| `NPC_CRE_000024` | 0 / 0 | Bà Ngoại Sói (Kỵ Bình Nguyên), Dạ Xoa Vương, Dạ Xoa Vương【Sổ Tay Ma Thú】, Mẫu Dạ Xoa (Tháp Khắc Nguyên), Sói Phù Thủy 【Lang Động】 |

## Tiệm Trang Bị Mary

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000003` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-9/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000003` | 0 / 0 | NPC Tiệm Thuốc Cammy (Ký Ức Tinh Linh Thành, Tinh Linh Thành), NPC Tiệm Trang Bị Mary (Đông Huyền Thành), NPC Tiệm Trang Bị Ran (Bàng Bối Thành) |

## Tộc Trưởng Bối Tư

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000015` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-9/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000015` | 0 / 0 | NPC Sứ Giải Chuyển Dịch Đấu Trường (Đấu Trường Tranh Bá), NPC Tộc Trưởng Bối Tư (Đông Huyền Thành) |

## Tiến Sĩ Ultra

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000020` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-9/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000020` | 0 / 0 | NPC Đại Sư Chụp Ảnh (Đấu Trường Tranh Bá), NPC Tiến Sĩ Harry (Kỵ Bình Nguyên), NPC Tiến Sĩ Ultra (Đông Huyền Thành), NPC Tiến Sĩ Uttra (Đông Huyền Thành) |

## Anh Béo

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000023` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-9/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000023` | 0 / 0 | NPC Anh Béo (Đông Huyền Thành) |
| `NPC_FUNC_000023` | 180 / 0 | NPC Khảo Quan Gian Lận (Tầng 3 Lục Tiên Cảnh) |

## Nhận Nhiệm Vụ Treo Thưởng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000041` | gốc hoặc đổi từ dáng đã vẽ | một ảnh | `ban-do-9/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000041` | 0 / 0 | NPC Nhận Nhiệm Vụ Treo Thưởng (Đông Huyền Thành, Tinh Linh Thành) |

## Ô Sự Kiện Thất Tịch

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000195` | gốc hoặc đổi từ dáng đã vẽ | một ảnh | `ban-do-9/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000195` | 0 / 0 | NPC Cột Tình Nhân (Đông Huyền Thành), NPC Ô Sự Kiện Thất Tịch (Đông Huyền Thành) |

## Túc Cầu Tiên Sinh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_400024` | gốc hoặc đổi từ dáng đã vẽ | 6 ảnh | `ban-do-9/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_400024` | 0 / 0 | NPC Sứ Giả Sự Kiện WorldCup (Đông Huyền Thành), NPC Túc Cầu Tiên Sinh (Đông Huyền Thành) |

## Ác Linh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001059` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-9/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001059` | -180 / 0 | Nguyên Tố Xanh (Không Gian Ma Chiến, Tầng 2 Không Gian Đa Chiều) |
| `NPC_CRE_001059` | -153 / 56 | Ma Tâm【BOSS 3 Chuyển Sinh】 |
| `NPC_CRE_001059` | -134 / 0 | Ma Ảo Giác, Tiểu Yêu Ảo Mộng, Tiểu Yêu Ảo Mộng【Sổ Tay Ma Thú】 |
| `NPC_CRE_001059` | -133 / 138 | Quang【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 5】, Tơ Phiền Não【Quái Sự Kiện Tết Thiếu Nhi】 |
| `NPC_CRE_001059` | -130 / 0 | Nguyên Tố Tím (Không Gian Ma Chiến, Tầng 2 Không Gian Đa Chiều) |
| `NPC_CRE_001059` | -64 / 100 | Địa【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 4】 |
| `NPC_CRE_001059` | -19 / 0 | Ma Thần Giả Mạo |
| `NPC_CRE_001059` | -14 / 27 | Ám【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 6】 |
| `NPC_CRE_001059` | 0 / 0 |  Diễn Viên [Đặc Biệt],  Diễn Viên [Ngây Thơ], 72 Cột Ma Thần, 72 Cột Ma Thần【Sổ Tay Ma Thú】, 72 Trụ Ma Thần【Tiểu Quái Solomon 1 Kiếp Nạn Vô Ưu】, 72 Trụ Ma Thần【Tiểu Quái Solomon 2 Kiếp Nạn Vô Ưu】, 72 Trụ Ma Thần【Tiểu Quái Solomon 3 Kiếp Nạn Vô Ưu】, 72 Trụ Ma Thần【Tiểu Quái Solomon 4 Kiếp Nạn Vô Ưu】, 72 Trụ Ma Thần【Tiểu Quái Solomon 5 Kiếp Nạn Vô Ưu】, 72 Trụ Ma Thần【Tiểu Quái Solomon 6 Kiếp Nạn Vô Ưu】, 72 Trụ Ma Thần【Tiểu Quái Solomon 7 Kiếp Nạn Vô Ưu】, 72 Trụ Ma Thần【Tiểu Quái Solomon 8 Kiếp Nạn Vô Ưu】, 72 Trụ Ma Thần【Tiểu Quái Solomon 9 Kiếp Nạn Vô Ưu】, Ác Linh【0】, Ác Linh【Khiêu Chiến1】, Ác Linh【Khiêu Chiến2】, Ác Linh【Khiêu Chiến3】, Ảo Tượng Không Gian【BOSS Tầng 1】, Bạo Hồn, Chấn Hồn, Chiến Thần, Chiến Thần【Sổ Tay Ma Thú】, Cuồng Hồn, Hàn Phong Hữu Vương, Hàn Phong Tả Vương, Hàn Phong Trung Vương, Hỏa Tinh Tử, Lâu La Phá Phách, Long Hồn, Ly Hồn, Ma Thần, Ma Thần【Sổ Tay Ma Thú】, Ngạo Hồn, Nguyên Tố Vàng (Không Gian Ma Chiến, Tầng 2 Không Gian Đa Chiều), NPC Ác Linh (Đông Huyền Thành), NPC Hàn Phong Tam Đại Vương (?), NPC Khách Quý Khảo Hạch Cao Cấp (?), Sâu Lười【Đại Quái Sự Kiện Lễ Lao Động】, Sâu Lười【Tiểu Quái 1 Sự Kiện Lễ Lao Động】, Sâu Mê Ngủ【Tiểu Quái 1 Sự Kiện Lễ Lao Động】, Tà Thần, Tà Thần【Sổ Tay Ma Thú】, Tái Sinh Ma Sứ, Tinh Hồn, Trợ Lý Ảo Ảnh, Trợ Lý Dẫn Chương Trình, Tử Thần, Tử Thần【Sổ Tay Ma Thú】, Viêm Ma Vệ |
| `NPC_CRE_001059` | 0 / 100 | Hỏa【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 2】 |
| `NPC_CRE_001059` | 36 / 0 | NPC Sâu Lười (?) |
| `NPC_CRE_001059` | 80 / 98 | NPC Rác Bừa Bãi (?), NPC Sâu Mê Ngủ (?) |
| `NPC_CRE_001059` | 84 / 0 | Nguyên Tố Lục (Không Gian Ma Chiến, Tầng 2 Không Gian Đa Chiều) |
| `NPC_CRE_001059` | 94 / 0 | Ác Thần, Ác Thần【Sổ Tay Ma Thú】 |
| `NPC_CRE_001059` | 98 / 100 | Phong【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 1】 |
| `NPC_CRE_001059` | 117 / 0 | Thần Oss 【Boss Phụ Tuyến】 |
| `NPC_CRE_001059` | 131 / 0 | Ác Mộng Vương |
| `NPC_CRE_001059` | 180 / 90 | Lục Dị Linh Hỏa |
| `NPC_CRE_001059` | 180 / 96 | Tiểu Yêu Minh Hỏa 【Hoàng Hôn Trừ Ma】 |
| `NPC_CRE_001059` | 180 / 100 | Thủy【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 3】 |
| `NPC_CRE_001059` | 180 / 102 | Thần Phách |

## Tiệm Trang Sức Văn Văn

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000004` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-10/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000004` | 0 / 0 | NPC Tiệm Trang Sức Văn Văn (Tinh Linh Thành) |

## Tiên Tử Trị Liệu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100032` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-10/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100032` | 0 / 0 | NPC Hấp Huyết Hoa Yêu (lv40) (Anh Vũ Cảnh), NPC Nữ Vương Hoa Yêu (Anh Vũ Cảnh, Ký Ức Tinh Linh Thành), NPC Tiên Tử Trị Liệu (Tinh Linh Thành), NPC Vệ Sĩ TM (?) |

## Tinh Anh Linh Vũ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200027` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-11/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200027` | 0 / 0 | NPC Đệ Tử Liêu Vân Trốn Học (?), NPC Phản Đồ Gia Tộc (?), NPC Tinh Anh Linh Vũ (Linh Vũ Tộc) |

## Tộc Trưởng Linh Vũ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200030` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-11/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200030` | 0 / 0 | NPC Tộc Trưởng Linh Vũ (Linh Vũ Tộc) |

## Kho Sách Linh Vũ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_300008` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-11/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_300008` | 0 / 0 | NPC Kho Sách Linh Vũ (Linh Vũ Tộc), NPC Người Qua Đường Ron (Kỵ Bình Nguyên) |

## Đại Tỷ Liêu Vân

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_200030` | gốc hoặc đổi từ dáng đã vẽ | 32 ảnh | `ban-do-11/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_200030` | 0 / 0 | Đại Tỷ Liêu Vân, Lucan【Quái Chính1-1 Hàng Lang Vô Tận AI3】, NPC Đại Tỷ Liêu Vân (Linh Vũ Tộc), NPC Phong Ấn Thủ Vệ - Tím (?), Phong Ấn Thủ Vệ - Tím, Thủ Hộ Xử Nữ【Tiểu Quái 2 Cung Xử Nữ】, Thủ Hộ Xử Nữ【Tiểu Quái Cung Xử Nữ】, Xử Nữ |

## Tộc Trưởng Bàn Địa

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200029` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-12/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200029` | 0 / 0 | NPC Đệ Tử Bàn Địa Trốn Học (?), NPC Phản Đồ Gia Tộc (?), NPC Tinh Anh Bàn Địa (Bàn Địa Tộc), NPC Tộc Trưởng Bàn Địa (Bàn Địa Tộc) |

## Đại Ca Bàn Địa

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_200029` | gốc hoặc đổi từ dáng đã vẽ | 32 ảnh | `ban-do-12/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_200029` | -20 / 130 | Tinh Anh Bàn Địa |
| `NPC_CRE_200029` | 0 / 0 | Đại Ca Bàn Địa, Đệ Tử Bàn Địa Trốn Học, Lucan【Quái Chính3-2 Hàng Lang Vô Tận AI3】, NPC Đại Ca Bàn Địa (Bàn Địa Tộc), Phản Đồ Gia Tộc 【Bàn Địa】, Sư Tử |
| `NPC_CRE_200029` | 0 / 100 | Học Viên Tinh Nhuệ Bàn Địa |
| `NPC_CRE_200029` | 2 / 52 | Đệ Tử Trưởng Lão Bàn Địa, Khảo Quan Bàn Địa, Khảo Quan Bàn Địa Đặc Cấp, Khảo Quan Chuyên Gia Bàn Địa, Khảo Quan Đấu Trường Bàn Địa, Khảo Quan Tông Sư Bàn Địa, Trưởng Lão Bàn Địa, Tùy Tùng Trưởng Lão Bàn Địa |

## Đạo Sư Liêu Vân

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000012` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-13/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000012` | 0 / 0 | NPC Đạo Sư Liêu Vân (Liêu Vân Tộc) |

## Kho Sách Liêu Vân

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_300006` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-13/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_300006` | 0 / 0 | NPC Kho Sách Liêu Vân (Liêu Vân Tộc) |
| `NPC_FUNC_300006` | 50 / 0 | NPC Ginny (Anh Vũ Cảnh) |

## Đại Tỷ Linh Vũ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_200024` | gốc hoặc đổi từ dáng đã vẽ | 32 ảnh | `ban-do-13/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_200024` | 0 / 0 | Đại Tỷ Linh Vũ, NPC Đại Tỷ Linh Vũ (Liêu Vân Tộc), Phong Ấn Thủ Vệ - Lục, Song Ngư, Weken【Quái Chính2-1 Hàng Lang Vô Tận AI3】 |

## Cương Thi Vương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100028` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-14/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100028` | 0 / 0 | NPC Cương Thi Vương (Hư Không Mạc), NPC Tiểu Quỷ Đương Gia (?), NPC Vua Cương Thi (?) |

## Thủ Hoang Nhân

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200034` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-14/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200034` | 0 / 0 | NPC Đệ Tử Linh Vũ Trốn Học (?), NPC Phản Đồ Gia Tộc (?), NPC Thủ Hoang Nhân (Hư Không Mạc), NPC Thủ Hoang Nhân Tầng 1 (Tầng 1 Kho Báu Đại Mạc), NPC Thủ Hoang Nhân Tầng 2 (Tầng 2 Kho Báu Đại Mạc), NPC Tiểu Ba (Anh Vũ Cảnh), NPC Tinh Anh Liêu Vân (Liêu Vân Tộc), NPC Tộc Trưởng Liêu Vân (Liêu Vân Tộc) |

## U Hồn Ma Nữ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000026` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-14/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000026` | -180 / 67 | Thân Tín Nhiếp Hồn Quái |
| `NPC_CRE_000026` | -92 / 107 | U Hồn Làm Loạn |
| `NPC_CRE_000026` | 0 / 0 | Hài Nhi Chết Khô 【Phụ Quái Phi Hành lv70】, Hài Nhi Chết Khô【Sổ Tay Ma Thú】, Hoa Yêu Tà Ác, Ma Nữ Chiến Sĩ, Nhóc Tiểu Quỷ, NPC Hoa Yêu Tà Ác (?), Nữ Sắc Quỷ, Nữ Yêu, Nữ Yêu Ngàn Năm, Oan Hồn, Oán Linh, U Hồn Ma Nữ (Hư Không Mạc) |
| `NPC_CRE_000026` | 0 / 118 | Quỷ Điệp Phu Nhân |
| `NPC_CRE_000026` | 180 / 0 | NPC Oan Hồn (?) |

## Tiểu Cương Thi

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000027` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-14/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000027` | -19 / 0 | Lính Quỷ 【Quái 1 Sự Kiện Vong Hồn】 |
| `NPC_CRE_000027` | 0 / 0 | Ác Hồn, Ấu Cương Thi (Hư Không Mạc), Chướng Thi Vương, Cương Thi, NPC Cương Thi R (?), NPC Cương Thi W (?), NPC Tiểu Quỷ (?), NPC Tiểu Quỷ Bảo Bảo (?), Tham Tài Quỷ, Tiểu Cương Thi (Hư Không Mạc), Tiểu Cương Thi【Phụ Bản Vu Lan 1】, Tiểu Cương Thi【Phụ Bản Vu Lan 2】, Tiểu Cương Thi【Phụ Bản Vu Lan 3】, Tiểu Quỷ |
| `NPC_CRE_000027` | 180 / 0 | NPC Tiểu Cương Thi (Tầng 1 Sào Huyệt Cương Thi, Tầng 2 Sào Huyệt Cương Thi, Tầng 3 Sào Huyệt Cương Thi) |
| `NPC_CRE_000027` | 180 / 28 | NPC Cương Thi (?) |

## Khổng Lồ Sa Mạc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000029` | gốc hoặc đổi từ dáng đã vẽ | 22 ảnh | `ban-do-14/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000029` | -117 / 0 | Thiên Vương Vương 【Trấn Ma Tháp】 |
| `NPC_CRE_000029` | -99 / 89 | Cự Nhân Ma, Cự Nhân Ma【Sổ Tay Ma Thú】 |
| `NPC_CRE_000029` | -89 / 0 | Vân Thiên Đạo Tặc |
| `NPC_CRE_000029` | -82 / 55 | Khổng Lồ Kaos |
| `NPC_CRE_000029` | 48 / 122 | Khổng Lồ Sa Mạc (Hư Không Mạc) |
| `NPC_CRE_000029` | 80 / 0 | BOSS Test |
| `NPC_CRE_000029` | 82 / 0 | Khổng Lồ Vân Thiên (Thiên Lục Châu) |
| `NPC_CRE_000029` | 86 / 110 | Ma Thần Thị Vệ |
| `NPC_CRE_000029` | 94 / 116 | Cự Nhân Hộ Vệ |

## Ma Vương Bát Giác

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100006` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-15/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100006` | 0 / 0 | NPC Ma Vương Bát Giác (lv20) (Lê Dương Bắc) |

## Alumo

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100010` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-15/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100010` | 0 / 0 | NPC Alumo (Lê Dương Bắc) |

## Tiểu Hải Tinh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000007` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-15/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000007` | 130 / 106 | Tiểu Hải Tinh (Lê Dương Bắc), Tiểu Tiểu Hải Tinh |

## Ốc Tiểu Binh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000011` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-15/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000011` | 0 / 0 | Ốc Canh Cửa, Ốc Lâu La |
| `NPC_CRE_000011` | 180 / 0 | Ốc Tiểu Binh (Lê Dương Bắc), Tiểu Binh Ốc Vương |

## Người Bắt Ong

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000062` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-16/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000062` | 0 / 0 | NPC Người Bắt Ong (Ngọc Phong Lâm) |

## Ong Cửu Ly Cực Độc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100068` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-16/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100068` | 0 / 0 | NPC Lâu La Hắc Lĩnh (?) |
| `NPC_FUNC_100068` | 109 / 100 | NPC Ong Cửu Ly Cực Độc (lv75) (Ngọc Phong Lâm) |

## Cây Xương Rồng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000003` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-16/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000003` | -138 / 100 | Xương Rồng Cực Độc (Tầng 1 Mê Huyễn Động) |
| `NPC_CRE_000003` | -13 / 0 | Cây Xương Rồng (Ngọc Phong Lâm), Pet Nữ Yêu 【Phụ Quái Phi Hành lv130】, Pet Nữ Yêu【Sổ Tay Ma Thú】 |

## Ong Cửu Li

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001068` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-16/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001068` | -180 / 101 | Cận Vệ Nữ Vương |
| `NPC_CRE_001068` | 0 / 0 | Ong Cửu Li (Ngọc Phong Lâm), Ong Độc, Ong Độc Quấy Phá 【Phụ Quái Phi Hành lv95】, Ong Độc Quấy Phá【Sổ Tay Ma Thú】, Ong Mật Lâu La |
| `NPC_CRE_001068` | 66 / 0 | NPC Đom Đóm Háu Ăn (?) |
| `NPC_CRE_001068` | 69 / 0 | NPC Đom Đóm Ham Chơi (?) |
| `NPC_CRE_001068` | 80 / 98 | NPC Ong Mật Lười Nhác (?) |
| `NPC_CRE_001068` | 109 / 100 | Ong Cửu Li Kịch Độc, Ong Cửu Li Kịch Độc【Sổ Tay Ma Thú】 |
| `NPC_CRE_001068` | 180 / 0 | Ong Cực Độc (Tầng 1 Không Gian Đa Chiều) |

## Hổ Ruồi

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001077` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-16/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001077` | 0 / 0 | Hồ Điệp Chiến Sĩ, Hổ Ruồi (Ngọc Phong Lâm), Nhện Độc 【Lang Động】 (Tầng 1 Lang Huyệt Động, Tầng 2 Lang Huyệt Động, Tầng 3 Lang Huyệt Động, Tầng 4 Lang Huyệt Động) |

## Yêu Bướm Mộng Ma

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001078` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-16/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001078` | 0 / 0 | Ám Quái Triệu Hồi【HLVTAI3 Quái Phụ 6-02】, Bươm Bướm【Thất Tịch Quái】, Hồ Điệp (Ngọc Phong Lâm), Hồ Điệp Tinh, NPC Côn Trùng Thần Bí (?) |
| `NPC_CRE_001078` | 47 / 70 | NPC Bướm Ngốc (?) |
| `NPC_CRE_001078` | 60 / 0 | NPC Bướm Hung Ác (?) |
| `NPC_CRE_001078` | 109 / 100 | NPC Yêu Bướm Mộng Ma (lv75) (Ngọc Phong Lâm) |
| `NPC_CRE_001078` | 110 / 100 | Yêu Bướm Mộng Ma  【BOSS Phi Hành lv75】, Yêu Bướm Mộng Ma【Sổ Tay Ma Thú】 |
| `NPC_CRE_001078` | 126 / 0 | Hồ Điệp Quang (Ngọc Phong Lâm) |
| `NPC_CRE_001078` | 156 / 130 | Bươm Bướm Quấy Phá 【Phụ Quái Phi Hành lv95】, Bươm Bướm Quấy Phá【Sổ Tay Ma Thú】 |

## Belphegor

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001092` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-16/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001092` | -168 / 86 | Belphegor (Băng Tuyết Nguyên, Ngọc Phong Lâm) |
| `NPC_CRE_001092` | -131 / 0 | Ẩn Phong Long |
| `NPC_CRE_001092` | 0 / 0 | Hỏa Long Vương, Samael (Cổ Đạo), Thủ Vệ Rồng Đỏ |

## Phong Điệp Cuồng Vũ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_200016` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-16/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_200016` | -165 / 100 | Phù Thủy Tà Ác 【Lục Tiên Cảnh】 |
| `NPC_CRE_200016` | -100 / 0 | Phù Thủy Phương Đông 【Lục Tiên Cảnh】 |
| `NPC_CRE_200016` | 0 / 0 | Cuồng Vũ Phong Điệp Cướp Xe Hoa, NPC Phong Điệp Cuồng Vũ (Ngọc Phong Lâm) |
| `NPC_CRE_200016` | 0 / 55 | Phong Điệp Cuồng Vũ |
| `NPC_CRE_200016` | 0 / 90 | Phù Thủy Hắc Ám 【Lục Tiên Cảnh】 (Tầng 1 Lục Tiên Cảnh, Tầng 2 Lục Tiên Cảnh) |
| `NPC_CRE_200016` | 0 / 93 | NPC Sứ Giả Dịch Chuyển Tiên Cảnh (Băng Tuyết Nguyên) |
| `NPC_CRE_200016` | 119 / 33 | NPC Phù Thủy Phương Nam (Tầng 5 Lục Tiên Cảnh) |
| `NPC_CRE_200016` | 180 / 0 | NPC Phù Thủy Phương Bắc (Tầng 1 Lục Tiên Cảnh), NPC Phù Thủy Phương Đông (Tầng 1 Lục Tiên Cảnh), NPC Thủ Lĩnh Phù Thủy (Tầng 5 Lục Tiên Cảnh) |
| `NPC_CRE_200016` | 180 / 86 | NPC Phù Thủy Tinh Linh (Tầng 4 Lục Tiên Cảnh) |
| `NPC_CRE_200016` | 180 / 100 | NPC Thủ Lĩnh Phù Thủy (Tầng 5 Lục Tiên Cảnh) |

## Quan Tuần Tra Lê Dương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000032` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-17/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000032` | 0 / 0 | NPC Chủ Tiệm Vũ Khí (Bàng Bối Thành), NPC Quan Tuần Tra Lê Dương (Lê Dương Đảo) |

## Ngư Dân Lão Kim

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000060` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-17/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000060` | 0 / 0 | NPC Cửa Hàng Thi Câu Cá (Nơi Thi Câu Cá), NPC Lão Ngư Dân (?), NPC Ngư Dân Lão Kim (Lê Dương Đảo), NPC Ngư Phu (Lê Dương Bắc), NPC Sứ Giả Thi Câu Cá (Đông Huyền Thành) |

## Ốc Giáo Quan

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100012` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-17/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100012` | 0 / 0 | NPC Ốc Giáo Quan (lv30) (Lê Dương Đảo) |

## Ốc Vương Ngàn Năm

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100013` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-17/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100013` | 100 / 0 | NPC Ốc Vương Ngàn Năm (Lê Dương Đảo) |

## Phản Quân Đại Tướng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100071` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-17/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100071` | 0 / 0 | NPC Chiến Sĩ Hắc Lĩnh (?), NPC Chủ Nhân Quả Hạch (?), NPC Chúa Nhếch Nhác (?), NPC Diêm Ma Fare (?), NPC Eustass (?), NPC Kar Xấu Xí (?), NPC Kẻ Phá Rừng (?), NPC Khu PVE Bạch Thành Lũy Cam (?), NPC Khu PVE Bạch Thành Lũy Lam (?), NPC Khu PVE Bạch Thành Lũy Lục (?), NPC Khu PVE Bạch Thành Lũy Tím (?), NPC Khu PVE Bạch Thành Lũy Trắng (?), NPC Khu PVE Lam Thành Lũy Cam (?), NPC Khu PVE Lam Thành Lũy Lam (?), NPC Khu PVE Lam Thành Lũy Lục (?), NPC Khu PVE Lam Thành Lũy Tím (?), NPC Khu PVE Lam Thành Lũy Trắng (?), NPC Khu PVE Lục Thành Lũy Cam (?), NPC Khu PVE Lục Thành Lũy Lam (?), NPC Khu PVE Lục Thành Lũy Lục (?), NPC Khu PVE Lục Thành Lũy Tím (?), NPC Khu PVE Lục Thành Lũy Trắng (?), NPC Khu PVE Tranh Thành Lũy Cam (?), NPC Khu PVE Tranh Thành Lũy Lam (?), NPC Khu PVE Tranh Thành Lũy Lục (?), NPC Khu PVE Tranh Thành Lũy Tím (?), NPC Khu PVE Tranh Thành Lũy Trắng (?), NPC Khu PVE Tử Thành Lũy Cam (?), NPC Khu PVE Tử Thành Lũy Lam (?), NPC Khu PVE Tử Thành Lũy Lục (?), NPC Khu PVE Tử Thành Lũy Tím (?), NPC Khu PVE Tử Thành Lũy Trắng (?), NPC Kinloss (?), NPC Phản Quân Đại Tướng (Anh Vũ Cảnh, Lê Dương Đảo, Thiên Lục Châu), NPC Thủ Hộ PVP (?), NPC Thủ Hộ PVP Lv110 (?), NPC Thủ Hộ PVP Lv130 (?), NPC Thủ Hộ PVP Lv150 (?), NPC Thủ Hộ PVP Lv70 (?), NPC Thủ Hộ PVP Lv90 (?) |

## Bạch Tuộc Xanh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000006` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-17/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000006` | -1 / 0 | Bạch Tuộc Lâu La, Bạch Tuộc Lục (Lê Dương Bắc), Bạch Tuột Bách Bảo |
| `NPC_CRE_000006` | 30 / 130 | Bạch Tuộc Làm Loạn, Bạch Tuộc Vương Lục (Lê Dương Bắc), Bát Giác Đạo Tặc, Ma Vương Bát Giác, Ma Vương Bát Giác【Sổ Tay Ma Thú】 |
| `NPC_CRE_000006` | 152 / 130 | Bạch Tuộc Xanh (Lê Dương Đảo), Bạch Tuột Kim Tiền |

## Ốc Tiểu Đội Trưởng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000012` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-17/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000012` | -117 / 0 | Tổng Tư Lệnh Tập Đoàn Ốc 【Trấn Ma Tháp】 |
| `NPC_CRE_000012` | -90 / 0 | Ốc Binh Đặc Chủng 【Trấn Ma Tháp】 (Trấn Ma Tháp) |
| `NPC_CRE_000012` | 0 / 0 | Ốc Giáo Quan, Ốc Giáo Quan【Sổ Tay Ma Thú】, Ốc Tiểu Đội Trưởng (Lê Dương Đảo), Ốc Vệ Sĩ (Lê Dương Đảo), Tướng Lĩnh Ốc Vương |

## Đảo Điếu Nam

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100044` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-18/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100044` | 0 / 0 | NPC Đảo Điếu Nam (Kỳ Thạch Địa), NPC Ôn Dịch Ma (Bàng Bối Thành), NPC Phi Ma (Mị Hoặc Lâm) |

## Di Dân Viễn Cổ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100046` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-18/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100046` | 0 / 0 | NPC Di Dân Viễn Cổ (Kỳ Thạch Địa), NPC Tín Sứ (Tầng 2 Mê Huyễn Động) |

## Viễn Cổ Thủ Hộ Thú

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000043` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-18/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000043` | -94 / 55 | Thú Hộ Vệ |
| `NPC_CRE_000043` | -71 / 55 | Viễn Cổ Thủ Hộ Thú |
| `NPC_CRE_000043` | 0 / 0 | Bò Cạp Độc 【Lang Động】 (Tầng 1 Lang Huyệt Động, Tầng 2 Lang Huyệt Động, Tầng 3 Lang Huyệt Động, Tầng 4 Lang Huyệt Động), Bò Cạp Tím (Kỳ Thạch Địa), Bò Cạp Tím Đạo Tặc, Bò Cạp Tím Tinh 【Lang Động】, NPC Viễn Cổ Thủ Hộ Thú (Kỳ Thạch Địa) |

## Tí Hon Đào Đất

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000046` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-18/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000046` | 0 / 55 | Người Đưa Tin |
| `NPC_CRE_000046` | 106 / 0 | Tí Hon Đào Đất (Kỳ Thạch Địa) |

## Bối Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000048` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-18/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000048` | -65 / 0 | Hám Địa Long |
| `NPC_CRE_000048` | -19 / 0 | Quái Vật Làm Loạn【Quái Vật Gia Tộc 80】 |
| `NPC_CRE_000048` | 0 / 0 | Ảo Tượng Không Gian【Tiểu Quái Tầng 1】, Bối Bối Long (Kỳ Thạch Địa), Bối Long (Kỳ Thạch Địa), Quái Vật Làm Loạn【Quái Nhiệm Vụ Bang Hội 80】, Thủ Vệ Diklah |

## Tên Tan Sương Mù

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001113` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-18/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001113` | -19 / 0 | Thổ Phỉ Phi Hành【Quái 2 Sự Kiện Quốc Khánh】 |
| `NPC_CRE_001113` | 0 / 0 | Điêu Linh Cung Thủ (Điêu Linh Thôn) |
| `NPC_CRE_001113` | 88 / 0 | NPC Thổ Phỉ Phi Hành (?) |
| `NPC_CRE_001113` | 180 / 0 | Tên Tan Sương Mù 【BOSS Phi Hành lv97】, Tên Tan Sương Mù【Sổ Tay Ma Thú】 |
| `NPC_CRE_001113` | 180 / 96 | NPC Tên Tan Sương Mù (lv97) (Kỳ Thạch Địa) |

## Thạch Cự Nhân

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_200002` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-18/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_200002` | 0 / 0 | NPC Thạch Cự Nhân (Kỳ Thạch Địa), Tượng Thủ Hộ |
| `NPC_CRE_200002` | 0 / 55 | Khổng Lồ Đá |
| `NPC_CRE_200002` | 33 / 0 | Test |

## Gấu Trúc Hồ Lô

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000034` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-19/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000034` | 0 / 0 | Bang Hung【Tiểu Quái Bang Hội 6】, Gấu Trúc Bánh Kem, Gấu Trúc Giáng Sinh, Gấu Trúc Hồ Lô (Linh Lan), Gấu Trúc Lâu La, Hồn Nữ Quỷ, Lâu La 【Tiểu Quái Niên Thú 6】, Lâu La 【Tiểu Quái Sự Kiện Bắt Cua 1】 |
| `NPC_CRE_000034` | 0 / 100 | Tùy Tùng Ma Điện【Tiểu Quái 1 Chu Ma Điện】 |
| `NPC_CRE_000034` | 106 / 0 | Gấu Trúc Kungfu (Linh Lan) |
| `NPC_CRE_000034` | 180 / 0 | Gấu Trúc Làm Loạn, Gấu Trúc Làm Loạn【Sổ Tay Ma Thú】 |

## Đại Sư Hổ Vô

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000049` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-19/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000049` | -180 / 94 | Hổ Vô Đại Sư 【BOSS Phi Hành lv105】, Hổ Vô Đại Sư 【Sổ Tay Ma Thú】 |
| `NPC_CRE_000049` | 0 / 0 | Nô Bộc Ảo Cảnh 【Cao】, Nô Bộc Ảo Cảnh 【Thấp】, Nô Bộc Ảo Cảnh 【Trung】 |
| `NPC_CRE_000049` | 43 / 0 | Bách Thảo Tinh, Bách Thảo Tinh【Sổ Tay Ma Thú】, Lan Thảo Tinh (Linh Lan) |
| `NPC_CRE_000049` | 180 / 96 | NPC Đại Sư Hổ Vô (lv105) (Linh Lan) |

## Kiến Miệng Rộng

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001089` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-19/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001089` | 0 / 0 | Kiến Miệng Rộng (Linh Lan) |

## Thái Cổ Ma Thần

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100088` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-20/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100088` | 0 / 0 | NPC Chiến Tướng Hắc Lĩnh (?), NPC Phủ Ma (?) |
| `NPC_FUNC_100088` | 55 / 108 | NPC Thái Cổ Ma Thần (Thánh Ước Địa) |

## Học Giả Tà Ma Budle

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200008` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-20/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200008` | 0 / 0 | NPC Học Giả Tà Ma Budle (Thánh Ước Địa), NPC Sứ Giả Tinh Linh Thủ Hộ (Tinh Linh Thành) |
| `NPC_FUNC_200008` | 180 / 96 | NPC Địa Tán Hành Giả (?) |

## Phù Thủy Thánh Ước

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001106` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-20/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001106` | -180 / 0 | Thị Tùng Tà Thần【VDRL5 VL】 |
| `NPC_CRE_001106` | -78 / 0 | Tiểu Yêu Thánh Ước, Tiểu Yêu Thánh Ước【Sổ Tay Ma Thú】 |
| `NPC_CRE_001106` | -15 / 0 | Sứ Giả Thánh Quang (Thánh Ước Địa) |
| `NPC_CRE_001106` | 0 / 0 | NPC Người Qua Đường Trấn Ma Tháp A (?) |
| `NPC_CRE_001106` | 5 / 0 | Uta【VDRL3Tiểu Quái】 |
| `NPC_CRE_001106` | 180 / 96 | NPC Phù Thủy Thánh Ước (lv125) (Thánh Ước Địa), Phù Thủy Thánh Ước, Phù Thủy Thánh Ước【Sổ Tay Ma Thú】 |

## Chim Ưng Cổ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001107` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-20/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001107` | 0 / 0 | Chim Ưng Cổ (Thánh Ước Địa), NPC Chim Khách Bị Thương (?) |

## Bạch Kim Thuẫn

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001108` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-20/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001108` | 0 / 0 | Bạch Kim Thuẫn (Thánh Ước Địa), Bảo Thạch Thuẫn【Tiểu Quái 2 Tết Nguyên Đán】, Mị Hoặc Đồng【Tiểu Quái Boss 2 Chuyển Sinh】, Tiín Đồ Mê Muội 【Phụ Quái Phi Hành lv97】, Tiín Đồ Mê Muội【Sổ Tay Ma Thú】 |
| `NPC_CRE_001108` | 180 / 180 | Ma Nh?n |

## Dực Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_200007` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-20/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_200007` | -92 / 107 | Rồng Làm Loạn |
| `NPC_CRE_200007` | -85 / 0 | Thủ Hộ Y |
| `NPC_CRE_200007` | -19 / 0 | Quái Vật Làm Loạn【Quái Vật Gia Tộc 110】 |
| `NPC_CRE_200007` | 0 / 0 | Ảo Tượng Không Gian【BOSS Tầng 3】, Dực Long (Thánh Ước Địa), Dực Long Chiến Sĩ (Mật Đạo 3), Long Phi Dực (Thánh Ước Địa), Quái Vật Làm Loạn【Quái Nhiệm Vụ Bang Hội 110】, Thôn Tính Chi Dực 【Sổ Tay Ma Thú】, Thôn Tính Cho Dực 【Phụ Quái Phi Hành lv140】, Thủ Vệ Rồng Xanh |
| `NPC_CRE_200007` | 92 / 108 | Evan |
| `NPC_CRE_200007` | 121 / 67 | Linh Hồn Tà Ác |
| `NPC_CRE_200007` | 180 / 0 | Thần Hắc Ám【Boss 1 Chuyển Sinh】 |

## Hỏa Ma Vương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200019` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-21/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200019` | 0 / 0 | NPC Cuồng Ma Liệt Diễm (?), NPC Điêu Khắc Không Gian Loại 1 (?), NPC Điêu Khắc Không Gian Loại 2 (?), NPC Điêu Khắc Không Gian Loại 3 (?), NPC Điêu Khắc Không Gian Loại 4 (?), NPC Điêu Khắc Không Gian Loại 5 (?), NPC Điêu Khắc Không Gian Loại 6 (?), NPC Hỏa Ma Vương (Chỉ Phong Cốc), NPC Lĩnh Chủ Cổ Diệm (Cổ Thành), NPC Thượng Cổ Ma Thần (?), NPC Viêm Ma Tử (?) |
| `NPC_FUNC_200019` | 74 / 131 | NPC Lửa Tà Ma (Thần Di Cảnh) |

## Pháp Khí Apollo

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000047` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-21/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000047` | -180 / 0 | Pháp Khí Apollo 【BOSS Phi Hành lv100】, Pháp Khí Apollo【Sổ Tay Ma Thú】 |
| `NPC_CRE_000047` | -180 / 96 | Cự Ma Ảo Thạch, Cự Ma Ảo Thạch【Sổ Tay Ma Thú】 |
| `NPC_CRE_000047` | -94 / 55 | Dung Nham Cầu, Ma Nham Bạo Liệt【Sự Kiện Ma Binh Giáng Thế】, Pháo Tập Ma Nham【Ưu Hóa Sự Kiện Ma Binh】, Tạc Đạn, Tạc Đạn【Sổ Tay Ma Thú】 |
| `NPC_CRE_000047` | 0 / 0 | Hỏa Diệm Vương, Thái Dương Tiểu Ma【Tiểu Binh Ma Thần】, Tiểu Thái Dương (Kỳ Thạch Địa), Tiểu Thái Dương Chiến Sĩ (Mật Đạo 3), Tiểu Yêu Thái Dương 【Yêu Vương Viễn Cổ】 |
| `NPC_CRE_000047` | 1 / 0 | Tiểu Quái Bàn Thạch, Tiểu Quái Bàn Thạch【Sổ Tay Ma Thú】 |
| `NPC_CRE_000047` | 180 / 96 | NPC Cự Ma Ảo Thạch (lv95) (Kỳ Thạch Địa), NPC Pháp Khí Apollo (lv100) (Chỉ Phong Cốc) |

## Sư Tử Khổng Lồ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000052` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-21/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000052` | 0 / 0 | Sư Tử Khổng Lồ (Chỉ Phong Cốc), Thú Sư, Thú Sư【Sổ Tay Ma Thú】 |
| `NPC_CRE_000052` | 90 / 0 | Sư Tử Lục Châu 【Lục Tiên Cảnh】 (Tầng 4 Lục Tiên Cảnh, Tầng 5 Lục Tiên Cảnh) |
| `NPC_CRE_000052` | 90 / 47 | Sư Tử Vương Lục Châu 【Lục Tiên Cảnh】 |

## Ma Cát Chỉ Phong

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000053` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-21/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000053` | -180 / 0 | Tiểu Tiểu Ma Cát (Tầng 1 Không Gian Đa Chiều) |
| `NPC_CRE_000053` | 0 / 0 | Ác Ma Tàng Hình, Ái【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 7】, Bang Hung【Tiểu Quái Bang Hội 9】, Cận Vệ【Tiểu Quái 1 Sự Kiện Lễ Lao Động】, Cự Ma Nha Trảo【Phụ Quái Phi Hành lv145】, Cự Ma Nha Trảo【Sổ Tay Ma Thú】, Lâu La 【Tiểu Quái Niên Thú 9】, Lâu La【Tiểu Quái Gia Tộc 9】, Ma Cát (Chỉ Phong Cốc), Ma Cát Tiểu Ma【Tiểu Binh Ma Thần】, Ma Vương Cát (Chỉ Phong Cốc), Quái Vật Giáng Sinh 【Quái Vật Giáng Sinh 5】, Thảo Phạt 【Phụ Quái lv 120】, Thảo Phạt【Sổ Tay Ma Thú】, Tiểu Ma Cát 【Yêu Vương Viễn Cổ】, Tiểu Quái Tết  【Quái Sự Kiện Tết 5】, Tiểu Yêu Bánh Kem5, Yêu Quái Cát Bụi 【Tết Trồng Cây】 |
| `NPC_CRE_000053` | 1 / 0 | Tiểu Ma Phệ Phong, Tiểu Ma Phệ Phong【Sổ Tay Ma Thú】 |
| `NPC_CRE_000053` | 83 / 96 | Ma Cát Chỉ Phong, Ma Cát Chỉ Phong【Sổ Tay Ma Thú】 |
| `NPC_CRE_000053` | 180 / 90 | Ma Linh Tử |
| `NPC_CRE_000053` | 180 / 96 | NPC Ma Cát Chỉ Phong (lv97) (Chỉ Phong Cốc) |

## Xương Rồng Tinh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000054` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-21/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000054` | -72 / 0 | Xương Rồng Ma |
| `NPC_CRE_000054` | 0 / 0 | Quái Vật Giáng Sinh 【Quái Vật Giáng Sinh 2】, Tiểu Đệ Kẻ Phá Hoại, Tiểu Quái Tết  【Quái Sự Kiện Tết 2】, Tiểu Yêu Bánh Kem2, Xương Rồng Tiểu Ma【Tiểu Binh Ma Thần】, Xương Rồng Tiểu Yêu 【Yêu Vương Viễn Cổ】, Xương Rồng Tinh (Chỉ Phong Cốc) |
| `NPC_CRE_000054` | 150 / 0 | Xương Rồng Tà Ác |

## Nham Quái

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000055` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-21/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000055` | 0 / 0 | Nham Quái (Chỉ Phong Cốc) |
| `NPC_CRE_000055` | 144 / 0 | Thạch Yêu, Thạch Yêu【Sổ Tay Ma Thú】 |

## Băng Nữ Vương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100040` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-22/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100040` | 0 / 0 | NPC Băng Nữ Vương (Tuyết Lâm), NPC Bạo Phong Chi Yên 1 (?) |

## Eva

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_300002` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-22/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_300002` | 0 / 0 | NPC Eva (Tuyết Lâm) |

## Mao Mao Cầu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000041` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-22/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000041` | -16 / 0 | Mao Mao Cầu (Tuyết Lâm), Quả Cầu Bách Bảo【Tiểu Quái 4 Tết Nguyên Đán】, Quả Cầu Năng Lượng 【Phụ Quái Phi Hànhlv125】, Quả Cầu Năng Lượng【Sổ Tay Ma Thú】 |
| `NPC_CRE_000041` | 0 / 0 | Lạc【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 9】, Mao Mao Cầu Chiến Sĩ (Mật Đạo 3) |

## Tuyết Vực Mai Yêu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000042` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-22/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000042` | 0 / 0 | Tuyết Vực Mai Yêu (Tuyết Lâm) |
| `NPC_CRE_000042` | 0 / 55 | Thị Nữ Nữ Vương |

## Linh Hồn

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100031` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100031` | 0 / 0 | NPC Chiến Tướng Hắc Lĩnh (?), NPC Linh Hồn Người Thợ (Tầng 1 Mê Huyễn Động), NPC Vong Hồn Lởn Vởn (?) |
| `NPC_FUNC_100031` | 17 / 0 | NPC Quỷ Bài Bạc (?) |
| `NPC_FUNC_100031` | 117 / 0 | NPC Hung Linh (?), NPC Thiên Niên Hung Linh (?) |
| `NPC_FUNC_100031` | 128 / 0 | NPC Linh Hồn (Phục Ma Cốc) |

## Phá Hoại Vương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100039` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100039` | 0 / 0 | NPC Bù Nhìn Phòng Ngự (?) |
| `NPC_FUNC_100039` | 0 / 96 | NPC Chiến Thần Băng Cung (lv85) (Tuyết Lâm) |
| `NPC_FUNC_100039` | 144 / 0 | NPC Phá Hoại Vương (Phục Ma Cốc) |

## Pháp Sư Ác Ma

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100051` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100051` | 0 / 0 | NPC Ảo Ma (?), NPC Pháp Sư Ác Ma (Phục Ma Cốc), NPC Thiên Diện Ma Vương (Kỳ Thạch Địa) |

## Phù Chú Vương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100057` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100057` | 0 / 0 | NPC Ác Quỷ (?), NPC Chiến Tướng Hắc Lĩnh (?) |
| `NPC_FUNC_100057` | 35 / 0 | NPC Lão Quái Bạch Cốt (?), NPC Ma Đói (?), NPC Quỷ Đói (?) |
| `NPC_FUNC_100057` | 112 / 0 | NPC Phù Chú Vương (Phục Ma Cốc) |
| `NPC_FUNC_100057` | 176 / 0 | NPC Ma Đói (?) |

## Ác Mộng Vương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100059` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100059` | 0 / 0 | NPC Chiến Thần (?), NPC Ma Thần (?), NPC Tà Thần (?), NPC Tử Thần (?) |
| `NPC_FUNC_100059` | 22 / 90 | NPC Linh Hồn Thất Lạc (Thần Di Cảnh) |
| `NPC_FUNC_100059` | 95 / 0 | NPC Ác Thần (?) |
| `NPC_FUNC_100059` | 128 / 0 | NPC Ác Mộng Vương (Phục Ma Cốc) |

## Phục Ma Chiến Thần

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100096` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100096` | 0 / 0 | NPC Chủ Nhân Mật Thất (?), NPC Kẻ Phá Hoại (?), NPC Lính Hộ Vệ (?), NPC Ma Chiến (?), NPC Ma Chiến【Nhiệm Vụ Chuyên Gia】 (Phục Ma Cốc), NPC Phục Ma Chiến Thần (Ký Ức Tinh Linh Thành, Phục Ma Cốc), NPC Thần Binh (?), NPC Tinh Anh Atula (?), NPC Tinh Anh Ma Chiến (?), NPC Yêu Ma Ngủ Say (?) |

## Hộ Cốc Thần Thú

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200020` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200020` | 0 / 0 | NPC Hộ Cốc Thần Thú (Phục Ma Cốc) |

## Tư Tế Ma Cốc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000051` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000051` | -125 / 0 | Tượng Ác Ma 【Boss Chính Tuyến】 |
| `NPC_CRE_000051` | -117 / 0 | Phát Tài 【Trấn Ma Tháp】 |
| `NPC_CRE_000051` | -14 / 0 | Thiên Diện Quái (Phục Ma Cốc) |
| `NPC_CRE_000051` | 0 / 0 | Ảo Ma 【Boss 2 Chuyển Sinh】, Lão Ông【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 2】, Thiên Diện Ma Vương, Viêm Ma Thống Lĩnh |
| `NPC_CRE_000051` | 105 / 0 | Phản Tượng Ác Ma 【Boss Chính Tuyến】 |
| `NPC_CRE_000051` | 180 / 96 | NPC Tư Tế Ma Cốc (lv105) (Phục Ma Cốc), Tư Tế Ma Cốc, Tư Tế Ma Cốc【Sổ Tay Ma Thú】 |

## Yêu Hồ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001087` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001087` | -111 / 55 | Ác Ma |
| `NPC_CRE_001087` | 0 / 0 | Yêu Hồ Chiến Sĩ |
| `NPC_CRE_001087` | 0 / 55 | Ác Ma Thủ Lĩnh |
| `NPC_CRE_001087` | 1 / 0 | Yêu Hồ (Phục Ma Cốc) |

## Phục Ma Thủ Vệ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001096` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-23/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001096` | -146 / 0 | Yêu Ma Ngủ Say |
| `NPC_CRE_001096` | -117 / 0 | Quang Tự Chiến Sĩ |
| `NPC_CRE_001096` | -104 / 127 | Đội Quân Tấn Công Hữu【Quái Phụ Bản Quốc Khánh 2】 |
| `NPC_CRE_001096` | -87 / 113 | Kiếm Thánh, Kiếm Thánh【Sổ Tay Ma Thú】, Kiếm Thánh【Sổ Tay Ma Thú1】, Kiếm Thánh【Sổ Tay Ma Thú2】, Thánh Kiếm【Kiếp Nạn Vô Ưu - Tiểu Quái Avatar 1】 |
| `NPC_CRE_001096` | 0 / 0 |  Đơn Vị Kịch Độc,  Đơn Vị Mạnh Mẽ,  Đơn Vị Nguy Hiểm,  Đơn Vị Trị Liệu,  Hình Phạt Của Nhà Ra Đề, Bang Hung Phá Phách【1】, Bang Hung Phá Phách【2】, Chủ Nhân Mật Thất, Kẻ Phá Hoại, Lính Hộ Vệ 【Liệt Diễm Tầng 1】, Ma Chiến, Ma Chiến【Kiếp Nạn Vô Ưu - Ma Chiến】, Ma Chiến【Sổ Tay Ma Thú】, Phân Thân Ma Chiến【Kiếp Nạn Vô Ưu - Tiểu Quái Ma C, Phân Thân Ma Chiến【Tiểu Quái Ma Chiến 1 Kiếp Nạn V, Phục Ma Thủ Vệ (Phục Ma Cốc), Thần Binh, Thiên Binh Võ Tướng, Trưởng Sĩ Binh Quân Đoàn  【Quái Cam Thành Lục】, Trưởng Sĩ Binh Quân Đoàn  【Quái Lam Thành Lục】, Trưởng Sĩ Binh Quân Đoàn  【Quái Lục Thành Lục】, Trưởng Sĩ Binh Quân Đoàn  【Quái Tím Thành Lục】, Trưởng Sĩ Binh Quân Đoàn  【Quái Trắng Thành Lục】 |
| `NPC_CRE_001096` | 0 / 100 | Hành Giả【Sự Kiện Ma Binh Giáng Thế  - Vật Lý Cuồng, Ma Hành Giả【Ưu Hóa Cuồng Bạo Vật Lý Sự Kiện Ma Bin |
| `NPC_CRE_001096` | 88 / 0 | NPC Đội Quân Tấn Công Hữu (?), NPC Quỷ Tướng (?), NPC Quỷ Tướng Quân (?) |
| `NPC_CRE_001096` | 101 / 0 | Tướng Quỷ 【Quái 2 Sự Kiện Vong Hồn】 |
| `NPC_CRE_001096` | 180 / 0 | Kỳ Binh Ma Cốc, Kỳ Binh Ma Cốc【Sổ Tay Ma Thú】, Nhím Gai |
| `NPC_CRE_001096` | 180 / 112 | Chiến Cuồng |

## Tinh Linh Đêm

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200001` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-24/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200001` | 0 / 0 | NPC Linh Lan Tà Tâm (Linh Lan), NPC Nữ Vương Viễn Cổ (?), NPC Quỷ Điệp Phu Nhân (Hư Không Mạc), NPC Vệ Sĩ TM (?) |
| `NPC_FUNC_200001` | 113 / 0 | NPC Tinh Linh Đêm (Hộ Chi Địa) |

## Vị Thần Sa Ngã

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001095` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-24/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001095` | -105 / 0 | Yêu Sư, Yêu Sư【Sổ Tay Ma Thú】 |
| `NPC_CRE_001095` | -19 / 0 | Thiên Binh Thiên Tướng 【Quái Sự Kiện Thất Tịch】 |
| `NPC_CRE_001095` | 0 / 0 | Đại Giáo Chủ Huyết Sắc, Đại Lễ Hắc Ám【Tiểu Quái Boss 1 Chuyển Sinh】, Hắc Ảnh - Xilin, Hộ Pháp Bí Cảnh, Ma Linh (Phục Ma Cốc), Messiah, Mị Ma【HLVT】, NPC Kẻ Xâm Lược Tím (?), NPC Thiên Binh Thần Tướng (?), Tay Sai Phá Phách【1】, Tay Sai Phá Phách【2】, Tế Tự Bí Cảnh, Thiên Binh Phục Kích, Thủ Vệ, Thủ Vệ【Sổ Tay Ma Thú】, Y Ma (Phục Ma Cốc) |
| `NPC_CRE_001095` | 0 / 100 | Đồng Bọn Kẻ Xâm Lược【Tiểu Quái 21 Võ Đài Đông Huyề, Kẻ Xâm Lược Tím【Quái Chính 2 Võ Đài Đông Huyền】 |
| `NPC_CRE_001095` | 13 / 0 | Thù Hận |
| `NPC_CRE_001095` | 36 / 0 | NPC Đại Giáo Chủ Huyết Sắc (?), NPC Tư Tế Bí Cảnh (?) |
| `NPC_CRE_001095` | 62 / 0 | Tiên Tri Ảo Ảnh Hắc Lĩnh 【Trấn Ma Tháp】 |
| `NPC_CRE_001095` | 75 / 94 | Ma Thánh, Ma Thánh【Sổ Tay Ma Thú】, Ma Thánh【Sổ Tay Ma Thú1】, Ma Thánh【Sổ Tay Ma Thú2】, Thánh Ma【Kiếp Nạn Vô Ưu - Tiểu Quái Avatar 2】 |
| `NPC_CRE_001095` | 147 / 0 | Muội Linh |
| `NPC_CRE_001095` | 180 / 0 | NPC Vị Thần Sa Ngã (lv117) (Hộ Chi Địa) |
| `NPC_CRE_001095` | 180 / 50 | Vị Thần Sa Ngã 【BOSS Phi Hành lv117】, Vị Thần Sa Ngã 【Sổ Tay Ma Thú】 |

## Cánh Tay Viễn Cổ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001101` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-24/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001101` | 0 / 0 | Cánh Tay Viễn Cổ (Hộ Chi Địa) |

## Thạch Bia Tinh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001102` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-24/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001102` | -180 / 0 | Ma Linh Dị Thú 【BOSS Phi Hành lv 130】, Ma Linh Dị Thú 【Sổ Tay Ma Thú】 |
| `NPC_CRE_001102` | -180 / 96 | NPC Quái Nguyên Tố (?) |
| `NPC_CRE_001102` | -90 / 96 | NPC Quái Nguyên Tố (?) |
| `NPC_CRE_001102` | -12 / 49 | Quỷ Đói, Quỷ Đói【Sổ Tay Ma Thú】, Quỷ Đói【Sổ Tay Ma Thú1】 |
| `NPC_CRE_001102` | 0 / 0 | Hắc Thạch Quái 【Lang Động】, Quái Nguyên Tố, Thạch Bia Chiến Sĩ (Mật Đạo 3), Thạch Bia Tinh (Hộ Chi Địa) |
| `NPC_CRE_001102` | 0 / 96 | NPC Quái Nguyên Tố (?) |
| `NPC_CRE_001102` | 90 / 96 | NPC Quái Nguyên Tố (?) |
| `NPC_CRE_001102` | 180 / 0 | Thạch Yêu Viễn Cổ, Thạch Yêu Viễn Cổ【Sổ Tay Ma Thú】 |
| `NPC_CRE_001102` | 180 / 96 | NPC Ma Linh Dị Thú (lv130) (Thánh Ước Địa), NPC Quái Nguyên Tố (?) |

## Bò Cạp Răng Độc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001103` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-24/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001103` | -91 / 86 | Gai Nhọn Thâm Uyên 【Liệt Diễm Quái】 (Tầng 1 Liệt Diễm Thâm Uyên, Tầng 2 Liệt Diễm Thâm Uyên, Tầng 3 Liệt Diễm Thâm Uyên, Tầng 4 Liệt Diễm Thâm Uyên) |
| `NPC_CRE_001103` | 0 / 0 | Bò Cạp Răng Độc (Hộ Chi Địa) |

## Bóng Đen Thủ Hộ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001104` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-24/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001104` | -180 / 0 | Thanatos 【BOSS Phi Hành lv110】, Thanatos【Sổ Tay Ma Thú】 |
| `NPC_CRE_001104` | -111 / 55 | Kẻ Bắt Vong Hồn |
| `NPC_CRE_001104` | 0 / 0 | Quân Soái Quân Đoàn  【Quái Trắng Thành Cam】, Quân Soái Quân Đoàn 【Quái Cam Thành Cam】, Quân Soái Quân Đoàn 【Quái Lam Thành Cam】, Quân Soái Quân Đoàn 【Quái Lục Thành Cam】, Quân Soái Quân Đoàn 【Quái Tím Thành Cam】, Sứ Giả Địa Ngục (Hộ Chi Địa), Tử Thần【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 4】, Vong Linh Địa Ngục (Hộ Chi Địa) |
| `NPC_CRE_001104` | 0 / 100 | Ma Sứ Giả【Ưu Hóa Cuồng Bạo Ma Pháp Sự Kiện Ma Binh, Sứ Giả Yêu Ma【Sự Kiện Ma Binh Giáng Thế  - Ma Pháp |
| `NPC_CRE_001104` | 47 / 0 | Yêu Thú Ảo Thuật Gia |
| `NPC_CRE_001104` | 180 / 96 | Bóng Đen Thủ Hộ, Bóng Đen Thủ Hộ【Sổ Tay Ma Thú】, NPC Bóng Đen Thủ Hộ (lv115) (Hộ Chi Địa), NPC Thanatos (lv110) (Phục Ma Cốc) |

## Tộc Trưởng Lưu Hỏa

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200031` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-25/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200031` | 0 / 0 | NPC Đệ Tử Lưu Hỏa Trốn Học (?), NPC Khảo Quan Kỹ Năng Vật Lý (Cạnh Kỹ Trường), NPC Phản Đồ Gia Tộc (?), NPC Tinh Anh Lưu Hỏa (Lưu Hỏa Tộc), NPC Tộc Trưởng Lưu Hỏa (Lưu Hỏa Tộc) |

## Kho Sách Lưu Hỏa

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_300004` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-25/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_300004` | 0 / 0 | NPC Kho Sách Lưu Hỏa (Lưu Hỏa Tộc) |

## Người Đưa Thư Châu Thần

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000025` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-26/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000025` | 0 / 0 | NPC Nghệ Nhân Kết Trái Cây (Tinh Linh Thành), NPC Người Đưa Thư Châu Thần (Quang Bình Nguyên), NPC Quản Lý Nhiệm Vụ Bang Hội (Bang Hội), NPC Quản Lý Tiến Cử (?), NPC Rota (Kỵ Bình Nguyên), NPC Sứ Giả Mở Rèn Luyện Bang Hội (?), NPC Thợ Trồng Hoa (Anh Vũ Cảnh), NPC Tiệm Thuốc Kelly (Bàng Bối Thành) |

## Cổ Thụ Lão Yêu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100005` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-26/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100005` | 0 / 0 | NPC Cây Kim Tiền (?), NPC Chiến Sĩ Hắc Lĩnh (?), NPC Cổ Thụ Lão Yêu (lv30) (Quang Bình Nguyên), NPC Sâm Linh (?), NPC Sứ Giả Sự Kiện Tết Trồng Cây (Đông Huyền Thành), NPC Tinh Linh Cây Ham Ăn (?), NPC Tinh Linh Cây Hiếu Chiến (?), NPC Tinh Linh Cây Tham Tiền (?), NPC Tinh Linh Cây Trí Tuệ (?), NPC Tinh Linh Rừng (?) |
| `NPC_FUNC_100005` | 180 / 0 | NPC Thiên Niên Thụ (Hư Không Mạc) |
| `NPC_FUNC_100005` | 180 / 134 | NPC Cổ Thụ Mùa Đông (?) |

## Sói Mẹ Hung Ác

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100024` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-26/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100024` | 0 / 0 | NPC Dạ Xoa Vương (lv45) (Tháp Khắc Nguyên), NPC Sói Phù Thủy (?) |
| `NPC_FUNC_100024` | 24 / 0 | NPC Sói Mẹ Hung Ác (Quang Bình Nguyên) |

## Jia Thật Thà

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100030` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-26/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100030` | 0 / 0 | NPC Jia Thật Thà (Quang Bình Nguyên), NPC Trục Yêu Sư (Phục Ma Cốc) |
| `NPC_FUNC_100030` | 180 / 0 | NPC A Thổ (Hư Không Mạc) |

## Thủ Lĩnh Cổ Thụ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000005` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-26/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000005` | -180 / 0 | Cây Mị Hoặc (Tầng 1 Mê Huyễn Động) |
| `NPC_CRE_000005` | -131 / 0 | Mê Ảo Tiểu Yêu 【Mê Huyễn Ám Quái】 (Tầng 3 Mê Huyễn Động, Tầng 4 Mê Huyễn Động) |
| `NPC_CRE_000005` | -96 / 0 | Người Cây Nhát Gan 【Lục Tiên Cảnh】 (Tầng 1 Lục Tiên Cảnh, Tầng 2 Lục Tiên Cảnh) |
| `NPC_CRE_000005` | -92 / 107 | Cổ Thụ Đạo Tặc, Cổ Thụ Khô Cằn (Hư Không Mạc), Cổ Thụ Làm Loạn, Cổ Thụ Lão Yêu, Cổ Thụ Lão Yêu【Sổ Tay Ma Thú】, Thủ Lĩnh Cổ Thụ (Quang Bình Nguyên) |
| `NPC_CRE_000005` | -19 / 0 | Tinh Linh Cây Hiếu Chiến 【Tết Trồng Cây】 |
| `NPC_CRE_000005` | 0 / 0 | Cận Vệ【Tiểu Quái 3 Sự Kiện Lễ Lao Động】, Lão Cổ Thụ (Quang Bình Nguyên), Lão Cổ Thụ Chiến Sĩ, Tinh Linh Rừng【Ngày Môi Trường】 |
| `NPC_CRE_000005` | 95 / 107 | Cổ Thụ Hộ Vệ 【Vòng】 |
| `NPC_CRE_000005` | 125 / 0 | Mê Ảo Thụ Yêu 【3 BOSS đi theo Mê Huyễn】 |
| `NPC_CRE_000005` | 180 / 0 | Cây Kim Tiền【BOSS Tết Nguyên Đán】, Tiểu Đệ Kim Tiền【Tiểu Quái 5 Tết Nguyên Đán】 |
| `NPC_CRE_000005` | 180 / 97 | NPC Cây Trí Tuệ (Tầng 3 Lục Tiên Cảnh) |
| `NPC_CRE_000005` | 180 / 134 | Cổ Thụ Mùa Đông【Quái Giáng Sinh】, Thiên Niên Thụ |

## Lang Bì Dương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000022` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-26/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000022` | -19 / 0 | Quái Vật Làm Loạn【Quái Vật Gia Tộc 30】 |
| `NPC_CRE_000022` | 0 / 0 | Ảo Tượng Không Gian【Tiểu Quái Tầng 4】, Quái Vật Làm Loạn【Quái Nhiệm Vụ Bang Hội 30】 |
| `NPC_CRE_000022` | 0 / 109 | Dê Sói 【Lang Động】 (Tầng 3 Lang Huyệt Động), Lang Bì Dương (Quang Bình Nguyên) |

## Thợ Săn Airy

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000028` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-27/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000028` | 0 / 0 | NPC Đội Trưởng Cô Thôn (Điêu Linh Thôn), NPC Quan Quân Nhu (Đông Huyền Thành), NPC Sứ Giả Sự Kiện 30/4 (?), NPC Thành Viên Leo Núi (Băng Tuyết Nguyên), NPC Thành Viên Nhóm Tuần Tra Cực Địa (Tuyết Lâm), NPC Thợ Săn Airy (Trầm Thụy Lâm) |
| `NPC_FUNC_000028` | 12 / 86 | Đội Trưởng Cô Thôn |
| `NPC_FUNC_000028` | 21 / 180 | Grama |

## Tử Thi

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000043` | gốc hoặc đổi từ dáng đã vẽ | một ảnh | `ban-do-27/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000043` | 0 / 0 | NPC Thạch Bia Đổ Nát (Đoạn Cốc), NPC Tử Thi (Trầm Thụy Lâm) |

## Thợ Săn Luca

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100029` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-27/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100029` | -180 / 0 | NPC Cự Nhân Ma (lv60) (Hư Không Mạc) |
| `NPC_FUNC_100029` | 0 / 0 | NPC Khổng Lồ Kaos (Ngọc Phong Lâm), NPC Thủ Lĩnh Cự Nhân (Thiên Lục Châu), NPC Thủ Lĩnh Khổng Lồ Sa Mạc (Hư Không Mạc) |
| `NPC_FUNC_100029` | 114 / 0 | NPC Thợ Săn Luca (Trầm Thụy Lâm) |

## Gấu Trúc Vương

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100035` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-27/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100035` | 0 / 0 | NPC Gấu Trúc Vương (Trầm Thụy Lâm) |

## Thánh Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100091` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-27/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100091` | 0 / 0 | NPC Thánh Long (Lê Dương Đảo, Thiên Lục Châu, Trầm Thụy Lâm) |

## Đinh Thủy Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100093` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-27/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100093` | 82 / 0 | NPC Đinh Thủy Long (Lê Dương Đảo, Thiên Lục Châu, Trầm Thụy Lâm) |

## Hắc Thủ Tà Tâm

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000021` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000021` | 0 / 0 | NPC Hắc Thủ Tà Tâm (Vân Lộc Sơn), NPC Nhà Mạo Hiểm (Tháp Khắc Nguyên) |
| `NPC_FUNC_000021` | 22 / 0 | NPC Người Dẫn Đường Gian Xảo (Tầng 2 Lục Tiên Cảnh) |

## Gỗ Tốt

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000036` | gốc hoặc đổi từ dáng đã vẽ | một ảnh | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000036` | 0 / 0 | NPC Gỗ (Lê Dương Đảo, Quang Bình Nguyên), NPC Gỗ Tốt (Linh Lan, Ngọc Phong Lâm, Vân Lộc Sơn) |

## Ác Hổ Ma Giới

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100073` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100073` | 74 / 95 | NPC Ác Hổ Ma Giới (lv80) (Vân Lộc Sơn) |

## Bạch Linh Thần

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200005` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200005` | 0 / 0 | Nộ【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 6】, NPC Bạch Linh Thần (Vân Lộc Sơn) |
| `NPC_FUNC_200005` | 0 / 55 | Bạch Linh Thần Tử |

## Leviathan

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000045` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000045` | -103 / 69 | Tiên Phong Long Tộc |
| `NPC_CRE_000045` | 0 / 0 | Thủy Long (Tuyết Lâm) |
| `NPC_CRE_000045` | 0 / 180 | Băng Xuyên Thủ Hộ 【BOSS Phi Hành lv90】, Băng Xuyên Thủ Hộ 【Sổ Tay Ma Thú】, NPC Băng Xuyên Thủ Hộ (lv90) (Tuyết Lâm), NPC Pharrell Omnic (lv140) (Mị Hoặc Lâm), Pharrell Omnic 【BOSS Phi Hành lv140】, Pharrell Omnic【Sổ Tay Ma Thú】 |
| `NPC_CRE_000045` | 14 / 27 | Hắc Long Vương |
| `NPC_CRE_000045` | 69 / 87 | Lucifer (Vân Lộc Sơn) |
| `NPC_CRE_000045` | 105 / 95 | Leviathan (Vân Lộc Sơn) |
| `NPC_CRE_000045` | 180 / 0 | Quang Dực Long |

## Tí Hon Hộ Vệ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001071` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001071` | -180 / 0 | Tí Hon Hộ Vệ (Vân Lộc Sơn) |
| `NPC_CRE_001071` | 0 / 0 |  Nhân Viên Tràn Đầy Năng Lượng, Chủ Nhân Quả Hạch 【Quái Vật Lớn Sự Kiện Quả Hạch】, Chúa Nhếch Nhác【Đại Quái Sự Kiện Lễ Lao Động】, Đốn Gỗ Đạo Tặc, Kẻ Phá Rừng 【Tết Trồng Cây】, Phản Quân Đại Tướng, Tí Hon Chiến Sĩ, Tí Hon Đốn Gỗ (Vân Lộc Sơn) |
| `NPC_CRE_001071` | 64 / 114 | Hồ Tặc Cuồng Bạo, Tinh Linh Hộ Vệ |

## Hổ Tinh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001073` | gốc hoặc đổi từ dáng đã vẽ | 19 ảnh | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001073` | -16 / 0 | Hổ Ngàn Năm【Tiểu Quái 3 Tết Nguyên Đán】, Hổ Tinh (Vân Lộc Sơn) |
| `NPC_CRE_001073` | 0 / 0 | Hỉ【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 5】 |
| `NPC_CRE_001073` | 84 / 96 | Ác Hổ Ma Giới, Ác Hổ Ma Giới【Sổ Tay Ma Thú】 |
| `NPC_CRE_001073` | 161 / 68 | Biến Dị Hổ Vải 【Phụ Quái Phi Hành lv80】, Biến Dị Hổ Vải【Sổ Tay Ma Thú】 |
| `NPC_CRE_001073` | 175 / 0 | Hổ Tinh Chiến Sĩ (Mật Đạo 1, Mật Đạo 2) |
| `NPC_CRE_001073` | 180 / 90 | Hổ Hư Không |

## Quỷ Ham Ăn

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001080` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001080` | -77 / 0 | Phệ Hồn Hoa 【Lang Động】, Thực Nhân Hoa Mê Ảo 【Lục Tiên Cảnh】 (Tầng 2 Lục Tiên Cảnh, Tầng 3 Lục Tiên Cảnh, Tầng 4 Lục Tiên Cảnh, Tầng 5 Lục Tiên Cảnh) |
| `NPC_CRE_001080` | -51 / 72 | Thực Nhân Hoa Vương 【Lục Tiên Cảnh】 |
| `NPC_CRE_001080` | 0 / 0 | 【Yêu Vương Viễn Cổ】, Ảo Tượng Không Gian【Tiểu Quái Tầng 3】, Bang Hung【Tiểu Quái Bang Hội 3】, Lâu La 【Tiểu Quái Niên Thú 3】, Lâu La【Tiểu Quái Gia Tộc 3】, Quỷ Ham Ăn (Vân Lộc Sơn), Thực Nhân Hoa Chiến Sĩ (Mật Đạo 1, Mật Đạo 2), Thực Nhân Hoa Lâu La, Thực Nhân Hoa Tiểu Ma【Tiểu Binh Ma Thần】 |

## Bá Chủ Bù Nhìn

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001112` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-28/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001112` | 0 / 0 | Điêu Linh Danh Y (Điêu Linh Thôn), Khổ【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 8】, Siêu Nhân 【Phụ Quái Phi Hành lv105】, Siêu Nhân【Sổ Tay Ma Thú】 |
| `NPC_CRE_001112` | 74 / 95 | NPC Bá Chủ Bù Nhìn (lv85) (Vân Lộc Sơn) |
| `NPC_CRE_001112` | 74 / 96 | Bá Chủ Bù Nhìn 【BOSS Phi Hành lv85】, Bá Chủ Bù Nhìn【Sổ Tay Ma Thú】 |

## Công Chúa Hải Vực

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100098` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-29/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100098` | 0 / 0 | NPC Công Chúa Hải Vực (Mê Quang Tự), NPC Sứ Giả Long Đan (Tầng 3 Thế Giới Hải Dương) |

## Ánh Sáng Thanh Khiết

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000039` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-29/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000039` | -152 / 0 | Phá Hoại Vương |
| `NPC_CRE_000039` | -22 / 0 | Sứ Giả Bạo Phong【Quái Phụ 3 VDRL 2】 |
| `NPC_CRE_000039` | 0 / 0 | Băng Cung Chiến Sĩ (Tuyết Lâm), Băng Cung Chiến Tướng (Tuyết Lâm), NPC Sứ Giả Bạo Phong 3 (?), Vệ Sĩ Quân Đoàn  【Quái Cam Thành Lam】, Vệ Sĩ Quân Đoàn  【Quái Lam Thành Lam】, Vệ Sĩ Quân Đoàn  【Quái Lục Thành Lam】, Vệ Sĩ Quân Đoàn  【Quái Tím Thành Lam】, Vệ Sĩ Quân Đoàn  【Quái Trắng Thành Lam】 |
| `NPC_CRE_000039` | 0 / 55 | Băng Cung Hộ Vệ |
| `NPC_CRE_000039` | 83 / 96 | Băng Cung Chiến Thần, Băng Cung Chiến Thần【Sổ Tay Ma Thú】 |
| `NPC_CRE_000039` | 97 / 0 | Kỵ Sĩ Điên |
| `NPC_CRE_000039` | 132 / 78 | NPC Ánh Sáng Thanh Khiết (lv115) (Mê Quang Tự) |
| `NPC_CRE_000039` | 133 / 78 | Ánh Sáng Thanh Khiết 【BOSS Phi Hành lv115】, Ánh Sáng Thanh Khiết【Sổ Tay Ma Thú】 |
| `NPC_CRE_000039` | 136 / 55 | Băng Cung Phản Nghịch |

## U Hồn Mê Quang

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001097` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-29/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001097` | -180 / 116 | Thầy Mo Nghịch Pháp 【BOSS Phi Hành lv120】, Thầy Mo Nghịch Pháp【Sổ Tay Ma Thú】 |
| `NPC_CRE_001097` | -130 / 34 | Linh Hồn Xạ Thủ, Linh Hồn Xạ Thủ【Sổ Tay Ma Thú】, Linh Hồn Xạ Thủ【Sổ Tay Ma Thú1】, Linh Hồn Xạ Thủ【Sổ Tay Ma Thú2】 |
| `NPC_CRE_001097` | -115 / 0 | Yêu Vương Ngủ Say |
| `NPC_CRE_001097` | -94 / 0 | Yêu Thú Pháp Sư |
| `NPC_CRE_001097` | -94 / 70 | Luyện Ngục Vong Linh |
| `NPC_CRE_001097` | -77 / 114 | Mê Hồn Chiến Tướng (Mật Đạo 3) |
| `NPC_CRE_001097` | 0 / 0 | Đại Sư Chuyển Dịch, Mê Hồn Giáo Chủ (Mê Quang Tự), NPC Vệ Sĩ TM (?), NPC Yêu Vương Ngủ Say (?), Vệ Sĩ TM【1】 |
| `NPC_CRE_001097` | 0 / 100 | Pháp Sư Áo Đỏ【Kiếp Nạn Vô Ưu - Tiểu Quái Chu Ma 1】, Pháp Sư Áo Xanh【Tiểu Quái 5 Chu Ma Điện】 |
| `NPC_CRE_001097` | 89 / 96 | U Hồn Mê Quang, U Hồn Mê Quang【Sổ Tay Ma Thú】 |
| `NPC_CRE_001097` | 132 / 96 | NPC U Hồn Mê Quang (lv110) (Mê Quang Tự) |
| `NPC_CRE_001097` | 180 / 0 | Mê Hồn Quái (Tầng 1 Không Gian Đa Chiều) |
| `NPC_CRE_001097` | 180 / 114 | NPC Thầy Mo Nghịch Pháp (lv120) (Tử Tức Đảo) |

## Hải Dương Nữ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001098` | gốc hoặc đổi từ dáng đã vẽ | 18 ảnh | `ban-do-29/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001098` | -139 / 0 | Thị Nữ Hải Vực |
| `NPC_CRE_001098` | 0 / 0 | Hải Dương Nữ (Mê Quang Tự), Hải Dương Thị Nữ (Mê Quang Tự), Phong Ấn Hộ Vệ |
| `NPC_CRE_001098` | 80 / 85 | Thánh Đạo Sư, Thánh Đạo Sư【Kiếp Nạn Vô Ưu - Tiểu Quái Avatar 2】, Thánh Đạo Sư【Sổ Tay Ma Thú】 |
| `NPC_CRE_001098` | 90 / 0 | Công Chúa Hải Vực |
| `NPC_CRE_001098` | 180 / 0 | Tiểu Yêu Quang Tự, Tiểu Yêu Quang Tự【Sổ Tay Ma Thú】 |

## Tiệm Vũ Khí Lang Mộc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000024` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-30/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000024` | 0 / 0 | NPC Đạo Sư Bàn Địa (Bàn Địa Tộc), NPC Tiệm Vũ Khí Lang Mộc (Quyến Cố Thành) |

## Tiệm Trang Bị Ruff

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000078` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-30/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000078` | 0 / 0 | NPC Tiệm Tạp Hóa Ông Mộ (Đông Huyền Thành), NPC Tiệm Trang Bị Ruff (Quyến Cố Thành) |

## Thành Chủ Quyến Cố

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000079` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-30/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000079` | 0 / 0 | NPC Thành Chủ Quyến Cố (Quyến Cố Thành), NPC Thành Chủ Tinh Linh (Tinh Linh Thành) |

## Tiệm Thực Phẩm

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000081` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-30/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000081` | 0 / 0 | NPC Thợ Làm Bánh (Đông Huyền Thành), NPC Tiệm Thực Phẩm (Quyến Cố Thành) |

## Thánh Sứ Tinh Cung

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_001151` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-30/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_001151` | 0 / 0 | NPC Thánh Sứ Kết Bái (Tinh Linh Thành), NPC Thánh Sứ Tinh Cung (Quyến Cố Thành) |

## Sứ Giả Đôi Cánh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_400014` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-30/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_400014` | 0 / 0 | NPC Sứ Giả Đôi Cánh (Quyến Cố Thành) |

## Chủ Tiệm Thuốc

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000005` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000005` | 0 / 0 | NPC A Vượng (Bàng Bối Thành), NPC Chủ Tiệm Thuốc (Tiên Lạp Thành), NPC Lão Thợ Săn (Lạp Tuyết Địa) |

## Nghệ Nhân Lữ Hành

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000011` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000011` | 0 / 0 | NPC Đạo Sư Linh Vũ (Linh Vũ Tộc), NPC Hướng Dẫn Viên Ryan (Đông Huyền Thành), NPC Nghệ Nhân Lữ Hành (Tiên Lạp Thành) |

## Tinh Thể Học Giả

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000018` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000018` | 0 / 0 | NPC Nghiên Cứu Gia XX (Đông Huyền Thành), NPC Người Thần Bí (Linh Lan), NPC Reck - Cháu Trai Thôn Trưởng (Điêu Linh Thôn) |
| `NPC_FUNC_000018` | 164 / 0 | NPC Tinh Thể Học Giả (Tiên Lạp Thành) |

## Chủ Quán Rượu

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000022` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000022` | 0 / 0 | NPC Chủ Quán Rượu (Tiên Lạp Thành), NPC Nhà Hàng Âu Dương (Đông Huyền Thành) |

## Chủ Tiệm Trang Sức

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000029` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000029` | 0 / 0 | NPC Chủ Tiệm Trang Sức (Tiên Lạp Thành), NPC Người Chăn Cừu (Quang Bình Nguyên), NPC Nhà Thám Hiểm (Tầng 1 Sự kiện Kho Báu Đại Mạc), NPC Quan Sát Viên (Thiên Lục Châu), NPC Rom (Trầm Thụy Lâm) |
| `NPC_FUNC_000029` | 0 / 90 | NPC Đứa Trẻ Bị Giam (Mị Hoặc Lâm) |
| `NPC_FUNC_000029` | 137 / 0 | NPC Aluca (Lê Dương Đảo) |

## Bác Sĩ Đắc Kỷ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000031` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000031` | -77 / 0 | Y Lộ |
| `NPC_FUNC_000031` | -8 / 0 | Ong Mật Nữ Vương |
| `NPC_FUNC_000031` | 0 / 0 | NPC Bác Sĩ Đắc Kỷ (Tiên Lạp Thành), NPC Hoàng Tiểu Nha (?), NPC Ong Mật Nữ Vương (Ngọc Phong Lâm), NPC Thiên Sứ Hoán Đổi (Cạnh Kỹ Trường), NPC Y Lộ (Anh Vũ Cảnh), Song Tử 2【Boss 2-2 VDRL】 |
| `NPC_FUNC_000031` | 0 / 105 | NPC Thợ Xây Trấn Ma Tháp (?) |
| `NPC_FUNC_000031` | 0 / 120 | NPC Nhận Phần Thưởng (?), NPC Nhận Phần Thưởng 3 (?) |
| `NPC_FUNC_000031` | 3 / 115 | NPC Nhận Phần Thưởng Trấn Ma Tháp (Tầng 50 Trấn Ma Tháp) |
| `NPC_FUNC_000031` | 62 / 81 | NPC Khảo Quan Tiên Cảnh (Tầng 3 Lục Tiên Cảnh) |
| `NPC_FUNC_000031` | 119 / 0 | NPC Tinh Linh Vương (Tầng 1 Mê Huyễn Động) |

## Chủ Tiệm Tạp Hóa

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000052` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000052` | 0 / 0 | NPC Chủ Tiệm Tạp Hóa (Tiên Lạp Thành) |

## Thương Hội Trưởng Tiên Lạp

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000080` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000080` | 0 / 0 | NPC Quản Lý Đấu Giá (Bàng Bối Thành, Đông Huyền Thành, Tiên Lạp Thành), NPC Thương Hội Trưởng Bàng Bối (Bàng Bối Thành), NPC Thương Hội Trưởng Đông Huyền (Đông Huyền Thành), NPC Thương Hội Trưởng Quyến Cố (Quyến Cố Thành), NPC Thương Hội Trưởng Tiên Lạp (Tiên Lạp Thành), NPC Trưởng Thương Hội Tinh Linh (Tinh Linh Thành) |

## Cây Giáng Sinh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000113` | gốc hoặc đổi từ dáng đã vẽ | một ảnh | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000113` | 0 / 0 | NPC Cây Giáng Sinh (Tiên Lạp Thành) |

##  Khảo Quan Trung Cấp

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100062` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100062` | 0 / 0 | NPC  Khảo Quan Trung Cấp (Tiên Lạp Thành), NPC Khảo Quan Trung Cấp (?), NPC Sát Hạch Viên Sư (Quyến Cố Thành) |

## Điểm Dịch Chuyển Long Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200007` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200007` | 0 / 0 | NPC Điểm Dịch Chuyển Long Long (Tiên Lạp Thành), NPC Thủ Hộ Tư (Hộ Chi Địa), NPC Vô Ưu Long Vương (Tầng 5 Thế Giới Hải Dương) |
| `NPC_FUNC_200007` | 76 / 0 | NPC Evan (Mê Quang Tự) |
| `NPC_FUNC_200007` | 85 / 23 | NPC Hắc Long Vương (Mê Quang Tự), NPC Thần Hắc Ám (?) |
| `NPC_FUNC_200007` | 86 / 0 | NPC Thủ Hộ Y (Hộ Chi Địa) |
| `NPC_FUNC_200007` | 119 / 119 | NPC Thủ Hộ Tang (Hộ Chi Địa) |
| `NPC_FUNC_200007` | 180 / 93 | NPC Thổ Long (Mê Quang Tự) |
| `NPC_FUNC_200007` | 180 / 111 | NPC Thủ Hộ Nhĩ (Hộ Chi Địa, Ký Ức Tinh Linh Thành) |

## Chủ Tiệm Vũ Khí

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_300011` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_300011` | 0 / 0 | NPC Chủ Tiệm Vũ Khí (Tiên Lạp Thành), NPC Thợ Săn Muỗi (Phụ Bản Quỷ Hút Máu, Vĩnh Dạ Cảng) |
| `NPC_FUNC_300011` | 54 / 0 | NPC Thợ Săn Casey (Tháp Khắc Nguyên) |
| `NPC_FUNC_300011` | 96 / 0 | NPC Cận Vệ Của Rink (Trầm Thụy Lâm) |

## Thành Chủ Tiên Lạp

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_001062` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-31/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_001062` | 0 / 0 |  Nhân Viên Toàn Tâm Toàn Ý, NPC Thành Chủ Bàng Bối (Bàng Bối Thành), NPC Thành Chủ Tiên Lạp (Tiên Lạp Thành) |
| `NPC_CRE_001062` | 64 / 114 | Tinh Linh Tùy Tùng |
| `NPC_CRE_001062` | 159 / 0 | Khảo Quan Sơ Cấp |

## Đạo Sư Thiên Khung

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000017` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-32/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000017` | 0 / 0 | NPC Đạo Sư Thiên Khung (Thiên Khung Tộc) |

## Tinh Linh Dịch Chuyển Thiên Khung

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000070` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-32/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000070` | -180 / 0 | NPC Tinh Linh Dịch Chuyển Bàn Địa (Bàn Địa Tộc) |
| `NPC_FUNC_000070` | -160 / 0 | NPC Tinh Linh Dịch Chuyển Liêu Vân (Liêu Vân Tộc) |
| `NPC_FUNC_000070` | -70 / 0 | NPC Tinh Linh Dịch Chuyển Huyền Lâm (Huyền Lâm Tộc) |
| `NPC_FUNC_000070` | -40 / 0 | NPC Tinh Linh Dịch Chuyển Linh Vũ (Linh Vũ Tộc) |
| `NPC_FUNC_000070` | 0 / 0 | NPC Ảnh Ảo – MC Huấn Luyện Cân Bằng (Huấn Luyện Cân Bằng), NPC Chuyển Dịch Thế Giới Số (Thiên Không Thành), NPC Điểm Dịch Chuyển Trương Chân Nhân (Bàng Bối Thành), NPC MC – Huấn Luyện Cân Bằng (Huấn Luyện Cân Bằng), NPC Sứ Giả Chuyển Dịch (Sào Huyệt Vua Người Tuyết), NPC Sứ Giá Đón Tiếp (?), NPC Sứ Giả Đón Tiếp (?), NPC Sứ Giả Tiếp Đón (?), NPC Tiểu Tinh Linh Mị Hoặc (Mị Hoặc Lâm), NPC Tinh Linh Dịch Chuyển (Tinh Linh Thành), NPC Tinh Linh Dịch Chuyển Điêu Linh (Điêu Linh Thôn), NPC Tinh Linh Dịch Chuyển Quyến Cố (Quyến Cố Thành), NPC Tỵ Cốc Nhân (Chỉ Phong Cốc) |
| `NPC_FUNC_000070` | 90 / 0 | NPC Tinh Linh Dịch Chuyển Thiên Khung (Thiên Khung Tộc) |
| `NPC_FUNC_000070` | 140 / 0 | NPC Tinh Linh Dịch Chuyển Lưu Hỏa (Lưu Hỏa Tộc) |

## Tộc Trưởng Thiên Khung

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200033` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-32/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200033` | 0 / 0 | NPC Đệ Tử Thiên Khung Trốn Học (?), NPC Phản Đồ Gia Tộc (?), NPC Tinh Anh Thiên Khung (Thiên Khung Tộc), NPC Tộc Trưởng Thiên Khung (Thiên Khung Tộc) |

## Kho Sách Thiên Khung

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_300005` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-32/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_300005` | 0 / 0 | NPC Kho Sách Thiên Khung (Thiên Khung Tộc) |

## Đai Ca Thiên Khung

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_200033` | gốc hoặc đổi từ dáng đã vẽ | 32 ảnh | `ban-do-32/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_200033` | -20 / 130 | Tinh Anh Thiên Khung |
| `NPC_CRE_200033` | 0 / 0 | Đai Ca Thiên Khung, Đệ Tử Thiên Khung Trốn Học, LiKen【Quái Chính4-1 Hàng Lang Vô Tận AI3】, Nhân Mã, NPC Đai Ca Thiên Khung (Thiên Khung Tộc), Phản Đồ Gia Tộc 【Thiên Khung】 |
| `NPC_CRE_200033` | 0 / 100 | Học Viên Tinh Nhuệ Thiên Khung |
| `NPC_CRE_200033` | 12 / 15 | Khảo Quan Chuyên Gia Thiên Khung, Khảo Quan Đấu Trường Thiên Khung, Khảo Quan Thiên Khung, Khảo Quan Thiên Khung Đặc Cấp, Khảo Quan Tông Sư Thiên Khung, Trưởng Lão Thiên Khung |

## Thợ Mỏ

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000008` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000008` | 0 / 0 | NPC Chuyên Gia Dò Tìm Khoáng Sản (?), NPC Người Khai Quật (Cổ Đạo), NPC Thợ Đốn Gỗ (Trầm Thụy Lâm), NPC Thợ Làm Chìa Khóa Tham Lam (Tầng 2 Lục Tiên Cảnh), NPC Thợ Mỏ (Lạp Tuyết Địa) |
| `NPC_FUNC_000008` | 180 / 121 | NPC Nô Lệ (Đoạn Cốc) |

## Khoáng Thạch

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000035` | gốc hoặc đổi từ dáng đã vẽ | một ảnh | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000035` | 0 / 0 | NPC Khoáng Thạch (Kỵ Bình Nguyên, Lạp Tuyết Địa, Lê Dương Bắc, Thiên Lục Châu), NPC Kim Loại Hiếm (Băng Tuyết Nguyên, Chỉ Phong Cốc, Cổ Đạo, Hư Không Mạc, Kỳ Thạch Địa), NPC Pha Lê (?) |

## Mảnh Da Thú

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_000037` | gốc hoặc đổi từ dáng đã vẽ | một ảnh | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_000037` | 0 / 0 | NPC Da Thú (Băng Tuyết Nguyên, Ngọc Phong Lâm, Tuyết Lâm), NPC Lông Thú (Anh Vũ Cảnh, Lạp Tuyết Địa) |
| `NPC_FUNC_000037` | 16 / 0 | NPC Mảnh Da Thú (Lạp Tuyết Địa) |

## Đội Trưởng Độc Nhãn Xanh

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100018` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100018` | 0 / 0 | NPC Thủ Lĩnh Độc Nhãn (Thiên Lục Châu), NPC Thủ Lĩnh Độc Nhãn Xanh (Lạp Tuyết Địa) |
| `NPC_FUNC_100018` | 5 / 0 | NPC Đội Trưởng Độc Nhãn Xanh (Lạp Tuyết Địa) |
| `NPC_FUNC_100018` | 180 / 0 | NPC Đại Khâu Lăng Sơn Quái (Trầm Thụy Lâm) |

## Hổ Bì Dương Thích Hát

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100021` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100021` | 0 / 0 | NPC Hổ Bì Dương Thích Hát (Lạp Tuyết Địa) |

## Gấu Tuyết Tàn Bạo

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100033` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100033` | 0 / 0 | NPC Gấu Đen (lv45) (Trầm Thụy Lâm), NPC Gấu Tuyết Tàn Bạo (lv25) (Lạp Tuyết Địa) |

## Quang Dực Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100045` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100045` | -180 / 0 | NPC Quang Dực Long (Lạp Tuyết Địa, Thiên Lục Châu, Trầm Thụy Lâm) |
| `NPC_FUNC_100045` | 0 / 0 | NPC Tiên Phong Long Tộc (Tuyết Lâm) |

## Hám Địa Long

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_100048` | gốc hoặc đổi từ dáng đã vẽ | chỉ đứng thở (3 ảnh) | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_100048` | -65 / 0 | NPC Hám Địa Long (Lạp Tuyết Địa, Thiên Lục Châu, Trầm Thụy Lâm) |
| `NPC_FUNC_100048` | -16 / 0 | NPC Hám Địa Long (?) |

## Sứ Giả Dịch Chuyển Mê Huyễn

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_FUNC_200057` | gốc hoặc đổi từ dáng đã vẽ | 6 ảnh | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_FUNC_200057` | 0 / 0 | NPC Linh Hồn Công Chúa Kamera (Tầng 1 Liệt Diễm Thâm Uyên, Tầng 2 Liệt Diễm Thâm Uyên, Tầng 3 Liệt Diễm Thâm Uyên, Tầng 4 Liệt Diễm Thâm Uyên), NPC Mê Huyễn Thủ Hộ Viên (Tầng 3 Mê Huyễn Động, Tầng 4 Mê Huyễn Động), NPC Sứ Giả Dịch Chuyển Mê Huyễn (Lạp Tuyết Địa), NPC Sứ Giả Dịch Chuyển Thâm Uyên (Phục Ma Cốc) |

## Gấu Mật

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000025` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000025` | -180 / 0 | Thảo Nguyên Gấu Vương |
| `NPC_CRE_000025` | 45 / 0 | Gấu Đạo Tặc, Gấu Làm Loạn, Gấu Mật (Lạp Tuyết Địa) |
| `NPC_CRE_000025` | 86 / 121 | Gấu Bùn (Tháp Khắc Nguyên) |
| `NPC_CRE_000025` | 175 / 0 | Gấu Bảo Thạch |
| `NPC_CRE_000025` | 180 / 90 | Gấu Đại Địa |

## Thủ Lĩnh Gấu Tuyết

| Tệp | Trạng thái | Tư thế | Nơi để |
|---|---|---|---|
| `NPC_CRE_000033` | gốc hoặc đổi từ dáng đã vẽ | 20 ảnh | `ban-do-33/dong-goi` |

| Tệp | Màu / sáng | Tên (bản đồ) |
|---|---|---|
| `NPC_CRE_000033` | -180 / 0 | Gấu Đen Khổng Lồ (Trầm Thụy Lâm) |
| `NPC_CRE_000033` | -62 / 162 | Gấu Tuyết (Lạp Tuyết Địa) |
| `NPC_CRE_000033` | -19 / 0 | Quái Vật Làm Loạn【Quái Vật Gia Tộc 40】 |
| `NPC_CRE_000033` | 0 / 0 | Mãnh Thú Ảo Cảnh 【Thấp】, Mãnh Thú Ảo Cảnh 【Trung】, Quái Vật Làm Loạn【Quái Nhiệm Vụ Bang Hội 40】, Thủ Lĩnh Gấu Tuyết (Lạp Tuyết Địa) |
| `NPC_CRE_000033` | 54 / 180 | Gấu Đen, Gấu Đen【Sổ Tay Ma Thú】, Gấu Tuyết Tàn Bạo, Gấu Tuyết Tàn Bạo【Sổ Tay Ma Thú】, Gấu Vương (Trầm Thụy Lâm) |
