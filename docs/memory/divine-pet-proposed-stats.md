# Thần thú: số đề xuất cho kĩ năng bản gốc để trống

**Bản nháp ngày 25/12/2026, chờ Phan duyệt. Chưa có số nào trong bảng này được đưa vào code hay dữ liệu.** Đây là số đề xuất, không phải số gốc. Danh sách chỗ trống: `divine-pet-blank-stats.md`.

- Số viết theo cấp 1 / 2 / 3. "∮" và "ㄨ" là hai bản mạnh hơn của cùng kĩ năng.
- "Dựa vào" là kĩ năng có số thật trong bảng gốc. Dấu (*) là số mình tự suy thêm vì kĩ năng tham chiếu không có mức đó.
- Chưa tính thử sức mạnh và chưa thử trong game.

## 0. Số tìm được trên web (25/12/2026), ưu tiên hơn mục 1-3

Game gốc tiếng Trung là 魔力学堂. Số dưới đây lấy từ phần trích của công cụ tìm kiếm; mạng của máy chặn các trang này nên mình **chưa mở được trang gốc để đọc trọn bài**. Bài viết từ 2009-2013, có thể khác bản cuối của VTC.

| Thần thú | Kĩ năng (tên Trung) | Số cấp 1 / 2 / 3 | Nguồn | Độ tin |
|---|---|---|---|---|
| Công Chúa Ác Ma | Năng Lượng Oanh Tạc (能量轰炸) | 40 / 60 / 80% công ma pháp, 10 mục tiêu; bản trang bị xanh và tím 50 / 70 / 90% | [trang chính thức](https://mc.lezi.com/info.php?id=3493), [lequ](http://www.lequ.com/mlxt/201103/12225.html) | cao, hai nguồn |
| Dứa Mật | Tự Nhiên Thuẫn Đơn Thể (单体庇护) | hồi 25 / 45 / 65% công ma pháp mỗi lượt, 4 lượt | [chính thức, hỏi đáp](https://mc.lezi.com/plan_list.php?tid=&curpage=14), [cách nuôi](http://mc.lezi.com/info.php?id=1688) | cao; phòng ngự 1000 / 2000 / 3000 và 4 lượt trùng dữ liệu của mình |
| Dứa Mật | Tự Nhiên Thuẫn Quần Thể (群体庇护) | hồi 25% công ma pháp mỗi lượt ở cả ba cấp; bản xanh và tím +3000 phòng ngự | như trên và [trang chính thức](https://mc.lezi.com/info.php?id=3493) | cao; 4 / 5 / 10 mục tiêu trùng dữ liệu |
| Hoàng Tử Thiên Sứ | Duy Trì Tín Ngưỡng (信仰加持) | q là hệ số phẩm chất: tốc độ + q² x 100 / 150 / 200; bạo kích + q² x 1 / 1,5 / 2; giảm sát thương vật lý và ma pháp + q² x 1,5 / 2 / 2,5 | [lequ](http://www.lequ.com/mlxt/201103/12225.html), ví dụ đo thật ở [bài khác](http://mc.lezi.com/info.php?id=2307) | cao; ví dụ cấp 3 (1934 / 19,34 / 24,18) khớp đúng công thức với q² = 9,67. Mất 90 / 80 / 70% HP, MP trùng dữ liệu |
| Kim Hổ | Huyết Mê (嗜血) | cấp 3: 30% sát thương thành HP; cấp 1 và 2 không thấy ghi | [trang VTC](http://vuaphapthuat.go.vn/bai-viet/pet-than-thu/3941.html), [17173](http://web.17173.com/content/2011-08-02/20110802160531851.shtml), [Tieba](https://tieba.baidu.com/p/930958662) | cao cho cấp 3. 10 / 20% là suy đoán |
| Nấm Điện | Tiếng Sét Phẫn Nộ (愤怒雷鸣) | sát thương cố định 1200 / khoảng 2400 / 4500, 10 mục tiêu | [lequ](http://www.lequ.com/mlxt/201104/13651.html) | khá; MP 5 / 7 / 10% trùng dữ liệu |
| Ác Ma Quấy Phá, Thiên Sứ Mít Ướt | Lời Ngọt Ngào (甜言蜜语) | sát thương cố định 99 / 520 / 999, 10 mục tiêu | trả lời chính thức và [4399](https://news.4399.com/molixuetang/gongluedaquan/200911-25-51632.html); [diễn đàn Việt](https://kinggame.forumtwilight.com/t88714-tong-hop-danh-sach-tat-ca-skill-pet-vpt) ghi 99 / 500 / 999 | cao; MP 5 / 10 / 15% trùng dữ liệu |
| Ác Ma Quấy Phá | Ác Ma Chi Kích (恶魔之击) | 121 / 143 / 176% công ma pháp | [lequ](http://www.lequ.com/mlxt/201008/6464.html), [Bahamut](https://forum.gamer.com.tw/Co.php?bsn=17359&sn=1006) | cao, hai nguồn |
| Thiên Sứ Mít Ướt | Hào Quang Ái Thần (爱神光芒) | hồi 66 / 77 / 99% công ma pháp, 2 mục tiêu | [lequ](http://www.lequ.com/mlxt/201008/6464.html) | khá; 2 mục tiêu trùng dữ liệu |

**Trạng thái 25/12:** 9 kĩ năng trong bảng đã có trong code (`internal/application/combat/sourced_skills.go`), đã kiểm thử ngoài game, chưa thử trong game. Điều phối quyết định đưa vào, Phan chưa trả lời. Muốn bỏ kĩ năng nào thì xóa dòng của nó trong file đó. Cách hiểu và chỗ còn nghi ngờ:

- "∮" và "ㄨ" của Năng Lượng Oanh Tạc và Tự Nhiên Thuẫn Quần Thể dùng số bản xanh và tím; phần hồi 25% của hai bản này lấy theo bản thường.
- "∮", "ㄨ" của Duy Trì Tín Ngưỡng và mọi bản "Bảo Thạch*" không có số nên giữ như cũ.
- q của Duy Trì Tín Ngưỡng là hệ số phẩm chất của pet thi triển, gồm cả phần cường hóa và sao.
- Tiếng Sét Phẫn Nộ và Lời Ngọt Ngào trừ thẳng số cố định, không tính phòng ngự. Cấp 2 của Tiếng Sét chỉ ghi "khoảng 2400".
- Huyết Mê chỉ mở cấp 3, luôn có tác dụng; mô tả trạng thái gốc lại ghi "có xác suất".

Số của kĩ năng không nằm trong danh sách khởi đầu:

- Khóa Mục Tiêu (目标锁定): mục tiêu nhận thêm 20 / 30 / 45% sát thương. Tấn Công Cấp Tốc (急速攻击): 140 / 170 / 200% công, tốc độ +50 / 70 / 100% (lequ).
- Suy Yếu Linh Hồn (灵魂削弱): giảm miễn thương vật lý và ma pháp q² x 2,5 / 4,5 / 7,5 (lequ).
- Nuốt Chửng (吞噬): nuốt 1 / 2 / 3 trạng thái; lượng HP, MP hồi vẫn không thấy ghi.

**Vẫn không tìm thấy số:** Mũi Tên Cupid, Tình Yêu Ngụy Kế (có mô tả, không có phần trăm), Điện Từ Cực Mạnh, Nạp Năng Lượng Điện, Huyết Mê cấp 1-2, thời gian ba trạng thái của Truyền Nhân Naga, và toàn bộ phần thiếu của Võ Sĩ Shiba, Burin, Jery, Moltres, Bạch Hổ Cuồng Nộ. Các thần thú ra sau này không có bài kĩ năng nào trong kết quả tìm kiếm.

Bản xanh và tím của trang chính thức nhiều khả năng ứng với "∮" và "ㄨ" (suy luận). Mục 1-3 dưới đây chỉ còn dùng cho những kĩ năng không có số ở mục này.

## 1. Kĩ năng đánh

| Thần thú | Kĩ năng | Đang chạy | Đề xuất | Dựa vào |
|---|---|---|---|---|
| Ác Ma Quấy Phá | Tình Yêu Ngụy Kế, 2 / 2 / 3 mục tiêu | 100% | 60 / 70 / 75% | Dập Hỏa Thuật (3188, 3227) cho 2 mục tiêu; Phong Hôn Chi Nhẫn cấp 2 (3214) cho 3 mục tiêu |
| Thiên Sứ Mít Ướt | Mũi Tên Cupid, 1 mục tiêu | 100% | 80 / 90 / 100%, giữ 30% rối loạn của bản gốc | Cự Mộc Áp Thân |
| Nấm Điện | Điện Từ Cực Mạnh (5461, 5460, 5459), 1 mục tiêu | 100% | 80 / 90 / 100%, không thêm trạng thái | Cự Mộc Áp Thân |
| Võ Sĩ Shiba | Trảm Linh, 3 mục tiêu | không gây sát thương | 36 / 48 / 60% công ma pháp, không bị phòng ngự trừ; ∮ 55 / 65 / 75%; ㄨ 65 / 75 / 85% (*) | Quyến Luyến Không Rời (3678-3680) và Uy Nhiếp Ý Chí Cao Cấp (3054-3056), phép 3 mục tiêu |
| Võ Sĩ Shiba | Tàn Tâm (6891-6899), 3 mục tiêu | 100%, không tính tầng | 100% khi không có tầng; tăng đều đến 160 / 180 / 190% khi đủ 3 tầng; ∮ 190 / 200 / 210% khi đủ 4 tầng; ㄨ 200 / 210 / 230% khi đủ 5 tầng | Hủy Diệt Phún Xạ (6969-6977), phép 3 mục tiêu |

"Cố định" của Trảm Linh hiểu là không bị phòng ngự trừ. Các kĩ năng gốc ghi số điểm thẳng (Cửu Thiên Huyền Lôi 60 / 99 / 180) quá nhỏ so với máu cấp cao.

## 2. Kĩ năng hồi và hỗ trợ

| Thần thú | Kĩ năng | Đang chạy | Đề xuất | Dựa vào |
|---|---|---|---|---|
| Nấm Điện | Nạp Năng Lượng Điện (5464, 5463, 5462), 1 mục tiêu | 100% lực trị liệu | 110 / 130 / 160% | Thủy Cam Lộ (3182, 3212, 3213) |

## 3. Kĩ năng bị động, hiện đang đóng

| Thần thú | Kĩ năng | Đề xuất | Dựa vào |
|---|---|---|---|
| Kim Hổ | Huyết Mê cấp 1 và 2 | 10 / 20%, cấp 3 là 30% có nguồn | chia đều theo cấp 3 |
| Burin | Sinh Mệnh Luân Hồi | số gốc đã có (50%, hồi 10 / 15 / 20% công ma pháp); chỉ chọn lúc chạy: đầu mỗi lượt | Di Hình Hoán Vị cũng chạy đầu mỗi lượt |
| Kỳ Kỳ | Truyền Nhân Naga | tỉ lệ và độ mạnh đã có; thời gian: Độc 3 lượt, Bùa Chú 2 lượt, Nhiên Thiêu 2 lượt; ba trạng thái ra đều nhau | Độc Thích (3547) 3 lượt, Khoá Linh Hồn (5561) 2 lượt, Mãn Nguyệt Lộ (3689, đốt MP) 2 lượt |
| Jery | Nhật Tiến Đấu Kim | lấy mốc 50% HP: mỗi 1% HP trên mốc tăng, dưới mốc giảm 0,6 / 0,8 / 1% sát thương của Thiên Kim Nhất Trịch | Mức mỗi 1% HP của Chiến Đấu Máu Lửa (7029-7031). Mốc 50% và chiều tăng giảm là tự chọn |
| Moltres | Đầu Đào Báo Lý, phần tăng trạng thái có lợi | tỉ lệ 10 / 20 / 30%, ra ngẫu nhiên +30% công ma pháp và 7% bạo kích, hoặc +30% tốc độ và 7% né tránh, 2 lượt | Thần Thánh Chi Giác (5824-5826); Linh Năng Minh Mẫn (3432), Tấn Tiệp Thủ Hộ (3434) |
| Moltres | Thần Hộ Thân | cộng thêm 10 / 20 / 30% vào tỉ lệ trên | Thang tỉ lệ của Truyền Nhân Naga (5947-5949) |
| Bạch Hổ Cuồng Nộ | Chiến Đấu Máu Lửa, phần phản đòn | phản 30 / 40 / 50% sát thương | Phản Xạ (5142-5144) |

## 4. Không cần đề xuất: bản gốc có số

- **Di Hình Hoán Vị** (Đại Thánh Chí Tôn): số nằm ở kĩ năng đi kèm 6754-6756. Đầu mỗi lượt có 20 / 30 / 40% giải trạng thái và tăng 80 / 120 / 150 điểm kháng, 1 lượt.
- **Sức Mạnh Phán Quyết** (Lôi Lân Ảnh): 7047-7049 ghi 110 / 130 / 150% gây Trào Phúng sau Lôi Đình Thần Phạt, mục tiêu chỉ đánh thường trong 2 lượt.

Hai kĩ năng này là việc code còn lại, theo đúng số gốc. Như vậy còn 13 thần thú thật sự thiếu số.
