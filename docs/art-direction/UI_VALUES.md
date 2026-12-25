# Bộ giá trị chung cho giao diện client mới

Phan duyệt ngày 25/12/2026. Giá trị nằm trong [values.css](../../client-web/src/ui/values.css); đây là phần giải thích. Khi khác với [ENTRY_THEME_VALUES.md](ENTRY_THEME_VALUES.md) thì theo file này.

## Dùng trong code

| File trong `client-web/src/ui/` | Việc |
|---|---|
| `values.css` | màu, bo góc, cỡ chữ |
| `frame.css` | hình dáng bảng, nút, tab, ô vật phẩm, nút tròn |
| `frame.ts` | `panel()`, `button()`, `tabs()`, `slot()`, `sign()` |
| `icons.webp`, `icons.json` | tấm icon và danh sách vị trí, gọi bằng tên: `sign("bag", "Túi đồ", mở)` |

Bảng mới ghép từ các hàm này, không viết màu riêng. Ảnh mẫu và công cụ vẽ ảnh: `~/Documents/mcgame-art/khung-client-web/`.

## Hướng

Giữ kính xanh trong mờ, nút xanh ngọc chữ vàng, tab đang chọn màu vàng, nút đóng tròn đỏ góc phải, nút tiền màu cam, hoa văn cuộn hai bên tiêu đề (G05 đến G08). Khung là HTML và CSS nên nét ở mọi cỡ.

## Quy tắc

| Phần | Quy tắc |
|---|---|
| Bảng | nền trong mờ độ đục 0.88; viền và hoa văn góc từ `client-web/src/ui/frame.webp` (13 KB, dùng chung mọi bảng), cùng kiểu với màn đăng nhập; đầu bảng cao 50. Phan chọn lúc 14:27 ngày 25/12/2026 (phương án B) |
| Nút chính | tối đa một nút trong một nhóm; còn lại là nút phụ |
| Nút cam | chỉ cho mua, nạp, tiêu tiền |
| Vùng chạm | nút, tab, nút đóng cao ít nhất 44 px; ô vật phẩm 46 đến 48 px |
| Chữ | Nunito; tiêu đề 20, nút 16, thường 15, nhỏ nhất 13 (số lượng trong ô: 12) |
| Icon chức năng | bộ gốc được làm nét (đang làm). Bộ icon tròn chỉ là tạm, sẽ được thay |
| Icon vật phẩm | hình gốc, viền theo phẩm chất |

## Trạng thái nút

| Trạng thái | Cách hiện |
|---|---|
| Rê chuột | sáng hơn 15% |
| Nhấn | tối đi 18% và lún xuống 1 px |
| Tắt | thân xám `#4c4c4c` → `#717171`, chữ `#d5d5d5`, viền xám |
| Đang chọn bằng bàn phím | viền vàng 3 px bên ngoài |

## Khác với theme màn vào game

- Bảng đệm 18 thay vì 30, vì bảng trong game cần chứa nhiều hơn. Màn vào game có thể giữ đệm 30.
- Nút trong game cao 44, chữ 16. Nút lớn ở màn vào game giữ cao 56 và 46.
- Màu nền bảng, viền, nút, chữ: giống nhau.

## Thay bộ icon

Chỉ thay hai file `icons.webp` và `icons.json`, giữ nguyên tên icon. Không cần sửa code.

- `icons.json`: `scale` (tấm gấp mấy lần cỡ hiển thị, hiện là 2), `width` và `height` của tấm, `icons["tên"] = [x, y, rộng, cao]` tính bằng điểm ảnh của tấm. Mỗi icon có thể rộng khác nhau.
- `worded`: tên các icon đã có chữ trong hình. Những icon này không hiện tên ở dưới; trình đọc màn hình vẫn đọc được tên.
- Công cụ ghép: `node ~/Documents/mcgame-art/khung-client-web/pack-icons.mjs <dự án> <thư mục hình> client-web/src/ui <chiều cao hiển thị> <icon có sẵn chữ>`. Phần cuối là `all` hoặc các tên cách nhau bằng dấu phẩy. Tên file hình là tên icon. Nhận svg, png, webp.
- Danh sách tên và hình gốc tương ứng: `client-demo/icons/list.ts`.
- Bộ tạm có 65 icon, tấm nặng khoảng 220 KB. Bộ mới nên không nặng hơn nhiều.
