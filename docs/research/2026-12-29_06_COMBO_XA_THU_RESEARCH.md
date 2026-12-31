# Combo Xạ Thủ: Drive so với source hiện tại

29/12/2026. Phan duyệt cả C1 đến C7 ngày 30/12/2026, đã sửa code cùng ngày (cột "Hiện tại" ở bảng cuối là số trước khi sửa). Nguồn Drive: `Mechanic/Combo_Xạ_Thủ` (Part 1, 2, 3, mô tả video) và `Mechanic/Tỉ_Lệ_Bạo`. Đã xem hết hình; chưa xem các video.

## Luật theo Drive

Ba nhóm: Phi Vũ; AoE 3 (Băng Trùy, Viêm Bạo, Cuồng Phong Đạn, Vẫn Thạch); AoE 5 (Hải Vương Hống, Nộ Hỏa Xung Thiên, Vân Phong Biến Chuyển, Đại Địa Chi Nộ, Tinh Hà Chấn Động).

1. Kích hệ: `(MP của chiêu + hằng số) mod 3 = MP trước khi bắn mod 3`. Hằng số: Phi Vũ 2, AoE 3 1, AoE 5 0. Tương đương: MP còn lại sau khi trả, mod 3, bằng đúng hằng số của nhóm.
2. Khi kích được: hiện hệ, lưu HP hiện tại và nhóm. Bản lưu chỉ có một, lần kích sau ghi đè.
3. Khi không kích được: cùng nhóm với bản lưu thì vẫn đặt hệ kế tiếp, tính bằng HP đã lưu, không hiện (hệ ẩn). Khác nhóm, hoặc chưa kích lần nào: không đặt hệ. Đòn đó vẫn được tính combo nếu khớp hệ của lượt trước.
4. Hệ kế tiếp theo HP mod 4:

| Chiêu | dư 0 | dư 1 | dư 2 | dư 3 |
|---|---|---|---|---|
| Thủy | Hỏa | Hỏa | Hỏa | Quang |
| Hỏa | Phong | Phong | Phong | Quang |
| Phong | Địa | Địa | Địa | Quang |
| Địa | Thủy | Thủy | Thủy | Quang |
| Quang | Ám | Ám | Ám | Ám |
| Ám | Phong | Địa | Thủy | Hỏa |

5. Hệ đang chờ mất nếu lượt sau không dùng, hoặc hết trận. HP và nhóm đã lưu còn qua trận khác, mất khi đổi kênh hoặc thoát game.
6. Hệ số, đúng cho mọi cấp, kể cả chưa có bị động cấp 80 (hình `Crit_Rate.png` ghi rõ):

| Đòn của Xạ Thủ | Hệ số |
|---|---|
| Bạo thường | 2,5 + b |
| Khớp hệ, không bạo | 2,2 |
| Khớp hệ và bạo | 3,0 × (2,5 + b), tức 7,5 khi b = 0 |

b là chỉ số Sát thương bạo (22% là 0,22), cộng vào hệ số, không nhân. Nghề khác 2,0 + b. Bạo thường vẫn theo tỉ lệ bạo trừ kháng bạo; phần 2,2 không bị kháng.

Hiện tượng "+1" của Drive (số hiện là X nhưng thật là X+1) do bản gốc giữ số lẻ. HP và MP trong trận của mình là số nguyên nên không có.

## Đã kiểm

- 108 vòng Phi Vũ của Part 3, chạy với MP trong bảng của mình: cả 108 nối đúng hệ. 74 vòng ghi mã ẩn hoặc hiện rõ ràng khớp từng lượt. 34 vòng bán ẩn không xen kẽ đúng như chữ 101010 / 010101; có thể đó chỉ là tên loại.
- Bảng tiếng Trung trong thư mục (chiêu nào bắn tiếp thì vẫn hiện hệ): tính lại đủ 12 ô, 3 nhóm và Tinh Hà, cấp 1 đến 9 đúng hết. Bảng không ghi cấp 10. Vậy hằng số của AoE 3 và AoE 5 cũng được kiểm.
- Hệ của từng cấp Phi Vũ và Tinh Hà trong bảng của mình trùng Drive.
- Bảng thử của Drive (`Testing.png`): khớp 2,20; 2,22; 2,17; 2,19. Khớp và bạo 7,31; 7,38; 7,36; 7,56.
- Số đo trên server chuẩn (nhân vật không có bị động), Nộ Hỏa cấp 5:

