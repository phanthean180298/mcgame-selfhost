# Danh mục hình đã vẽ lại

Tra bảng này trước khi vẽ một quái hay NPC mới: cùng dáng thì đổi màu, không vẽ lại. Bảng do `~/Documents/mcgame-art/dxv-con-lai/dung-lai/danh-muc.py` tạo từ dữ liệu game (25/12/2026).

- Thư mục tính từ `~/Documents/mcgame-art/`; mỗi nơi có `may-tinh/` và `dien-thoai/`, tệp nằm ở `sheets/creature/`.
- Client đổi màu bằng `hue-rotate(màu)` rồi `brightness(sáng%)`, nên một tệp dùng cho mọi màu. Sáng 0 nghĩa là giữ nguyên.
- Trong ngoặc là bản đồ có quái đó trong bảng quái theo bản đồ; không có ngoặc là quái chỉ gọi từ nhiệm vụ, tháp, sự kiện hoặc NPC.
- Hai tệp cùng dáng nhưng khác cỡ: chạy `ghep.mjs` để chuyển hình sang, `tim.mjs` để tìm bản trùng dáng.
- Chân dung 100x100 của các dáng đã vẽ: `dxv-con-lai/chan-dung/` và `ban-do-<số>/chan-dung/`, bên trong là `art/icons/creature/`.

## Đang vẽ lại (đừng làm nét những thứ này)

Ghi vào đây trước khi vẽ, để hai việc vẽ lại và làm nét không đè lên nhau. Xong thì chuyển xuống các bảng dưới.

| Bản đồ | Nền và lớp cây che | Hình quái, NPC (`creature/`) | Từ |
|---|---|---|---|
| 4, Thiện Tĩnh Địa | cả bản đồ | mọi quái, NPC trong bản đồ | 25/12/2026 |
| 5, Lê Dương Thôn | cả bản đồ | mọi quái, NPC trong bản đồ | 25/12/2026 |
| 6, Lê Dương Nam | cả bản đồ | mọi quái, NPC trong bản đồ | 25/12/2026 |

Phan duyệt ngày 25/12/2026: vẽ tiếp theo số cho đến khi ChatGPT báo giới hạn. Bản đồ xong vẫn chờ Phan xem rồi mới vào client.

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
| `NPC_CRE_001060` | CHƯA VẼ: cần thêm tư thế đánh, chạy, mặt sau | bản cũ |  |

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
