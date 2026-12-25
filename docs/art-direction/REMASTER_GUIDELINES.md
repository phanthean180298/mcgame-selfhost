# Quy tắc remaster

Triết lý: **Same soul, better execution.** Mã ảnh: xem [ASSET_INVENTORY.md](ASSET_INVENTORY.md).

## Chiến lược

1. Đặt hình mới lên hình gốc ở cùng cỡ: đường bao, điểm đặt chân và hướng nhìn phải trùng.
2. Vẽ ở cỡ gấp đôi hoặc gấp ba, rồi luôn xem lại ở cỡ thật trong game.
3. Thêm chi tiết nơi mắt nhìn vào: mặt, tay, vũ khí, cửa nhà. Để yên các mảng nghỉ.
4. Làm trọn một bản đồ (cảnh, quái, NPC) trước khi sang bản đồ khác, để không lẫn hai phong cách.
5. Bản gốc luôn còn và bật lại được bằng `?icons=goc`.

## Nhân vật, NPC và quái: hướng mới

Phan quyết định lúc 14:16 ngày 25/12/2026, ở luồng "Vẽ lại quái và bản đồ". Phần này **thay** các quy tắc cũ cho nhân vật, NPC và quái. Bảng, nút, icon và bản đồ không đổi hướng. Chưa có hình nào được duyệt.

> Đừng đồ lại hay làm nét ảnh cũ. Hãy vẽ lại từ đầu, ảnh cũ chỉ để tham chiếu dáng, màu và đặc điểm nhận dạng.
>
> PHONG CÁCH: anime cute, kiểu game JRPG chibi
> - Mắt to, có tròng, đồng tử và đốm sáng. Mũi, miệng tối giản.
> - Viền mảnh, dùng màu đậm hơn của chính vùng đó, không dùng đen tuyền.
> - Tô cel-shading 2-3 tông, bóng có mép rõ, không gradient bóng nhựa.
> - Màu tươi, trong. Ánh sáng từ trên bên trái.
>
> KỸ THUẬT: giữ kích thước, số frame, điểm neo. Mặt và phụ kiện đồng nhất giữa các frame. Phải rõ mặt ở cỡ trong game.

Mô tả riêng của Phan:

- **NPC tóc tím (A Vũ):** giữ tóc đuôi ngựa, lọn tóc che một mắt, khăn xanh ngọc, áo nâu, giày vàng. Thần thái lạnh, bí ẩn, không cười kiểu mẫu.
- **Nấm Xanh:** giữ mũ xanh đốm kem, thân hồng, ria cong, miệng há màu xanh lá. Mắt tròn to, đơn giản, không lông mi. Ria nằm gọn dưới mũi. Biểu cảm ông cụ non, ngơ ngác.

Lỗi của bản trước theo lời Phan: "mặt giống clipart, viền đen quá dày, bóng như nhựa, mất chất riêng".

Cách làm: một khung mỗi hình trước, hai phương án, chờ Phan chọn rồi mới làm tiếp.

**Cần để ý:** trong các bản đồ gốc đã xem, bóng đổ về phía dưới bên trái, tức ánh sáng đến từ bên phải. Nhân vật theo hướng mới được chiếu từ bên trái. Khi xem mẫu nên đặt hình lên bản đồ thật để biết có lệch không.

## Theo từng nhóm

| Nhóm | Làm | Không làm |
|---|---|---|
| Nhân vật, NPC, quái | vẽ lại từ đầu theo hướng mới ở trên | mất dáng, màu hay đặc điểm nhận dạng; thêm vũ khí hay phụ kiện không có trong hình gốc |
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

- Đổi phong cách: tả thực, vector phẳng, 3D thời gian thực. Anime và chibi chỉ dùng cho nhân vật, NPC và quái, không dùng cho cảnh, bảng hay icon.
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
