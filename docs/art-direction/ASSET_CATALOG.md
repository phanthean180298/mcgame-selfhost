# Danh mục hình đã vẽ lại

Tra bảng này trước khi vẽ một quái hay NPC mới: cùng dáng thì đổi màu, không vẽ lại. Bảng do `~/Documents/mcgame-art/dxv-con-lai/dung-lai/danh-muc.py` tạo từ dữ liệu game (25/12/2026).

- Thư mục tính từ `~/Documents/mcgame-art/`; mỗi nơi có `may-tinh/` và `dien-thoai/`, tệp nằm ở `sheets/creature/`.
- Client đổi màu bằng `hue-rotate(màu)` rồi `brightness(sáng%)`, nên một tệp dùng cho mọi màu. Sáng 0 nghĩa là giữ nguyên.
- Trong ngoặc là bản đồ có quái đó trong bảng quái theo bản đồ; không có ngoặc là quái chỉ gọi từ nhiệm vụ, tháp, sự kiện hoặc NPC.
- Hai tệp cùng dáng nhưng khác cỡ: chạy `ghep.mjs` để chuyển hình sang, `tim.mjs` để tìm bản trùng dáng.
- Chân dung 100x100 của các dáng đã vẽ: `dxv-con-lai/chan-dung/art/icons/creature/`.

## Đang vẽ lại (đừng làm nét những thứ này)

Ghi vào đây trước khi vẽ, để hai việc vẽ lại và làm nét không đè lên nhau. Xong thì chuyển xuống các bảng dưới.

| Bản đồ | Nền | Lớp cây che | Hình quái, NPC (`creature/`) | Chân dung (`icons/creature/`) | Từ |
|---|---|---|---|---|---|
| 3, Vân Đài | `maps/3` | `item/SITEM_TREE_030004`, `030007`, `030008`, `030009` | `NPC_FUNC_000010`, `NPC_FUNC_100002`, `NPC_FUNC_400011`, `NPC_CRE_000002`, `NPC_CRE_000004` | `NPC_FUNC_000010`, `NPC_CRE_000002`, `NPC_CRE_000004`, `NPC_CRE_100011` | 25/12/2026 |
**Tình trạng Vân Đài (25/12/2026, 17:11):** đã vẽ và đóng gói xong, mọi file nhẹ hơn bản cũ, **chờ Phan duyệt, chưa vào client**. File nằm ở `~/Documents/mcgame-art/ban-do-3` (`dong-goi`, `chan-dung`, `ban-do/nhe`), ảnh so sánh ở `gui`. Khi Phan duyệt: thêm bản đồ 3 vào ba danh sách trong `client-web/tools/pack/redrawn.ts`, chạy `node tools/pack/run.mjs redrawn` trong `client-web`, xem lại bằng `view` của skill `redraw-map`.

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
