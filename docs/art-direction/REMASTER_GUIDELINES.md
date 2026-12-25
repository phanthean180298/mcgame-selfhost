# Quy tắc remaster

Triết lý: **Same soul, better execution.** Mã ảnh: xem [ASSET_INVENTORY.md](ASSET_INVENTORY.md).

## Chiến lược

1. Đặt hình mới lên hình gốc ở cùng cỡ: đường bao, điểm đặt chân và hướng nhìn phải trùng.
2. Vẽ ở cỡ gấp đôi hoặc gấp ba, rồi luôn xem lại ở cỡ thật trong game.
3. Thêm chi tiết nơi mắt nhìn vào: mặt, tay, vũ khí, cửa nhà. Để yên các mảng nghỉ.
4. Làm trọn một bản đồ (cảnh, quái, NPC) trước khi sang bản đồ khác, để không lẫn hai phong cách.
5. Bản gốc luôn còn và bật lại được bằng `?icons=goc`.

## Theo từng nhóm

| Nhóm | Làm | Không làm |
|---|---|---|
| Nhân vật, quái | tăng độ nét, sạch viền, giữ khối dựng 3D mềm | đổi dáng, thêm vũ khí hay phụ kiện không có trong hình gốc |
| Cảnh | vẽ lại vật liệu, giữ bố cục và hướng bóng | dời nhà, đổi lối đi, đổi sông |
| Giao diện | nét hơn, chữ rõ hơn | nền đục tối, dời các cụm chính |
| Icon vật phẩm | tăng độ phân giải, giữ hình | đổi biểu tượng |
| Hiệu ứng | mép mượt, giữ thời lượng | thêm bloom, hạt, rung màn hình |

## Bài học từ ảnh R

- **Nên học:** giữ gần nguyên bố cục bản đồ (S01), giữ thứ tự trong túi và bảng Pet (R04, R07), chữ dễ đọc.
- **Cẩn thận:** nhà gốc được thay bằng nhà sàn khác hẳn (R16, R17). Đẹp nhưng không còn là ngôi nhà cũ.
- **Cẩn thận:** hai cách vẽ khác nhau trong cùng một game: bản đồ thế giới viền đậm kiểu hoạt hình (R12 đến R14), cảnh lại vẽ chi tiết (R16 đến R19).
- **Cẩn thận:** Gấu Đen Khổng Lồ (R24) chi tiết hơn hẳn Nấm Xanh (R22), đứng cạnh nhau sẽ lệch.
- **Không làm:** sao chép hình của bản này.

## Tuyệt đối tránh

- Đổi phong cách: anime, tả thực, chibi hơn, vector phẳng, 3D thời gian thực.
- Lạm dụng gradient, bloom, glow, hạt.
- Thêm chi tiết chỉ để trông phức tạp.
- Coi nhiễu JPEG và răng cưa là phong cách.
- Ghi đè file gốc trong `frontend/s`.

## Cốt truyện Việt Nam đi cùng remaster thế nào

Cốt truyện "Uống nước nhớ nguồn" đã được duyệt. Để không phá phần LOCKED, đề xuất:

- Đưa vào lời thoại, nhiệm vụ, tên và vật nhỏ trong cảnh (lu nước, chiếu, nón treo) trước.
- NPC mới hoặc trang phục mới là hình **thêm**, không thay NPC cũ.
- Quái cũ giữ nguyên dáng.

Bốn bản vẽ thử quái trong `client-demo/proposals/quai-xuat-van` không đạt quy tắc này: đổi dáng, thêm nón và vũ khí, vẽ vector viền dày, và Nấm Xanh sai màu. Đề xuất bỏ.
