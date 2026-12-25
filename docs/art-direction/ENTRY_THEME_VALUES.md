# Theme của màn vào game

**Phan duyệt ngày 25/12/2026** (bản 2: chữ kim loại, quả cầu nước trong hoa sen, bảng kính có viền đôi). Bản đầu, phẳng và dùng font thường, đã bị loại vì "trông quá AI và đơn giản".

## Hình

Tất cả tự vẽ bằng công cụ riêng, nằm trong `client-web/src/ui/entry/`. File vẽ: `client-demo/proposals/nhan-dien/ban-2/nguon-ve.tgz` (không nằm trong git).

| File | Dùng cho | Cách đặt |
|---|---|---|
| `logo.webp` | logo Vô Ưu Đại Lục, 900x606, nền trong | rộng tối đa 560 |
| `icon.webp` | biểu tượng trên thẻ trình duyệt | |
| `frame.webp` | khung bảng có hoa văn góc | `border-image` cắt 140, vẽ rộng 70 |
| `button.webp` | nút chính | `border-image` cắt 40 60, vẽ rộng 20 30 |
| `water.webp`, `left.webp`, `right.webp`, `tip.webp` | màn chuyển vào bản đồ | mỗi lớp trượt riêng |

Tranh nền đăng nhập là hình gốc, không vào git. Lấy ra bằng `node tools/pack/entry.mjs`.

## Màu

| Phần | Giá trị |
|---|---|
| Kính của bảng, trên xuống | `#3aa3b4` → `#1c6f86` → `#114c64` → `#0c3550`, độ đục 0.9 |
| Viền sáng của bảng | `#1a7f92` → `#d3fbf4`, nằm trong viền tối `#04222e` |
| Hoa văn góc | `#0b3d50` → `#58c4cc` → `#f2fffc` |
| Ô nhập, thẻ nhân vật | `#072c3a` → `#0d4558`, viền `#58b8c0`, ngoài cùng `#062531` |
| Thân nút chính | `#005f60` → `#019c8c` → `#04cfb1` → `#0af0cf` |
| Viền nút | `#1f93ad` → `#a6f3f2`, đinh vàng hai đầu |
| Chữ nút | `#fffa7a`, viền chữ `#06323a` |
| Chữ vàng của logo | `#5e1d08` → `#dd8a1e` → `#ffc845` → `#fffbe6` |
| Chữ bạc của logo | `#4a5f8c` → `#8fb3cf` → `#fffdf2` |

Màu chữ thường, chữ tiêu đề và cỡ chữ theo [UI_VALUES.md](UI_VALUES.md).
