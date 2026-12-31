# Công thức sát thương người và pet

31/12/2026. Phan duyệt 09:14 ngày 31/12/2026 cho người, pet và quái; code đã sửa, chưa lên server.

## Kết luận sau lần đo thứ hai (file Word của Phan, 09:08)

**Sát thương đòn thường = công × 4×công / (4×công + thủ) × dao động 0,9 đến 1,1**

55 đòn thường của Tuệ Ming, neko, Mít Ướt (video và file Word), công 991 đến 12.054, thủ 1.870 đến 14.599. Đòn liên kích đọc được số tính là đòn thường; đòn nghi bạo, nghi xuyên để riêng. Đại Thánh tính riêng.

| Công thức | Đòn nằm trong ±10% | Lệch trung bình (rms) |
|---|---|---|
| **4×công** | 53/55 | 6,0% |
| 3×công | 29/55 | 15% |
| 5×công | 30/55 | 12% |
| 15.000 cố định | 22/55 | 33% |
| 310 × cấp | 29/55 | 33% |
| công/(công+thủ) | 4/55 | 138% |
| 300 + 5 × cấp (code hiện nay giữa người và pet) | 0/55 | 835% |

Để số mũ của công và cấp tự do, mức khớp tốt nhất vẫn là công mũ 1, cấp mũ 0. Hệ số khớp tốt nhất theo rms là 3,85 đến 3,9; 4 nằm sát đó và chứa được nhiều đòn nhất trong ±10%. Số 4 là số khớp từ phép đo, không phải số đọc được từ code gốc.

| Đánh, thủ mục tiêu | Tính ra | Thật, trung bình |
|---|---|---|
| Mít Ướt 991, 14.599 | 212 | 207 |
| Mít Ướt 991, 7.014 | 358 | 352 |
| neko 5.374, 14.599 | 3.200 | 3.105 |
| neko 5.374, 7.014 | 4.053 | 4.023 |
| Tuệ Ming 12.054, 1.870 | 11.604 | 11.848 |
| Tuệ Ming 9.710, 1.870 | 9.264 | 9.070 |
| Tuệ Ming 9.710, 2.077 | 9.217 | 9.242 |

Hai đòn ngoài ±10%: 3.524 (cao hơn mức trần 4 điểm) và neko đánh Đại Thánh 2.914 (thấp hơn mức sàn 39 điểm; hợp với 10% miễn thương ẩn của Đại Thánh trong Drive, nhưng chỉ có một đòn).

Các luật khác thấy được:
- Bạo gấp 2: 421, 469, 655, 17.383, 18.061 bằng 1,83 đến 2,22 lần đòn thường tính ra.
- Xuyên bỏ hết thủ: 1.001 và 1.024 so với công 991; 2.004 là xuyên kèm bạo.
- Liên kích: đòn sau mạnh bằng đòn thường (201, 211, 350, 330).
- Dao động ±10% đúng như code hiện nay. Nhận định ±4% trước đây là sai.
- Phép: Mũi Tên Cupid cấp 2 ra 144, 132, 297 (bạo). Theo công thức, công phép 801 và thủ phép 17.300 cho 125 trước hệ số kỹ năng, tức hệ số khoảng 1,06 đến 1,19. Chưa biết hệ số thật, nên phép hợp chứ chưa được chứng minh.
- Hệ: tooltip của Đại Thánh và Mít Ướt là "Hệ ác ma" (loài), neko "Chưa có hệ", Tuệ Ming hệ Địa 33% từ đồ. Đòn của Tuệ Ming vào neko và Mít Ướt không mạnh hơn công thức (trung bình 0,99 lần, 15 đòn). Vậy không có bằng chứng cho luật "hệ Vô chịu thêm 20%"; rút lại.
- **Chưa giải thích được:** Đại Thánh đánh mạnh hơn công thức khoảng 16% (9 đòn, 1,09 đến 1,23 lần). Không phải do khắc loài: Mít Ướt cùng loài mà không có phần này. Không sửa gì theo nó.

## Ảnh hưởng nếu sửa

