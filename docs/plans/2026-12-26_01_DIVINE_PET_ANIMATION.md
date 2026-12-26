# Vẽ lại chuyển động thần thú và hiệu ứng chiêu bẩm sinh

Mẫu đứng yên của 9 thần thú đã duyệt ngày 26/12/2026. Kế hoạch này chờ duyệt trước khi vẽ.

## Mục tiêu

- Mỗi thần thú có đủ mọi tư thế của bản gốc theo mẫu mới, chiến hơn, cùng nhịp chuyển động.
- Mỗi chiêu bẩm sinh có hiệu ứng riêng. Hiện nay chúng dùng chung hiệu ứng với kỹ năng thường.
- Không tệp nào nặng hơn bản cũ. Hình cũ được giữ để quay lại.

## Khối lượng (đếm từ tệp gốc)

Mỗi thần thú nhìn được 8 hướng. Đứng 3 đến 4 hình và chạy 4 hình ở cả 8 hướng; đánh 3, ngã 1, trúng đòn 1, thủ 1, ra chiêu 3 ở 2 hướng trong trận.

| Thần thú | Số tư thế | Bản tiến hóa |
|---|---|---|
| Kỳ Kỳ | 74 | 74 |
| Camy | 76 | 68 |
| Thỏ Baby | 68 | 68 |
| Kim Hổ | 68 | 76 |
| Thần Long Viễn Cổ | 68 | 76 |
| Hoàng Tử Thiên Sứ | 68 | 68 |
| Công Chúa Ác Ma | 68 | 68 |
| Tân Niên Kim Ngưu | 68 | dùng chung hình |
| Tân Niên Tiểu Ngưu (4 màu, một bộ hình) | 104 | không có |

Tổng 1.160 tư thế. Mỗi tờ ChatGPT vẽ được 7 đến 12 tư thế, nên cần khoảng 180 tờ, tính cả tờ phải vẽ lại khoảng 215.

## Hiệu ứng chiêu bẩm sinh

| Thần thú | Chiêu | Loại | Đang hiện | Đề xuất |
|---|---|---|---|---|
| Kỳ Kỳ | Huyết Cuồng Loạn | chủ động, đánh một mục tiêu | hiệu ứng ám dùng chung | bùa Naga đỏ xoay quanh mục tiêu, rắn máu cuộn lên rồi cắn xuống |
| Kỳ Kỳ | Truyền Nhân Naga | bị động | chưa có riêng | vảy rắn lóe lên khi gây trạng thái |
| Camy | Khoá Linh Hồn | chủ động, khóa | hiệu ứng phong ấn dùng chung | sóng âm xanh tím, xúc tu nước thắt lại thành khóa |
| Thỏ Baby | Nhịp Đập Trái Tim | chủ động, đánh một mục tiêu | hiệu ứng nổ dùng chung | tim hồng đập hai nhịp rồi vỡ, sóng xung kích hồng |
| Thỏ Baby | Hào Quang May Mắn | chủ động, che chắn | hiệu ứng chúc phúc dùng chung | vòng sáng cỏ bốn lá và trăng vàng khép thành khiên |
| Hoàng Tử Thiên Sứ | Duy Trì Tín Ngưỡng | chủ động, tăng lực | hiệu ứng chúc phúc dùng chung | đôi cánh sáng mở ra, lông vũ bay lên |
| Công Chúa Ác Ma | Năng Lượng Oanh Tạc | chủ động, đánh tất cả | hiệu ứng bom dùng chung | cầu ma lực tím rơi xuống, nổ thành cánh quạ đen tím |
| Kim Hổ | Huyết Mê | bị động | chưa có riêng | vệt máu đỏ quay về hổ khi hút máu |
| Thần Long Viễn Cổ | Phản Kích Trung Cấp | bị động | chưa có riêng | vuốt rồng chém ngược khi phản kích |

- Tân Niên Kim Ngưu và Tiểu Ngưu không có chiêu bẩm sinh trong dữ liệu gốc, nên không vẽ thêm.
- Phản Kích Trung Cấp là chiêu Đinh Long cũng có. Hiệu ứng vuốt rồng chỉ hiện cho Thần Long.
- Máy chủ có báo cho client lúc chiêu bị động phát tác hay không thì chưa kiểm tra. Chiêu nào không báo thì chưa hiện được, và cần luồng code làm thêm.
- Mỗi hiệu ứng là một tờ khoảng 12 hình, nặng tối đa bằng hiệu ứng dùng chung mà nó thay. Tệp chỉ tải khi chiêu được dùng.

## Các bước

1. **Kỳ Kỳ, làm mẫu trọn bộ:** 74 tư thế, hiệu ứng Huyết Cuồng Loạn. Cân dung lượng: tối đa 241 KB như bản cũ. Gửi hình động các hướng và cảnh ra chiêu. Chờ duyệt.
2. **Camy và Thỏ Baby**, cùng ba chiêu chủ động. Chờ duyệt.
3. **Kim Hổ, Thần Long, Kim Ngưu, Tiểu Ngưu.** Chờ duyệt.
4. **Hoàng Tử Thiên Sứ và Công Chúa Ác Ma**, cùng hai chiêu. Chờ duyệt.
5. **Bản tiến hóa của 7 con:** gửi mẫu đứng yên trước, duyệt xong mới vẽ chuyển động.
6. **Hiệu ứng bị động**, sau khi biết chiêu nào hiện được.

Sau mỗi lần duyệt, nhóm đó được ốp vào client và xem thử trong trận. Chạy trận bằng nhân vật thật thì báo kế hoạch thử trước.

## Cách giữ một con giống nhau ở mọi tờ

- Tờ đầu tiên là 8 hướng đứng yên của mẫu đã duyệt. Mọi tờ sau dùng tờ này làm hình mẫu.
- Mỗi tờ là một hướng: đứng và chạy. Tư thế trong trận có tờ riêng.
- Mô tả từng bộ phận, chất liệu, hoa văn theo mục "Detail" của skill `redraw-map`.
- Tay cầm vũ khí phải đúng bên ở cả 8 hướng, nên không lật gương hình người. Bò, hổ và rồng chỉ lật gương khi hai bên giống hệt nhau.
- Chân đặt đúng điểm của bản gốc để không trượt khi chạy.

## Rủi ro

- Mẫu mới to và nhiều chi tiết hơn hình gốc, trong khi dung lượng bị chặn. Bước 1 cho biết còn nét hay không. Nếu mờ thì giảm bớt chi tiết nhỏ, không tăng dung lượng.
- Kỳ Kỳ có đuôi rắn và đao dài: nếu vượt khung của bản gốc thì thanh máu và tên có thể lệch, phải xem trong trận.
- Bốn màu của Tiểu Ngưu do client đổi màu từ một bộ hình, nên phải xem cả bốn màu.

## Ngoài phạm vi

Các thần thú khác trong danh sách 71 bộ hình, chờ làm xong 9 con này.
