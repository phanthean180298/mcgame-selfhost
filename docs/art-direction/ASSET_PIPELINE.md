# Quy trình làm asset

Quy trình đề xuất, chưa chạy. Chỉ bắt đầu sau khi Phan duyệt.

## Các bước

1. **Lấy bản gốc.** Trích hình, ghi kích thước, điểm đặt chân, mã màu, danh sách khung. Không sửa trong `frontend/s`.
2. **Phiếu asset.** Ghi phần LOCKED, ENHANCE và ảnh tham chiếu.
3. **Một hình mẫu.** Làm một hình đứng; đặt cạnh và chồng lên bản gốc.
4. **Phan duyệt hình mẫu.** Chưa duyệt thì không làm tiếp.
5. **Làm đủ hình.** Giữ số khung và nhãn động tác, rồi ghép tấm cho máy tính và điện thoại.
6. **Kiểm tra** theo [QUALITY_CHECKLIST.md](QUALITY_CHECKLIST.md), gồm xem trong game ở cỡ thật.
7. **Phan duyệt trong game**, rồi mới đưa vào client.
8. **Quay lại được.** Bản mới nằm riêng, bản gốc vẫn bật lại được (trong `client-demo` là `?icons=goc`).

## Khối lượng thật

704 khung của một con quái không có nghĩa là 704 hình vẽ. Số hình khác nhau đọc từ file:

| Hình | Số hình cần vẽ |
|---|---|
| Nấm Xanh, Kẻ Lang Thang, Nấm Bướm Hồng | 20 mỗi con |
| Thỏ Lưu Manh | 19 |
| Nam người chơi (mẫu 000001) | 74 |
| Rồng tím (100027) | 68 |

Một phần trong số này có thể là ảnh nhòe chuyển động tạo từ hình khác; cần xem từng hình khi lập phiếu.

## Dạng file giao cho client mới

Client mới đi theo hướng: cảnh và nhân vật vẽ bằng WebGL (PixiJS), hình ghép sẵn thành tấm lớn; bảng, nút và chữ là HTML; điện thoại có bộ hình riêng nhỏ hơn. Dạng file theo mục "Dạng file đã ghép" trong [client-web.md](../memory/client-web.md): `art/sheets/<tên>.json` kèm tấm hình, `art/maps/<id>.json`, `.jpg` và `.bin`. Các con số dưới đây là đề xuất.

**Nhân vật, NPC, quái**

- Mỗi mẫu giao một tấm hình ghép sẵn và một file JSON ghi vị trí từng hình, điểm đặt chân, nhãn động tác và thứ tự khung.
- Chỉ ghép các hình khác nhau (Nấm Xanh: 20), không ghép đủ 704 khung. Hướng lật gương thì ghi là lật, không thêm hình.
- Chừa khoảng trống ít nhất 2 px quanh mỗi hình để không lem màu. Mỗi cạnh của tấm không quá 2048 px.
- Quái cùng dáng khác màu dùng chung một tấm; client xoay màu theo mã.
- Thứ tự và thời lượng khung giữ như bản gốc.

**Bản đồ**

- Client hiện nạp mỗi bản đồ một ảnh `.jpg`. Nếu bản remaster lớn hơn nhiều thì đề xuất cắt thành ô với luồng làm client.
- Tọa độ vẫn tính theo kích thước bản đồ gốc.

**Bảng, nút, icon (HTML)**

- Màu, bo góc, cỡ chữ và trạng thái nút: [UI_VALUES.md](UI_VALUES.md).
- Nút và khung: SVG hoặc CSS co giãn được, có đủ trạng thái thường, rê chuột, nhấn, tắt. Không có chữ nằm trong hình.
- Màu lấy từ biến CSS, giá trị theo [COLOR_PALETTE.md](COLOR_PALETTE.md).
- Icon nút: bộ gốc làm nét, ghép thành `icons.webp` và `icons.json`, xem [UI_VALUES.md](UI_VALUES.md). Icon vật phẩm: ảnh nền trong suốt, ghép thành tấm theo nhóm.
- Không viết thêm code khung hay icon chỉ dùng được trong `client-demo/`.

**Hai bộ kích thước**

| Bộ | Cỡ hình | Dùng cho |
|---|---|---|
| Máy tính | gấp đôi cỡ hiển thị gốc | màn hình lớn |
| Điện thoại | bằng nửa bộ máy tính mỗi chiều | màn hình nhỏ, máy yếu |

Cả hai xuất từ cùng một hình nguồn, cùng tên khung, chỉ khác tỷ lệ. Kiểm tra bộ điện thoại riêng: hình nhỏ vẫn phải nhận ra được.

## Kỹ thuật cần giữ

- Nhân vật và quái: hình có nền trong suốt, giữ điểm đặt chân, chịu được phép xoay màu của game. Vẽ hình theo **màu trong file**, kiểm tra theo **màu trong game**.
- Bản đồ: giữ đúng kích thước tọa độ. Nếu dùng ảnh lớn hơn, phần hiển thị phải co về kích thước cũ.
- Nút: giữ vùng co giãn chín phần.
- Bộ nhớ: ảnh gấp đôi mỗi chiều tốn gấp bốn bộ nhớ. Đo trên điện thoại trước khi làm hàng loạt.

## Công cụ: cần quyết định

Cách phóng to và làm sạch **không còn dùng** cho nhân vật, NPC và quái (Phan, 14:16 ngày 25/12/2026); vẫn dùng được cho icon.

Tôi vẽ được hình bằng mã (khung, nút, icon). Tôi **không có** công cụ vẽ tranh chi tiết như cảnh vật hay nhân vật dựng khối. Hai cách khả thi:

| Cách | Hợp với | Lưu ý |
|---|---|---|
| Phóng to và làm sạch từ hình gốc | nhân vật, quái, icon | giữ bản sắc tốt nhất; cần thử xem có đủ đẹp không |
| Họa sĩ, hoặc công cụ tạo ảnh Phan chọn, vẽ đè lên hình gốc | cảnh, nhà, chân dung | đẹp hơn, tốn hơn; phải kiểm soát chặt dáng và màu |

## Quyền sử dụng

Quyền thương mại với hình gốc chưa xác nhận (`docs/memory/production-goal.md`). Remaster giữ sát bản gốc thì vẫn phụ thuộc quyền này, nên cần rõ trước khi phát hành.