- Giữa người và pet: PeakKiem120 đánh PeakLien120 (công 849.062, thủ 1.112.421) từ 686 thành khoảng 639.600 mỗi đòn thường. HP các acc này khoảng 13 triệu. Trận PvP ngắn đi rất nhiều.
- Với quái (hiện so thủ với công khi công lớn hơn mốc cấp): thủ bằng công thì đòn mạnh 1,6 lần hiện nay, thủ rất cao thì tối đa 4 lần, không thủ thì như cũ. Cả hai chiều. Phép đo chỉ có người và pet; quái dùng chung công thức là suy luận.
- Boss Sổ Tay: công của chúng được tính ngược từ đòn đo thật qua công thức cũ (handbook_boss.go), nên phải tính lại để đòn đo giữ nguyên.

---

# Lần đầu, chỉ từ video (đã được phần trên thay thế)

## Chỉ số (từ ảnh)

| | Cấp | Công VL | Thủ VL | Chính xác / né | Bạo |
|---|---|---|---|---|---|
| Tuệ Ming | 87 | 7.411 | 7.014 | 145 / 54 | 0 |
| neko | 53 | 5.374 | 1.870 | 126 / 27 | 0 |
| Đại Thánh Chí Tôn | 82 | 22.349 | 13.709 | 184 / 82 | 17 |
| Thiên Sứ Mít Ướt | 54 | 991 | 2.077 | 130 / 45 | 10 |

## Tám đòn đọc được

| Giây | Đánh | Bị đánh | Đòn | Sát thương |
|---|---|---|---|---|
| 7,3 | Đại Thánh | Mít Ướt | ∮Bách Biến Trùng Kích∮, chữ to hơn các đòn khác (dấu hiệu bạo) | 124.971 |
| 9,4 | Đại Thánh | neko | Trùng Kích Truy Kích | 81.248 |
| 30,1 | Đại Thánh | neko | thường | 26.112 |
| 32,3 | Tuệ Ming | Mít Ướt | thường | 6.726 |
| 46,8 | Đại Thánh | Mít Ướt | thường | 26.811 |
| 48,6 | Tuệ Ming | neko | thường | 6.882 |
| 50,0 | neko | Tuệ Ming | thường | 3.661 |
| 62,4 | neko | Đại Thánh | thường | 2.914 |

## So công thức với 6 đòn thường

Mỗi ô: số tính ra, rồi số thật lệch bao nhiêu so với số tính. C = công, T = thủ, L = cấp người đánh.

| Đòn | Thật | Code trên GitHub (300+5L)/(300+5L+T) | C/(C+T) | A: 3C/(3C+T) | B: 15.000/(15.000+T) | D: 310L/(310L+T) |
|---|---|---|---|---|---|---|
| Tuệ Ming, neko | 6.882 | 2.091 (+229%) | 5.918 (+16%) | 6.836 (+0,7%) | 6.590 (+4,4%) | 6.930 (−0,7%) |
| Tuệ Ming, Mít Ướt | 6.726 | 1.937 (+247%) | 5.789 (+16%) | 6.778 (−0,8%) | 6.510 (+3,3%) | 6.881 (−2,3%) |
| neko, Tuệ Ming | 3.661 | 401 (+814%) | 2.331 (+57%) | 3.745 (−2,2%) | 3.662 (0,0%) | 3.766 (−2,8%) |
| neko, Đại Thánh | 2.914 | 213 (+1270%) | 1.513 (+93%) | 2.904 (+0,3%) | 2.808 (+3,8%) | 2.930 (−0,5%) |
| Đại Thánh, neko | 26.112 | 6.150 | 20.623 (+27%) | 21.743 (+20%) | 19.872 (+31%) | 20.818 (+25%) |
| Đại Thánh, Mít Ướt | 26.811 | 5.694 | 20.449 (+31%) | 21.677 (+24%) | 19.631 (+37%) | 20.661 (+30%) |

Sát thương = công × phần còn lại ở trên.

## Đã chắc

