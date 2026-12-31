# Chỉ số thủ: người đánh người gần như không mất máu

31/12/2026. Phan hỏi lúc 00:19. Chưa sửa code, chờ Phan duyệt.

## Hiện tại (`defenseReduction` trong `internal/domain/combat/damage.go`)

- Người và pet đánh nhau: phần sát thương còn lại = (300 + 5 x cấp) / (300 + 5 x cấp + thủ). Có từ source Go cũ, không phải công thức gốc. Cấp 120 chỉ so 900 điểm với khoảng 1,1 triệu thủ, nên còn dưới 0,1%.
- Đánh với quái: phần còn lại = công / (công + thủ), Phan duyệt 25/12/2026.

## Nguồn online

| Nguồn | Nội dung |
|---|---|
| https://mc.lezi.com/info.php?id=1743 (trang chính thức, 8/2009) | Thủ vật lý tính từ thủ của mình **và công vật lý của đối thủ**; thủ phép viết giống vậy. Không có công thức |
| http://mc.lezi.com/plan.php?id=851 và id=1345 (nhà thiết kế trả lời, 2009) | Xuyên 5% là 5% cơ hội ra đòn bỏ qua toàn bộ thủ. Khớp với code |
| https://web.17173.com/content/2009-04-28/1240902612.shtml (người chơi) | Đòn thường mạnh thì chọn bạo, đòn thường yếu mới cần xuyên: đòn không xuyên vẫn có sát thương |
| http://vuaphapthuat.go.vn/bai-viet/thuoc-tinh/4284.html | Chỉ nói thủ cao thì khó mất máu |
| https://vuaphapthuat.fandom.com/vi/wiki/C%C3%B4ng_th%E1%BB%A9c_trong_game | Không mở được (402) |

Không nguồn nào có công thức chính xác hay một bộ số công, thủ, sát thương.

## Đo bằng mã trận thật

Một đòn thường, không xuyên, không bạo, trung bình 200 lần, chỉ đọc dữ liệu. Phần trăm là phần HP tối đa của người bị đánh.

| Đánh | Bị đánh | Công / thủ | Hiện tại | Công / (công + thủ) | Bỏ qua thủ |
|---|---|---|---|---|---|
| PeakKiem120 | PeakLien120 | 849.062 / 1.112.421 | 662 (0,009%) | 354.624 (4,9%) | 817.737 (11,2%) |
| PeakThoSan120 | PeakKiem120 | 878.451 / 1.103.757 | 692 (0,010%) | 375.315 (5,2%) | 849.366 (11,8%) |
| PeakPhan120 | PeakKiem120 | 740.275 / 1.103.757 | 582 (0,008%) | 284.303 (4,0%) | 710.960 (9,9%) |
| Hạo Thiên (50) | TestHiepSi50 | 418.666 / 737.431 | 354 (0,009%) | 172.083 (4,5%) | 473.948 (12,5%) |
| PeakXaThu (160) | PeakChienBinh | 755.519 / 1.602.389 | 507 (0,006%) | 235.579 (2,9%) | 733.727 (9,1%) |
| PeakDanhY (phép, 160) | PeakChienBinh | 717.874 / 1.375.640 | 652 (0,008%) | 280.750 (3,5%) | 815.270 (10,1%) |

20 trận mô phỏng có pet: PeakKiem120 với PeakLien120 từ 18 hiệp (4 đến 61) còn 7 hiệp (3 đến 12); TestHiepSi120 với TestChienBinh120 từ 9 hiệp (4 đến 23) còn 3 hiệp (2 đến 4).

## Đề xuất

Dùng công / (công + thủ), không thấp hơn mức 300 + 5 x cấp như với quái, cho cả người đánh người và pet. Trận với quái không đổi, chỉ số thủ trên bảng không đổi. Dạng này là ước lượng theo mô tả gốc, không phải công thức gốc.

## Chưa rõ

Thủ so với công của nhân vật mình có thể cũng cao: hiệp sĩ cấp 50 ở server tham khảo (ảnh 29/12) công 247.424, thủ 191.340, tức thủ bằng 0,77 công; Hạo Thiên của mình là 1,76. Hai nhân vật cộng điểm và mặc đồ khác nhau nên chưa kết luận được.

## Các mốc linh hồn trang bị (8 đến 14%...), Phan hỏi 00:45

Nguồn: https://mc.lezi.com/info.php?id=1743 và https://news.17173.com/z/mc-web/jinjie/zbshuxing.shtml (mốc thấp và cao), http://mc.lezi.com/info.php?id=2000, https://mc.lezi.com/info.php?id=1803, https://article.yeyou.com/content/2009-10-07/1254929319.shtml (mức cao nhất, trùng nhau). Không trang nào ghi mốc theo cấp hay phẩm chất.

| Linh hồn, mỗi món | Bản gốc 2009 | 6 món |
|---|---|---|
| Công vật lý, công ma pháp | 8 đến 14% | 84% |
| Giảm sát thương vật lý, ma pháp | 8 đến 14% | 84% |
| Giảm sát thương (mọi loại) | 5 đến 8% | 48% |
| Tăng HP | 10 đến 16% | 96% |
| Xuyên, bạo | 3 đến 6% | 36% |

Game mình: `RollSoulNum` quay từ 1 đến giới hạn của mẫu trang bị, không phân biệt loại. Mẫu có số thì giới hạn là 2 đến 6 (đa số 2 và 4), mẫu để trống (424 mẫu) thì là 10, số 10 do mình đặt ngày 25/12. Vì vậy công và giảm sát thương thường thấp hơn gốc, còn xuyên và bạo có thể lên 10, quá mức 6 của gốc. Dữ liệu mẫu (2 đến 4) và trang 2009 (8 đến 14) không khớp nhau; chưa rõ bản sau này có hạ mốc không.

Xuyên: nhà thiết kế trả lời (http://mc.lezi.com/plan_list.php?tid=&curpage=12) đòn xuyên coi thủ vật lý, thủ phép, giảm vật lý và giảm phép của đối thủ là 0. Game mình đưa linh hồn giảm sát thương vào phần giảm cuối (`PraDef`), nên đòn xuyên không bỏ qua phần này, và phần này không có mức trần 75%.