| Phép tính | Kết quả | Drive |
|---|---|---|
| Bạo không khớp: 9.623, 9.968, 9.842 chia 3.926 | 2,45; 2,54; 2,51 | 2,5 |
| Khớp không bạo: 8.567 chia 3.926 | 2,18 | 2,2 |
| Khớp và bạo, boss: 24.906 chia 3.345 và 3.421 | 7,45; 7,28 | 7,3 đến 7,5 |
| Khớp và bạo, quái 25: (298.690 + 295.281) / (90.337 + 87.170) × 2,2 | 7,36 | 7,3 đến 7,5 |

3.926 là trung bình của 3.984, 3.870, 3.924.

## Đối chiếu với github.com/Elabar/moli (31/12/2026)

Trang tiếng Trung của người chơi bản gốc ("魔能元素检测器", cập nhật lần cuối 09/2019), chỉ đọc `detetor.html`, không chạy. Trang chỉ có phần MP: nhập MP, nút chiêu xanh khi `(MP - MP của chiêu) mod 3` bằng 2 (Phi Vũ), 1 (AoE 3), 0 (AoE 5 và Tinh Hà), còn lại đỏ. Trùng luật 1 ở trên và code. MP của chiêu cấp 1 đến 9 (4 nhóm, 36 số) trùng hết bảng `data.data_tbl_skill`; trang không ghi cấp 10. Trang không có HP, Quang và Ám, hệ ẩn, thời hạn hệ chờ hay hệ số sát thương. Không phải sửa code.

## Chưa khớp hoặc chưa biết

- Trên server chuẩn, chiêu nào cũng hiện hệ. Theo Drive, hai lần Phi Vũ 20 MP (còn 1.533 và 1.413) phải là hệ ẩn. Phan nói theo Drive.
- Server chuẩn ra Quang khi HP 533.266 (dư 2). Drive giải thích được bằng "+1". Tổng 15 lần thấy có 3 lần Quang, 20%; theo HP mod 4 trung bình là 25%.
- Hai số 15.169 và 15.147 (3,9 lần đòn thường, không khớp hệ) chưa giải thích được.
- Drive không nói hệ của chiêu so với hệ của quái, và không nhắc Nguyên Tố Xung Kích (5658 đến 5667): giữ như hiện tại.

## Thay đổi đề xuất

| Số | Hiện tại | Đề xuất |
|---|---|---|
| C1 | bạo Xạ Thủ ×2,0; có bị động 3423 ×2,5 | ×2,5 cho mọi Xạ Thủ, không cần bị động |
| C2 | khớp ×1,8; có bị động ×2,2 | ×2,2 cho mọi Xạ Thủ |
| C3 | khớp và bạo ×3,6; có bị động ×5,5 | ×7,5 |
| C4 | chiêu nào cũng thắp; Quang 25% ngẫu nhiên; Ám ngẫu nhiên, Tinh Hà cấp 4 luôn ra Thủy | mốc MP, mốc HP, nhóm, hệ ẩn như trên |
| C5 | hệ chờ giữ đến khi thoát game | mất sau một lượt không dùng hoặc hết trận; chỉ giữ HP và nhóm, mất khi đổi kênh |
| C6 | bị động Linh Năng Minh Mẫn (3423) cộng thêm vào C1, C2 | chỉ còn công phép +10%, HP −10%, vì mức 1,5 và 1,2 trong chữ của nó đã có sẵn ở C1, C2 |
| C7 | Sát thương bạo nhân: 2 × (1 + b), mọi nghề và pet | cộng: 2 + b, Xạ Thủ 2,5 + b |

Source đầu tiên (commit 8c516bdf8) không có combo.