- C/(C+T) không khớp: số thật cao hơn 16%, 16%, 57%, 93%. Độ lệch tăng theo tỉ số thủ/công, nên không sửa được bằng một hệ số chung hay dao động.
- Công thức 300 + 5 × cấp càng không khớp.
- Có dao động hoặc yếu tố chưa thấy: Đại Thánh đánh Mít Ướt (thủ cao hơn) lại ra số lớn hơn đánh neko.
- Đòn đầu của Đại Thánh là bạo, theo cỡ chữ. Bạo của nó là 17.
- Biểu tượng tím trên đầu Đại Thánh là "Tăng Kháng Tính" / Di Hình Hoán Vị (hình 4140200100512, trùng 0,88, hình kế tiếp 0,39), không phải buff công.

## Chưa chắc

- A, B, D đều khớp 4 đòn của người. A dựa đúng câu của trang chính thức (thủ tính từ thủ của mình và công của đối thủ, https://mc.lezi.com/info.php?id=1743). Số 3 là số khớp: từ 2 đến 4 vẫn nằm trong dao động ±5%.
- Phần dư của Đại Thánh: nhiều khả năng là hệ. Ảnh của nó có thêm biểu tượng quả cầu đen (tôi đọc là hệ Ám, bằng mắt), Mít Ướt không có biểu tượng hệ, neko không mặc đồ. Chữ trong client (GAMEPREDEF_S 248): hệ Vô thất thế trước mọi hệ. Người chơi trên 17173 (29/11/2009) ước đánh vào hệ Vô khoảng 120%. A nhân 1,2 thì hai đòn thường còn lệch +0,1% và +3,1%. B nhân 1,2 còn lệch +9,5% và +14%, D +4,5% và +8,2%. Điều này nghiêng về A nhưng chưa phải bằng chứng chốt, vì 1,2 là số ước của người chơi. Không phải khắc loài: hai pet cùng loài (class_id 5).
- Chiều ngược lại (hệ Vô đánh Đại Thánh, 2.914) không thấy bị trừ: A lệch +0,3%.
- Bảng Drive ghi Đại Thánh và Mít Ướt có 10% miễn thương ẩn. Trong 6 đòn không thấy phần giảm này, nhưng dao động có thể che mất.
- Hai chiêu: 124.971 = 24.994 × 2,5 × 2 (bậc 3, bạo gấp 2) hoặc 26.310 × 1,9 × 2,5 (bậc 2). 81.248 = 27.083 × 3 (bậc 3) hoặc 29.545 × 2,75 (bậc 2). Bậc 3 hợp với đòn thường 26.112 và 26.811 hơn, nhưng cần ảnh kỹ năng.
- Phép, xuyên, phản kích, liên kích, né: video không có.

## Vì sao phải đo thêm trước khi sửa

Ba công thức gần bằng nhau ở chỉ số thấp nhưng cách xa ở đỉnh cao. PeakKiem120 đánh PeakLien120 (công 849.062, thủ 1.112.421), chưa tính tăng giảm khác:

| Công thức | Một đòn |
|---|---|
| Code trên GitHub | 686 |
| B: 15.000 | 11.297 |
| D: 310 × cấp | 27.474 |
| C/(C+T) | 367.531 |
| A: 3C/(3C+T) | 590.970 |

## Đòn cần đo để chốt

1. Mít Ướt đánh thường Tuệ Ming (thủ 7.014). A ra khoảng 295, B khoảng 675, D khoảng 698 (cộng thêm phần của pet nếu có). Đánh Đại Thánh: 177, 518, 545. Đòn này tách A khỏi B và D.
2. neko hoặc Tuệ Ming đánh thường 10 lần cùng một mục tiêu: ra mức dao động, và tách B khỏi D.
3. Ảnh bảng kỹ năng và bị động của Đại Thánh, Mít Ướt.
4. Một đòn phép và chỉ số phép hai bên.

Để Mít Ướt sống tới lượt: Tuệ Ming và Đại Thánh không đánh ở lượt đó. Không dùng Phòng thủ, vì có thể giảm sát thương.
