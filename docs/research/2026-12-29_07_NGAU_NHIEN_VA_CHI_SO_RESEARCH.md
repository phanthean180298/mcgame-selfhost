# Cơ chế ngẫu nhiên và chỉ số: Drive so với source

Đọc ngày 29/12/2026: Randomized 1 đến 5, Stat_Multiplier, Stat_Board, Crit Ratio 1 đến 7, Crit_Rate, Testing, Stat_Pet_Basic, Shit_Fact. Chỉ đọc, chưa sửa gì. Mỗi dòng ở phần "Khác nhau" cần Phan đồng ý. "Source gốc" là commit đầu tiên của repo (8c516bdf8).

Phan đồng ý S1 đến S4 ngày 30/12/2026, đã làm cả bốn. Cột "Hiện tại" là trước khi sửa. Hai điểm Drive không nói rõ được giữ nguyên: buff giới hạn HP trong trận (Drive chỉ ghi "hoạt động hơi khác") và trận chỉ có pet với pet.

Phản kích của hệ rồng: bảng Hidden_Stat_Pet chỉ có hai con rồng, Thần Long Viễn Cổ và Đinh Long, đều 25. Rồng khác không có trong bảng nên giữ số của dữ liệu gốc, chờ Phan.

## Khác nhau

| Mã | Mục | Source gốc | Hiện tại | Drive | Đề xuất | Ảnh hưởng |
|---|---|---|---|---|---|---|
| S1 | Thứ tự mục tiêu của chiêu nhiều mục tiêu, khi đánh vào phía người chơi | thứ tự vào danh sách trận | mục tiêu chọn, rồi hết nhân vật, rồi mới tới pet | từng cột từ giữa ra, mỗi cột nhân vật trước, pet sau; khóa thứ tự từ đầu trận | theo Drive | chiêu 5 mục tiêu vào đội 5 người có pet: nay trúng 5 nhân vật, theo Drive trúng 3 nhân vật và 2 pet; quái không đổi |
| S2 | Cộng thêm sát thương bạo | 1,5 × (1 + phần thêm) | 2 × (1 + phần thêm) | 2 + phần thêm | theo Drive | thêm 20%: 2,40 còn 2,20; thêm 50%: 3,00 còn 2,50. Không có phần thêm thì không đổi |
| S3 | Phần trăm trang bị và phần trăm kỹ năng của pet | nhân nối tiếp | nhân nối tiếp | cộng chung một hệ số | theo Drive | ví dụ +20% và +30%: 1,56 còn 1,50 |
| S4 | Buff trong trận (số 5 của bản so trước, nói rõ hơn) | chưa so | các buff trong trận cộng với nhau, rồi nhân với chỉ số đã có % ngoài trận | tất cả % trong và ngoài trận cộng chung trên chỉ số gốc | theo Drive | ví dụ của Drive: gốc 3000, ngoài +10%, buff +100%: ta 6.600, Drive 6.300 |

Hồi máu và bạo hồi máu (số 1 và 2 của bản so trước) được Crit Ratio 4 xác nhận: Base = Mana/5 + Nhẫn × 4 + Thần × 13 + Công MP × (cấp − 50)/300; bạo × (1,5 + phần thêm). Với giác ngộ nhân thêm 1,2 + (0,6 − min(0,6; HP/HP tối đa))/2.

Bạo của Xạ Thủ (2,5; chuỗi 2,2; cả hai 3 × 2,5 = 7,5) thuộc phần combo Xạ Thủ, xem `2026-12-29_06_COMBO_XA_THU_RESEARCH.md`.

## Đã khớp

- Chiêu nhiều mục tiêu đánh vào quái: hàng sau trước, từ giữa, rồi phải, trái, ngoài phải, ngoài trái.
- Không có kỹ năng nào dùng nhánh trộn ngẫu nhiên (`TargetRandomEnemy`, `TargetRandomTeam`, `TargetRandomAll`): loại mục tiêu 9, 10, 11 trong dữ liệu là đồng đội, pet đồng đội, tất cả.
- Tỉ lệ bạo = bạo trừ kháng bạo; bạo thường × 2.
- Kích Thích Tiềm Năng cấp 3, cả 4 loại, đúng từng số.
- Chỉ số nhân vật ngoài trận: trong trang bị và các nguồn đi chung, số cộng thẳng trước, các % cộng chung một lần.

## Số tự đặt, Drive không nói

- Sát thương mỗi đòn dao động ±10%.
- Né tối đa 50%; miễn thương thường tối đa 75%.
- Liên kích gây 60%, phản kích gây 50% một đòn thường.
- Quái chọn mục tiêu ngẫu nhiên trong những người còn sống.

## Lỗi kỹ thuật, không đổi sức mạnh

Đấu Trường Pet dùng chung một bộ sinh số ngẫu nhiên mà không khóa (`internal/application/petarena/duel.go`, `internal/domain/petarena/battle.go`). Hai trận cùng lúc có thể làm hỏng bộ sinh số. Chưa sửa.

## Chưa so

Hiệu ứng Mật thư, Cấm kỵ, Thánh Thú (Shit_Fact 1), hệ số phẩm chất đồ theo màu (Shit_Fact 2).
