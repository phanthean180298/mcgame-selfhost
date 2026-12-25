# Số liệu theme của màn vào game

Lấy từ ảnh mẫu đăng nhập ngày 25/12/2026. **Phan chưa duyệt.** Ảnh và file vẽ: `client-demo/proposals/nhan-dien/` (không nằm trong git). Khi có bảng giá trị chung cho cả client thì theo bảng chung.

Đơn vị là px trên khung 1440x900. Các màu nút lấy từ [COLOR_PALETTE.md](COLOR_PALETTE.md), trừ chỗ ghi "tự chọn".

## Bảng

| Phần | Giá trị |
|---|---|
| Nền | dọc `#2a7f90` → `#164f60`, độ đục 0.86 (tự chọn) |
| Lớp lót và viền ngoài | `#14394E`, độ đục 0.9, rộng hơn bảng 2 mỗi phía |
| Viền sáng | `#8fdbe0`, dày 2 |
| Bo góc | 14, lớp lót 16 |
| Khoảng đệm trong | 30 |

## Ô nhập và ô chọn

| Phần | Giá trị |
|---|---|
| Nền | `#0b3f49`, ô nhập có độ đục 0.85 |
| Viền | `#8fdbe0`, dày 1.5 |
| Ô nhập | cao 52, bo góc 9, chữ cách lề trái 16 |
| Ô chọn | 22x22, bo góc 5 |

## Nút

Từ ngoài vào: viền tối 2, viền sáng 2, thân nút.

| Phần | Nút chính | Nút phụ |
|---|---|---|
| Viền tối | `#14394E` | `#14394E` |
| Viền sáng | `#41BDD4` | `#41BDD4` |
| Thân, trên xuống | `#006D6B` → `#01B49F` → `#01E0BE` | `#00605f` → `#0a9789` (tự chọn) |
| Cao | 56 | 46 |
| Bo góc ngoài / giữa / trong | 10 / 8 / 6.5 | 10 / 8 / 6.5 |
| Cỡ chữ | 25 | 20 |

- Màu cuối của nút chính dịu hơn bản gốc (`#01F5CF`).
- Dải sáng: trắng, độ đục 0.2, cách hai bên 8, cách trên 7, cao 28% nút, bo góc 5.
- Chữ nút: `#FFFA7A`, Nunito 900, viền chữ `#0a3a44` rộng 4 vẽ dưới chữ.
- Khoảng cách giữa hai nút: 12.
- Chưa vẽ trạng thái rê chuột, nhấn và tắt.

## Chữ

| Loại | Màu | Cỡ và độ đậm |
|---|---|---|
| Chữ thường trên bảng | `#f4fbf6` | 17, 700 |
| Chữ gợi ý trong ô nhập | `#bfe3e1` | 19, 700 |

## Icon tròn nhỏ

Theo bộ icon tròn Phan đã duyệt: viền `#5b4232` và `#c9a669`, nền kem `#f8f0dc` → `#dfca9d`, nét `#46302a`. Màu điểm: `#3f9c98`, `#a2453a`, `#cfa968`, `#e6d0a0`, `#f6ecd4`, `#aab1ae`. Cỡ 50 cạnh ô nhập, 62 ở góc màn hình.

## Nền

Tranh gốc của màn đăng nhập, không phủ tối.
