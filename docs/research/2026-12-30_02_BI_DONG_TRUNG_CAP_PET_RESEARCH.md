# Kỹ năng bị động trung cấp của pet

30/12/2026. Chưa đổi số nào. Đường nhận sách chờ Phan duyệt.

## Kết luận

Dữ liệu gốc có đủ 11 kỹ năng trung cấp, mỗi kỹ năng 3 mức, và 11 cuốn sách (1386 đến 1396). Máy chủ dạy và cộng đúng (`internal/application/pet/passive_books_test.go`). Thứ thiếu là chỗ nhận sách.

## Giá trị

Sơ cấp 5 / 7 / 10%, trung cấp 7 / 10 / 14%, cao cấp 10 / 14 / 18%, siêu cấp 22 / 31 / 42% (`TBL_SKILL`, `TBL_BUFF`). Trang cũ tiếng Trung ghi cùng số sơ cấp 5 / 7 / 10%; không trang nào đọc được ghi số trung cấp.

| Sách | Kỹ năng (mức 1 đến 3) | Chỉ số |
|---|---|---|
| 1386 | Thụ Bì Ngoại Sáo (3343 đến 3345) | HP |
| 1387 | Trí Tuệ Thiên Nhiên (3346 đến 3348) | MP |
| 1388 | Thú Tính Tỉnh Ngộ (3349 đến 3351) | tấn công vật lý |
| 1389 | Cổ Long Chi Hồn (3352 đến 3354) | tấn công ma pháp |
| 1390 | Ngạnh Xác Hóa (3355 đến 3357) | phòng ngự vật lý |
| 1391 | Vẻ Ngoài Yếu Ớt (3358 đến 3360) | phòng ngự ma pháp |
| 1392 | Tinh Thần Tập Trung (3361 đến 3363) | chính xác |
| 1393 | Trực Giác Dã Thú (3364 đến 3366) | né tránh |
| 1394 | Báo Chi Tấn Tiệp (3367 đến 3369) | tốc độ |
| 1395 | Vỏ Ngoài Phóng Điện (3370 đến 3372) | giảm sát thương vật lý |
| 1396 | Long Lân Chi Giáp (3373 đến 3375) | giảm sát thương ma pháp |

## Luật

- Pet từ trung cấp (`q_level` 2) trở lên. 1395 và 1396 không dành cho hệ Long. Sách không đòi cấp của pet (`propl_num`, `req_class`).
- Một pet học được một cuốn sơ cấp và một cuốn trung cấp của cùng kỹ năng, không học hai cuốn cùng bậc: nhà thiết kế trả lời ở mc.lezi.com/plan_list.php?tid=&curpage=7. Trang đó không nói rõ hai cuốn có cộng dồn; máy chủ của ta cộng dồn.
- Lên mức bằng Sách Huấn Luyện theo bậc của pet: 1 cuốn, rồi 3 cuốn.

## Chỗ nhận

| Chỗ | Bản gốc | Đang chạy |
|---|---|---|
| Thương Nhân Thần Bí, sách 80 vàng | chắc chắn một cuốn sơ cấp, có cơ hội được trung cấp, không ghi tỉ lệ (mc.lezi.com/info.php?id=1764) | đang đóng; mã chỉ cho sơ cấp 1370 |
| Tiệm 81, thẻ Skill | 9 cuốn giá 1.088 vàng, ở trạng thái ẩn (`st` 5); không có 1395, 1396 | ẩn |
| Boss 452 và 727 | 1386, 1391, 1395, tỉ lệ 1/50.000 mỗi cuốn | như gốc |
| Túi 3012 | một cuốn trung hoặc cao cấp, không ghi tỉ lệ (web.4399.com) | không mở được, chưa có ruột |

## Chưa xem được

Server mẫu cần Phan đăng nhập. Trang snsfun.com/mlxt/201006/4346.html (danh sách sách bị động từ rương) lỗi 504 và archive.org từ chối. Drive không có bảng sách bị động.
