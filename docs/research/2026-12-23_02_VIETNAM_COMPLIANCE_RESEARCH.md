# Yêu cầu pháp luật với game G1 tại Việt Nam

Prompt 14, bước 1, ngày 2026-12-23. Đây không phải tư vấn pháp lý.

Nguồn chính là văn bản Nghị định 147/2024/NĐ-CP trên [hethongphapluat.com](https://hethongphapluat.com/decree-no-147-2024-nd-cp-dated-november-9-2024-on-management-provision-and-use-of-internet-services-and-cyber-information/dieu-39), đã đọc các Điều 38, 39, 43, 47, 54, 56, 57, 60, 61. Chưa kiểm tra văn bản có bị sửa đổi sau đó không.

## Yêu cầu và hiện trạng

| Yêu cầu | Điều khoản (NĐ 147) | Trong mã hiện nay |
| --- | --- | --- |
| Tài khoản có họ tên, ngày sinh, số di động Việt Nam đã xác thực; chưa xác thực thì không được chơi | 56(1), 39(1)(đ) | Chưa có. `public.accounts` chỉ có email, không có họ tên, ngày sinh, số điện thoại |
| Dưới 16 tuổi: cha mẹ hoặc người giám hộ đăng ký bằng thông tin của họ | 56(1), 39(1)(đ) | Chưa có |
| Dưới 18 tuổi: tối đa 60 phút mỗi game, 180 phút mỗi ngày với mọi game của đơn vị, tính từ 0 giờ đến 24 giờ | 39(1)(e) | Chưa có. RPC `submitAddict` nằm trong nhóm hàm rỗng |
| Cảnh báo "Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe" trên màn hình mỗi 30 phút | 39(1)(g) | Chưa có |
| Phân loại tuổi 18+, 16+, 12+, 00+, hiện liên tục trên màn hình game, quảng cáo và trang web | 38, 54(2)(a) | Chưa có |
| Vật phẩm ảo chỉ dùng trong game, không đổi ra tiền, thẻ hay hàng hóa | 57(4) | Không thấy chức năng đổi ra tiền |
| Người chơi không mua bán vật phẩm, đơn vị ảo, điểm thưởng với nhau | 57(5) | **Có rủi ro:** giao dịch trực tiếp đang bật (`internal/application/trade`) |
| Vật phẩm phải khớp hồ sơ phát hành | 57(1) | Chưa có danh mục |
| Kết nối cổng thanh toán được phép; người chơi xem được lịch sử nạp trong tài khoản | 39(1)(d) | Chưa có, thuộc prompt 13 |
| Có ít nhất một hệ thống máy chủ tại Việt Nam | 54(1) | Chọn ở prompt 17 |
| Lưu thông tin người chơi khi dùng và 6 tháng sau đó | 56(2) | Chưa có quy tắc lưu |
| Ghi đủ tên tài khoản, thời gian dùng, sở hữu vật phẩm và điểm | 39(1)(i) | Thiếu. Bảng `login_history` có nhưng server không ghi; sổ cái thuộc prompt 7 |
| Kiểm duyệt nội dung trong game, có bộ phận giải quyết khiếu nại | 39(1)(h), 54(4), 54(7) | Chưa có. `callGm` trả về rỗng |
| Báo trước 90 ngày khi đóng game, báo cơ quan cấp phép 15 ngày trước | 54(6) | Quy trình, ngoài phần mềm |
| Báo cáo định kỳ 6 tháng (trước 06/6 và 25/11) | 61(2)(a) | Quy trình, ngoài phần mềm |
| Giấy phép G1: doanh nghiệp Việt Nam, đúng ngành nghề, tên miền, năng lực kỹ thuật; tối đa 10 năm | 39 | Chủ dự án và luật sư |
| Quyết định phát hành từng game: giấy phép còn ít nhất 6 tháng, không vi phạm sở hữu trí tuệ; tối đa 5 năm | 43 | Chủ dự án và luật sư. Đang vướng ở [kiểm kê quyền](2026-12-23_01_RIGHTS_INVENTORY_RESEARCH.md) |

## Mức phạt theo Nghị định 174/2026

Có hiệu lực từ 01/7/2026. Các số này lấy từ bài báo của LuatVietnam, tôi chưa đọc được nguyên văn Điều 99 và 101.

- Người chơi mua bán vật phẩm ảo: 2 đến 3 triệu đồng, khoản 3 Điều 101 ([nguồn](https://luatvietnam.vn/tin-van-ban-moi/tu-01-7-2026-mua-ban-vat-pham-ao-trong-game-phat-den-3-trieu-dong-186-109743-article.html)).
- Tổ chức cho đổi vật phẩm ra tiền: 170 đến 200 triệu đồng, khoản 5 Điều 99 ([nguồn](https://luatvietnam.vn/tin-van-ban-moi/tu-01-7-2026-quy-doi-vat-pham-game-ra-tien-co-the-bi-phat-den-200-trieu-dong-186-109228-article.html)).

## Diễn giải của tôi, cần luật sư xác nhận

- Trao đổi vật phẩm lấy vật phẩm, không có tiền, có bị coi là "mua, bán" theo khoản 5 Điều 57 không. Cách an toàn là tắt giao dịch trực tiếp, đấu giá và chuyển gold ở production cho tới khi có câu trả lời.
- Bản thử nội bộ, miễn phí, có mời có cần giấy phép không.

## Chưa xác nhận được

- Luật Bảo vệ dữ liệu cá nhân và nghị định hướng dẫn: chưa đọc được nguyên văn, nên chưa có dòng nào trong bảng. Cần làm trước khi thu họ tên, ngày sinh và số điện thoại.
- Mức phạt khi vận hành G1 không phép, hồ sơ ở Điều 44, và thời hạn lưu log kỹ thuật.
