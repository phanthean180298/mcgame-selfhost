# Nostalgia DNA

Điều gì làm người chơi cũ nhận ra game trong vài giây. Mã ảnh: xem [ASSET_INVENTORY.md](ASSET_INVENTORY.md).

Phan duyệt bảng phân loại ngày 25/12/2026.

Quyết định thêm của Phan lúc 14:02 ngày 25/12/2026:

> "quay lại bộ gốc, làm nét lại hoàn toàn / bảng biểu thì làm theo phong cách mới / nhưng tôi muốn người chơi vào game nhìn phải thấy giống game ngày xưa nhưng đẹp hơn rất nhiều / vẫn đảm bảo việc game k bị nặng lên nhiều"

Nghĩa là: icon nút quay về bộ gốc và được làm nét; bảng biểu theo kiểu mới trong [UI_VALUES.md](UI_VALUES.md); dung lượng là một tiêu chí nghiệm thu.

 Phần "người chơi nhớ gì" là [SUY LUẬN] từ hình ảnh, chưa hỏi người chơi thật.

## Ba giây đầu tiên

1. Đầm nước xanh lơ, hoa sen hồng và lá chuối to (G02, G03).
2. Nhân vật nhỏ, tóc khối màu mạnh, giày to (G10, G11).
3. Khung xanh ngọc trong mờ, chữ vàng (G05 đến G08).
4. Nút Shop vàng tròn lớn ở góc phải (G03).
5. Vòng hoa văn xanh khi vào trận (R20).

Từ 14:16 ngày 25/12/2026, nhân vật, NPC và quái được vẽ lại từ đầu theo kiểu anime chibi, xem [REMASTER_GUIDELINES](REMASTER_GUIDELINES.md). Dáng, màu và đặc điểm nhận dạng vẫn phải giữ.

## LOCKED: bắt buộc giữ nguyên

| Yếu tố | Vì sao | Ảnh |
|---|---|---|
| Bố cục từng bản đồ: lối đi, sông, vị trí nhà | người chơi nhớ đường; tọa độ và điểm NPC cũng dựa vào nó | G01, S01 |
| Góc nhìn chéo từ trên xuống | đổi là thành game khác | G01 |
| Dáng ngoài của từng nhân vật, quái | nhận ra ở cỡ dưới 100 px | G10, G11 |
| Kích thước hiển thị, điểm đặt chân, giày to | nét riêng của nhân vật; tỷ lệ đầu có thể đổi theo kiểu chibi nếu Phan chọn | G11 |
| Màu của quái **sau khi áp mã màu** | Nấm Xanh là xanh dương | G12, R22 |
| Đặc điểm riêng: áo sọc của Thỏ, chấm trắng của nấm | dấu hiệu nhận dạng | G11, R21 |
| Màu tóc và màu áo chính của nhân vật | như trên | G04, G10 |
| Nước xanh lơ, cỏ lục tươi, đất vàng ấm | không khí của game | G01 |
| Vị trí các cụm giao diện chính | thói quen tay | G03 |
| Thứ tự trong túi, pet, bản đồ | thói quen tay | G06, G07, R04, R07 |
| Vòng hoa văn sàn đấu, hai phe đứng chéo | dấu hiệu vào trận | R20 |
| Tên động tác, số khung, tốc độ 24 khung mỗi giây | nhịp chơi và khớp với server | ART_BIBLE mục 5 |
| Tên địa danh và hình dáng các đại lục | ký ức về thế giới | G09, R12 |

## ENHANCE: được nâng cấp có kiểm soát

| Yếu tố | Nâng cấp | Không vượt quá |
|---|---|---|
| Mặt đất, nước, lá | thêm chi tiết, giảm lặp vân | không đổi bố cục, không tối đi |
| Nhà cửa | rõ vật liệu và cạnh | giữ khối, vị trí, màu mái |
| Nút và khung | vẽ lại nét, chữ rõ | giữ xanh ngọc, chữ vàng |
| Icon nút và icon hoạt động | làm nét lại bộ gốc | giữ hình, màu, chữ trên hình; không vẽ kiểu khác |
| Icon vật phẩm | sạch răng cưa, tăng độ phân giải | giữ hình và màu |
| Hiệu ứng | mép mượt hơn | không thêm ánh sáng che nhân vật |
| Chữ | Nunito, đã được Phan duyệt | giữ màu chữ theo ý nghĩa |

## REDESIGN: có thể thiết kế lại sau khi được duyệt

| Yếu tố | Tình trạng |
|---|---|
| Nét vẽ nhân vật, NPC, quái | anime chibi, vẽ lại từ đầu; chờ Phan chọn mẫu |
| Khung bảng, nút, tab, ô vật phẩm | Phan đã duyệt kiểu mới: kính xanh, nút xanh ngọc chữ vàng |
| Màn đăng nhập, chọn nhân vật | đang ở luồng việc riêng |
| Tranh bản đồ thế giới | giữ vị trí địa danh, vẽ lại tranh |
| Chi tiết văn hóa Việt Nam trên nhà cửa, NPC | hướng cốt truyện đã duyệt; hình phải duyệt từng món |
| Bản đồ thu nhỏ, bảng nhiệm vụ, chat | làm gọn được, giữ vị trí |

## Hạn chế cũ đã thành nét riêng

- Nhân vật nhỏ trên bản đồ rộng: tạo cảm giác thế giới lớn.
- Động tác ít hình, giật nhẹ: nhịp nhanh và gọn. Thêm hình trung gian dễ làm mất nhịp này.
- Bảng trong mờ thấy cảnh phía sau (G06, G07).
- Quái cùng loài khác màu: người chơi phân biệt bằng màu.

Răng cưa, nhiễu JPEG và viền vỡ khi phóng to **không** phải phong cách. Đó là lỗi, nên sửa.

## Hiện đại hóa quá mức sẽ làm mất chất

1. Vẽ quái dữ và chi tiết như boss: mất vẻ ngây ngô.
2. Hạ độ bão hòa, phủ nâu và xanh đậm lên mọi thứ.
3. Đổi giao diện sang nền đục tối: mất cảm giác kính xanh.
4. Phẳng hóa thành vector viền dày.
5. Đổi nhà phép thuật thành nhà khác hẳn: bố cục còn nhưng ký ức về ngôi nhà mất (S01, Ngọc Phong Lâm).
