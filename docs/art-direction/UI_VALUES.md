# Bộ giá trị chung cho giao diện client mới

Phan duyệt ngày 25/12/2026. Giá trị nằm trong [values.css](../../client-web/src/ui/values.css); đây là phần giải thích. Khi khác với [ENTRY_THEME_VALUES.md](ENTRY_THEME_VALUES.md) thì theo file này.

## Dùng trong code

| File trong `client-web/src/ui/` | Việc |
|---|---|
| `values.css` | màu, bo góc, cỡ chữ |
| `frame.css` | chỗ đứng và cỡ của bảng, nút, tab, ô vật phẩm |
| `original.css`, `original/*.webp` | hình khung, nút, tab, ô của bản gốc đã làm nét gấp đôi (50 hình, 77 KB) |
| `original.ts` | `originalWindow()`: cửa sổ theo đúng chỗ của bản gốc; `at()`, `tipOf()`, `pager()`, `tick()` |
| `frame.ts` | `panel()`, `button()`, `tabs()`, `slot()`, `sign()` |
| `icons.webp`, `icons.json` | tấm icon và danh sách vị trí, gọi bằng tên: `sign("bag", "Túi đồ", mở)` |

Bảng mới ghép từ các hàm này, không viết màu riêng. Ảnh mẫu và công cụ vẽ ảnh: `~/Documents/mcgame-art/khung-client-web/`.

## Hướng

**Từ 15:27 ngày 25/12/2026 (Phan): trả bảng về bố cục gốc, chỉ sửa hiển thị và làm nét.** Hướng này thay cho khung vẽ mới (phương án B lúc 14:27, vẫn còn trong lịch sử git từ `f6103ce5`).

- Bố cục đo từ tệp gốc (chỗ, cỡ, màu chữ), không làm theo trí nhớ. Trong `originalWindow()` mỗi đơn vị là một chấm của bản gốc, cả cửa sổ được phóng to hoặc thu nhỏ cho vừa màn hình (nhiều nhất 1,35 lần).
- Hình khung lấy từ hình gốc rồi làm nét, không vẽ lại. Chữ là chữ thật (Tahoma như bản gốc từ 29/12), không nằm trong hình.
- Điện thoại cầm dọc: bảng gốc quá rộng thì giữ đủ các phần, chỉ xếp hai cột, để chữ còn đọc được.
- Công cụ: `~/Documents/mcgame-art/khung-goc/lam.mjs`.

## Quy tắc

| Phần | Quy tắc |
|---|---|
| Bảng | khung gốc bản nét, đầu bảng cao 31 chấm gốc |
| Nút chính | tối đa một nút trong một nhóm; còn lại là nút phụ |
| Nút cam | chỉ cho mua, nạp, tiêu tiền |
| Vùng chạm | nút, tab, nút đóng cao ít nhất 44 px; ô vật phẩm 46 đến 48 px |
| Chữ | Tahoma như bản gốc (từ 29/12); tiêu đề 20, nút 16, thường 15, nhỏ nhất 13 (số lượng trong ô: 12) |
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
