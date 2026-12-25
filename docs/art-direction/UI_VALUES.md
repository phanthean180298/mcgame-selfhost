# Bộ giá trị chung cho giao diện client mới

Phan duyệt ngày 25/12/2026. Giá trị nằm trong [values.css](../../client-web/src/ui/values.css); đây là phần giải thích. Khi khác với [ENTRY_THEME_VALUES.md](ENTRY_THEME_VALUES.md) thì theo file này.

## Dùng trong code

| File trong `client-web/src/ui/` | Việc |
|---|---|
| `values.css` | màu, bo góc, cỡ chữ |
| `frame.css` | hình dáng bảng, nút, tab, ô vật phẩm, nút tròn |
| `frame.ts` | `panel()`, `button()`, `tabs()`, `slot()`, `sign()` |
| `icons/` | 64 icon tròn đã duyệt, gọi bằng tên file: `sign("bag", "Túi đồ", mở)` |

Bảng mới ghép từ các hàm này, không viết màu riêng. Ảnh mẫu và công cụ vẽ ảnh: `~/Documents/mcgame-art/khung-client-web/`.

## Hướng

Giữ kính xanh trong mờ, nút xanh ngọc chữ vàng, tab đang chọn màu vàng, nút đóng tròn đỏ góc phải, nút tiền màu cam, hoa văn cuộn hai bên tiêu đề (G05 đến G08). Khung là HTML và CSS nên nét ở mọi cỡ.

## Quy tắc

| Phần | Quy tắc |
|---|---|
| Bảng | nền trong mờ độ đục 0.88; viền sáng 2, viền tối ngoài 2; bo góc 12 |
| Nút chính | tối đa một nút trong một nhóm; còn lại là nút phụ |
| Nút cam | chỉ cho mua, nạp, tiêu tiền |
| Vùng chạm | nút, tab, nút đóng cao ít nhất 44 px; ô vật phẩm 46 đến 48 px |
| Chữ | Nunito; tiêu đề 20, nút 16, thường 15, nhỏ nhất 13 (số lượng trong ô: 12) |
| Icon chức năng | bộ icon tròn đã duyệt, cỡ 52, tên ở dưới |
| Icon vật phẩm | hình gốc, viền theo phẩm chất |

## Trạng thái nút

| Trạng thái | Cách hiện |
|---|---|
| Rê chuột | sáng hơn 15% |
| Nhấn | tối đi 18% và lún xuống 1 px |
| Tắt | thân xám `#4c4c4c` → `#717171`, chữ `#d5d5d5`, viền xám |
| Đang chọn bằng bàn phím | viền vàng 3 px bên ngoài |

## Khác với theme màn vào game

- Bảng bo góc 12 thay vì 14 và đệm 14 thay vì 30, vì bảng trong game cần chứa nhiều hơn. Màn vào game có thể giữ đệm 30.
- Nút trong game cao 44, chữ 16. Nút lớn ở màn vào game giữ cao 56 và 46.
- Màu nền bảng, viền, nút, chữ: giống nhau.
