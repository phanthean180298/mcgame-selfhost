# Số còn thiếu so với bản gốc

Phan, 25/12/2026, 21:34: "Đảm bảo tất cả các chỉ số sức mạnh, kĩ năng, lối chơi phải tuân theo tuyệt đối bản gốc, chỗ nào bị thiếu dữ liệu thì tạm để trống và note lại đầy đủ".

Cách làm: số có nguồn (bảng dữ liệu, chữ trong game, hướng dẫn cũ) thì theo. Phần cộng thêm không có nguồn thì bỏ. Chỗ nào bỏ sẽ làm hỏng trận đấu hoặc khóa cả tính năng thì vẫn chạy, ghi ở mục 2 và 3 để Phan quyết.

## 1. Đã bỏ hoặc để trống

| Phần | Trước | Nay | Đã tìm ở đâu |
| --- | --- | --- | --- |
| Hệ số hàng trước, hàng sau | x0,7 và x0,9 | không có | client, bảng dữ liệu, hướng dẫn chính thức |
| Hồi máu tăng theo cấp | +1% mỗi cấp | không có, chỉ theo chữ của chiêu | chữ của chiêu |
| Bạo kích từ nhanh nhẹn | 0,1 điểm bạo mỗi điểm nhanh nhẹn | không có (Phan duyệt 29/12/2026) | chữ trong game (`GAMEPREDEF_S` 9 và 513, `GUIDECANVAS_S` 13) chỉ ghi tốc độ, né, chính xác |
| Trần tỉ lệ bạo kích | 50% | 100% | hướng dẫn cũ ghi có người đạt 70% và hơn: http://www.lequ.com/mlxt/201010/7943.html |
| Cánh 4191 trong Túi Quà Hắc Nhân Mã (4190) | 5% | không ra | chữ của túi chỉ nói "có thể" |
| Độc theo cấp quái: Gai Hút Máu 2307, Phong Chi Phệ 3050 | không gây gì | vẫn trống | chữ chỉ ghi "tùy cấp độ quái" |
| Độc không ghi số: Kỳ Dị Băng Xuyên 3190, Phệ Tâm Kịch Độc 3193, Băng Hoại 3207, Hắc Thủ Ấn 1359, Cổ Độc 1360, Minh Hỏa 1636 | không gây gì | vẫn trống | chữ của trạng thái và của chiêu |
| Tà Hoả 868, chiêu của boss | không có tác dụng | vẫn trống: "giảm 180 điểm ma pháp" không rõ là MP hay công ma pháp | như trên |
| Liên kích, phản kích, bạo kích, né, chính xác, tốc độ, xuyên phòng, miễn tử bẩm sinh của pet (cột `prop_*` của bảng quái) | không dùng | dùng đúng số trong bảng, từ tối 25/12 | bảng gốc có số cho từng pet nhưng không ghi đơn vị; hiểu là phần trăm (tốc độ, chính xác, né là điểm), như máy chủ vẫn dùng cho boss |
| Kỹ năng thần thú không có số | chưa đưa vào | chưa đưa vào | `divine-pet-blank-stats.md`, `divine-pet-proposed-stats.md` |

## 2. Trận đấu: tạm giữ vì bỏ đi thì không đánh được

Chờ Phan quyết từng dòng.

| Số | Đang dùng | Vì sao chưa bỏ |
| --- | --- | --- |
| Máu quái thường ở map | theo bảng máu 22 boss năm 2010, các con khác suy ra | bỏ thì quái không có máu |
| Máu boss map (NPC 706 đến 829) | cấp 5 đến 45: đúng bảng 2010 (`mapBossLife`, 29/12/2026), quái đi kèm không quá máu boss; trên cấp 50: vẫn lập phương cấp, cao hơn bảng 2010 nhiều lần | trên cấp 50 chờ bảng máu của Phan (Phan muốn tăng hơn một chút); trên cấp 85 không có số gốc |
| Máu tối thiểu của quái Mạnh từ cấp 80 | nửa đường máu boss của bảng 2010 (33,05 x cấp^1,5744), suy ra ngày 29/12/2026 | `strongFloorScale = 0` trong `wild_stats.go`: quái đi kèm boss chỉ còn 2.700 đến 23.000 máu |
| Thang phòng ngự | 4 x công của người đánh: công x 4 công / (4 công + thủ), chung cho người, pet và quái (`defenseReduction`) | trang gốc chỉ mô tả bằng lời (https://mc.lezi.com/info.php?id=1743). Số 4 là số khớp từ 55 đòn đo trên play.mafapthuat.lol, 53 đòn trong ±10% (`docs/research/2026-12-31_02_CONG_THUC_SAT_THUONG_RESEARCH.md`). Phan duyệt 31/12/2026. Quái và phép chưa đo |
| Sát thương theo cấp | không có; +2% mỗi cấp đã bỏ ngày 30/12/2026 theo lời Phan | thay bằng lệch cấp với quái (`level_gap.go`, Phan duyệt 30/12/2026): quái cao hơn trên 10 cấp thì mình gây x0,5, quái gây x2, theo bài của người chơi; đánh quái thấp cấp và PvP chưa có nguồn |
| Dao động sát thương | 90 đến 110% | như trên |
| Đòn liên kích, đòn phản kích của quái (người và pet: 100%, Phan chọn 30/12/2026) | 60% và 50% của đòn thường (có từ bản code đầu tiên của server) | bản gốc có hai đòn này nhưng không ghi độ mạnh |
| Mỗi đòn liên của đánh thường (người và pet) | 100% của đòn thường, tối đa 11 đòn | wiki người chơi ghi tối đa 11 đòn, không ghi độ mạnh |
| Hệ khắc nhau | x1,25 và x0,75 cho mọi cặp; chiều khắc đúng bản gốc từ 29/12/2026 | chữ gốc ghi Quang với Ám "cực lớn", Ám với bốn hệ "nhỏ", không ghi mức. "Vô" thua mọi hệ (`GAMEPREDEF_S[248]`): **chưa làm**, vì nhân vật không có hệ nên sẽ yếu đi trước mọi quái có hệ |
| Loài khắc nhau (người, dã thú, thực vật, máy, ác ma, rồng, boss) | **chưa có** | chữ gốc (`GAMEPREDEF_S` 231 đến 237) ghi loài nào có ưu thế "lớn" và "vừa" với loài nào, boss có ưu thế lớn với tất cả; không ghi mức |
| Thần (tinh thần) | cho MP 5,75 và thủ ma pháp 4,60, nhiều hơn Trí (4,07 và 2,71); không cho tỉ lệ dính và kháng trạng thái | chữ gốc ghi Thần chủ yếu tăng tỉ lệ dính và kháng trạng thái, chỉ thêm "một ít" thủ ma pháp; không ghi mức |
| Nhanh nhẹn cộng thủ vật lý | 0,85 mỗi điểm | chữ gốc của Xảo không ghi thủ; bỏ thì mọi người mất thủ, chờ Phan quyết |
| Né từ nhanh nhẹn (pet, quái, boss; nhân vật theo bảng chuẩn, xem unified-stat-formula.md) | 0,11 mỗi điểm | căn(1 + nhanh nhẹn × tư chất / 1000) − 1, từ 29/12/2026 | wiki người chơi "Công thức trong game" (https://vuaphapthuat.fandom.com/vi/wiki/C%C3%B4ng_th%E1%BB%A9c_trong_game), chỉ đọc qua đoạn trích của máy tìm kiếm vì trang chặn (HTTP 402), chưa thấy trang thật; không nhân trưởng thành là cách hiểu của mình; buff và cột `prop_dodge` cũng cỡ vài điểm đến 150 |
| Chính xác từ lực và nhanh nhẹn (pet, quái, boss; nhân vật theo bảng chuẩn), cách né trừ chính xác | 0,08 lực, 0,05 nhanh nhẹn, gốc 100; tỉ lệ trượt = (né − chính xác)% | giữ nguyên, chưa có nguồn | wiki chỉ nói chính xác cũng theo đường cong, có thêm lực, gốc 90, không ghi hệ số của lực |
| Máu và công boss Sổ Tay Ma Thú | công thức chung từ dữ liệu quái | bảng Phan đo ở server tham khảo, từ 29/12/2026; STCC: máu và đội hình đọc ở server chuẩn, sát thương từ Ma Chiến trở lên × 1,5 | không phải số gốc; công boss thường đến lv90 chưa đo; đòn của boss Ma Chiến, Mehdi, Bula, Ma Thần, Tà Thần, Tử Thần, Thạch Yêu, năm boss thường (Vị Thần Sa Ngã, Ma Vương Cực Địa, Ma Linh Dị Thú, Pharrell Omnic, Kỵ Sĩ Cơ Giáp) và quái phụ của Solomon, Buli, Rada lấy theo con gần nhất |
| Trần né, trần giảm sát thương | 50% và 75% | bỏ trần giảm sát thương thì có người không mất máu |
| SP mỗi lượt, mỗi đòn phải chịu | +5 và +5 | hướng dẫn nói có hồi, không ghi số |
| Số hiệp tối đa | 30 | bỏ thì trận có thể không dứt |
| Bắt pet bằng tay | 20 + 65 x phần HP đã mất, trần 95, chia độ khó | bỏ thì không bắt được pet |
| Quái chọn mục tiêu và chiêu | ngẫu nhiên | bảng dữ liệu không ghi |
| Kinh nghiệm theo chênh cấp, tiền của quái | +5% và -10% mỗi cấp; cấp x 5 | bỏ thì sai lệch tốc độ lên cấp |
| Chỉ số từ điểm cơ bản | 8,5 HP mỗi điểm thể chất, 4,07 MP, 2,57 thủ, 1,6 công | chưa tìm được nguồn |
| Chiêu pet không ghi phần trăm | 100% | bỏ thì chiêu không gây sát thương |
| Hình của từng chiêu | dự án chọn theo tên | cột hiệu ứng của bảng chiêu đều là 0 |

## 3. Tính năng đang chạy bằng số ước lượng

Danh sách theo tính năng: `night-2026-12-24-estimates.md`. Bỏ số thì tính năng đó đóng lại, nên đang giữ để không trái với yêu cầu mở đủ tính năng.

- Hai chữ gốc không khớp nhau: Thổ Tân Ma Hoàn (2684) ghi 1000 x cấp, công thức chế (2657) ghi 100 x cấp. Đang dùng 100.

- Số lỗ, nguyên tố, linh hồn của trang bị mới: bản gốc chỉ ghi "ngẫu nhiên" (0 đến 4 lỗ, 6 nguyên tố, 8 loại linh hồn). Đang chia đều.
- Nhiệm vụ treo thưởng: 553 nhiệm vụ ghi "2 nguyên liệu trang bị ngẫu nhiên và 1 Lệnh Bài Treo Thưởng". Đang trả Lệnh Bài, **để trống 2 nguyên liệu** vì không có danh sách và tỉ lệ theo màu.
- Nhiệm vụ treo thưởng: bản gốc không ghi màu của 10 nhiệm vụ mỗi ngày, đang để trắng. Lệnh kỳ thường (731) ra màu theo tỉ lệ tạm 40/30/20/8/2 (trắng, xanh, lam, tím, cam), vì giá 60 vàng nằm giữa lệnh kỳ xanh 50 và lam 90.
- Tiền tố của cánh trong túi chọn cánh (3376, 3377, 3846): túi chỉ ghi màu. Đang chia đều 5 tiền tố.

## 4. Combo nguyên tố của Xạ Thủ (chuỗi nguyên tố)

Trước 25/12 máy chủ không có phần này. Nay có ở `internal/domain/combat/element_chain.go`.

Từ 30/12/2026 toàn bộ luật theo thư mục tham khảo của Phan (`Mechanic/Combo_Xạ_Thủ`, `Mechanic/Tỉ_Lệ_Bạo`), Phan duyệt C1 đến C7. Luật, cách kiểm và chỗ chưa khớp: `docs/research/2026-12-29_06_COMBO_XA_THU_RESEARCH.md`.

- Thắp khi MP còn lại sau khi trả, chia 3, dư đúng số của nhóm: Phi Vũ 2, nhóm 3 mục tiêu 1, nhóm 5 mục tiêu 0. Khi thắp thì lưu HP và nhóm (một bản, lần sau ghi đè).
- Hệ kế tiếp theo HP chia 4: dư 3 ra Quang, còn lại Thủy, Hỏa, Phong, Địa, Thủy. Quang ra Ám. Ám ra Phong, Địa, Thủy, Hỏa cho dư 0, 1, 2, 3.
- Không thắp được: cùng nhóm với bản lưu thì hệ kế tiếp vẫn chờ, tính từ HP đã lưu, không hiện dấu. Khác nhóm hoặc chưa có bản lưu thì không có hệ nào chờ.
- Hệ đang chờ và dấu của nó chỉ sống đến hết lượt sau, và mất khi hết trận. Bản lưu qua được trận khác, mất khi đổi kênh, thoát game hoặc khởi động lại máy chủ.
- Hệ số của Xạ Thủ ở mọi cấp: bạo kích 2,5 + b; khớp hệ 2,2; khớp và bạo 3 x (2,5 + b). b là Sát thương bạo. Nghề khác và pet 2 + b. Kháng bạo không chạm tới phần 2,2.
- Bị động Linh Năng Minh Mẫn (3423) chỉ còn công phép +10% và HP -10%.
- Dấu "Chuỗi Nguyên Tố" (1125) hiện 1 lượt sau mỗi lần thắp; bảng không ghi tác dụng.
- Trên game mẫu thấy chiêu nào cũng hiện hệ, khác luật này; Phan chọn theo thư mục.
- Chọn cấp chiêu (29/12/2026): bản gốc cho dùng chiêu ở cấp thấp hơn cấp đã học (`skillLevelClicked` trong `SkillManager.as`), mỗi cấp tốn MP khác nhau và Phi Vũ, Tinh Hà đổi cả nguyên tố, nên combo dựa vào đó. Server nhận số của cấp thấp hơn (`isLowerLevel`), client bấm ô số cấp trong bảng Kỹ năng khi đang trận (`lowerLevel`). Thanh nhanh vẫn chỉ giữ cấp cao nhất.
- **Còn trống:** Nguyên Tố Xung Kích (5658 đến 5667) có thắp nguyên tố không.

Cách đọc do dự án chọn: Trúng Độc 2774 đến 2776 ("mỗi lượt tăng 10% sát thương trúng độc") được hiểu là mỗi lượt mất 10, 15, 20% sát thương của đòn đã gây độc, giống cách đọc của Tinh Linh Độc Đao.

## 5. Khác bản gốc theo lời Phan, giữ nguyên

Giờ boss, tỉ lệ chế đồ, quy tắc trang bị (thời trang vĩnh viễn, không mất độ bền, phân giải thấp hơn một cấp), 20 trang túi và kho, 40 ô túi pet, pet luôn trung thành 100 và thọ mệnh đầy, bản đồ kho báu mở tại chỗ, khóa pet, phản kích trả cả ma pháp và liên kích được, bỏ điểm thưởng (điểm cũ của nhân vật vẫn còn trong dữ liệu).

## 6. Các bảng làm trong client-web, 25 và 26/12

Số dưới đây là của máy chủ tự đặt vì chưa tìm được nguồn. Tính năng vẫn chạy với số này, chờ Phan quyết.

| Phần | Số đang dùng, chưa có nguồn |
| --- | --- |
| Ma Pháp Bí Trận | bạo kích 10%, nhân đôi kinh nghiệm; cần chuyển sinh, mà chuyển sinh chưa làm |
| Kỳ Thạch | rương 3%, mìn 5%, số lần đổi màu mỗi vòng |
| Tula | HP, sát thương, tốc độ đi của lính và tháp (`tula/field.go`) |
| Tiêu trừ khoái lạc | 1 điểm mỗi quái nhân độ dài chuỗi, 12% ra dấu đặc biệt |
| Đại Tiêu Trừ | 5 điểm mỗi viên |
| Mạo Hiểm Bí Cảnh | tỉ lệ rương đều nhau, 10 điểm mỗi ô, 2.000 ngân phiếu, exp 0,2, 10/2 lượt xúc xắc mỗi ngày, cứu 5 vàng mỗi phút, "lượng lớn" lấy 300 |
| Lễ hội | exp gấp 2, 2.000 ngân phiếu, exp 0,2 mỗi ô |
| Đại Tiệc | trò chơi trả exp theo điểm, thay cho quà hạng chưa rõ |
| Kiếp Nạn Vô Ưu | quà và cấp quái (130 + 2 mỗi tầng) |
| Kỳ Linh | trị cao nhất, tỉ lệ 2% ra dòng đầy (`spirit_forge.go`); nhận đồ cấp 150, bản gốc chỉ nhận trên 150 |
| Kỹ năng thần khí phụ | lúc nào món đồ nhận kỹ năng: máy chủ bốc khi tạo món, món cũ bốc khi đeo lần đầu (`sub_weapon_skill.go`); các kỹ năng trong nhóm có cơ hội ngang nhau vì bảng ghi trọng số 1 |
| Kỹ năng trưởng thành của thần khí chính (t2 đến t4) | nhóm kỹ năng có trong dữ liệu, nhưng không có mốc cấp để nhận; máy chủ chưa cấp |
| Mật Bảo | tỉ lệ sao 70/25/5, 60 lần chế mỗi ngày |
| Hồn pet thật | tỉ lệ 10%/20%, 60 đá, 5 lượt miễn phí mỗi ngày |
| Linh thạch pet | mọi kỹ năng có tỉ lệ như nhau |
| Bay | cần cấp 50 |
| Lễ đường | mở một giờ |
| Treo thưởng | màu của nhiệm vụ ngày, tỉ lệ của cờ thường |

## 7. Để trống hoặc chưa mở

| Phần | Còn thiếu gì |
| --- | --- |
| Thăng cấp cánh | lệnh `newWingAdvanced`: exp cần mỗi cấp, % cộng mỗi cấp, tỉ lệ x2, x5, x10 của Linh Phiến Bạo Kích Phù. Đã biết: 1 Linh Vũ (3627) cho 10 exp, cao nhất cấp 10, cánh khóa màu tím trở lên |
| Hôn nhân | "Nhân khí", cột "Vật phẩm", giá chỗ đầu danh sách; ly hôn (thẻ 122) |
| Nghi thức kết bái | tên lệnh (file `CallBack.as` của bản gốc không giải mã được), điều kiện (cấp, điểm thân mật, NPC nào). Đã biết từ chữ trong game: nhóm trưởng trả 2 triệu bạc × số thành viên; đặt danh hiệu 300 vàng (danh hiệu 153 "Kết Nghĩa Kim Lan"); bỏ kết bái trừ 2.500 thân mật và 100 vàng. Trang danh sách đã mở |
| Liên hệ GM | máy chủ chưa có |
| Đạo Sư (nhiệm vụ gia tộc), Quản lý Chuyển Dịch Bang Hội | nút dịch vụ của NPC, máy chủ chưa có |
| Chuyên Viên Phát Lương (NPC 186, Tiên Lạp Thành) | Số lượt và điều kiện gốc của x2 thần tu và x2 exp, cách đổi chứng chiến thần, mọi câu trả lời. Phan quyết 30/12/2026: hai buff x2 kéo dài 1 giờ, không làm lương tuần (trang vuaphapthuat.go.vn, bài 4048 và 3974), chứng chiến thần giữ "Tính năng đang phát triển". Đang chạy: buff 278 nhân đôi điểm thần tu (làm tay và tự động), buff 282 và 283 x2 exp chiến đấu cho nhân vật và pet. Phan duyệt 30/12: mỗi loại 1 lần một ngày; x1.5, x3 và x2 cộng lại, sách x5 nhân 5 cả tổng đó (đủ bốn loại là x32,5). Câu chữ tự đặt. Code: `internal/application/buff/daily_double.go` |
| Phúc lợi, quà ngày, hàng giảm giá, quà điểm danh liên tục, sự kiện nạp và tiêu vàng | bảng quà |
| Kính Hỷ | ngày và hình quà |
| Shop đổi điểm 8 và 9 | nguồn điểm |
| Điểm thời thượng của Tủ đồ, "điểm thưởng" của Lễ hội | nguồn điểm |
| Phụ bản 16 (Thám Hiểm) | bảng quà để tự động hoàn thành |
| Quà hạng của Đại Tiêu Trừ (6637 đến 6642) và Đại Tiệc | chưa phát |
| Túi đá pet 5863, 5865, 6667, 6671 (phải trả 1.700 đến 4.500 vàng để mở), 4998 (không có chữ) | chưa mở được |
| Mê Trận | sự kiện Giảm Giá Tinh Phẩm, Khai Mở Bảo Rương |
| Chiến Trường Dũng Sĩ | hạng và điểm tuần trước |
| Pet | thiết lập kỹ năng cho từng pet, xem lại trận Đấu Pet, điểm mỗi trận đơn |
| Pha Lê Cực Hạn | đặt lại vào 24:00 Chủ nhật |
| 17 quái Sổ Tay Ma Thú (loại 12) | `grow_base` trong dữ liệu là 2,5, bản gốc 1,00 |
| Giác ngộ nhân vật | tỉ lệ cộng thêm sau mỗi lần thất bại (máy chủ đang tạm dùng 1%), giá vàng một Hỗn Độn Ma Tinh khi tự mua (đang tạm dùng 10 vàng) |
| Khế Ước pet | tỉ lệ nhận gấp đôi, gấp ba điểm mỗi lần tăng (máy chủ luôn cho 20 điểm), giá vàng một Đá Khế Ước khi tự mua (đang dùng 1 vàng, chưa rõ nguồn) |
| Sách pet Yếu Quyết Hệ BOSS Sơ, Trung, Cao Cấp (803, 874, 881) | chữ của sách không ghi kỹ năng nào; pet không học được, sách không mất |
| Sách pet Yếu Quyết Ma Thú Đặc Cấp Hệ Long (889) | ghi "Cuồng Phong Nộ" và "Phong Nhận", bảng kỹ năng không có hai tên này; pet không học được, sách không mất |

## Trạng thái trong trận không có lời mô tả (30/12/2026)

Rê chuột vào hình trạng thái trong trận hiện tên, cấp, mô tả và số lượt còn lại, lấy nguyên từ `data_tbl_buff.description`. Các dòng sau có chiêu dùng tới nhưng ô mô tả trống, nên chỉ hiện tên, cấp và số lượt; không tự viết mô tả:

1094 Gia Tăng Điểm Miễn Sát Thương Vật Lý, 1100 OverPower, 1168 Huyết Tế, 1359 Hắc Thủ Ấn, 1360 Cổ Độc, 1400 Tự Hồi Phục - Đổi, 1628 Vi Khốn (Họa Địa Vi Lao), 1636 Minh Hỏa, 1922 đến 1924 và 2166 đến 2177 Tịnh Hồn các loại, 1942 đến 1944 Tịnh Hồn Ma, 1965 đến 1978 (trừ 1969) các ảo trận và giáp, 1981 Dung Nham Luyện Ngục, 2053 Dạ Ma Y, 2078 đến 2080 Thiền Không Ý, 2081 đến 2083 Thánh Linh Duy Trì, 2084 đến 2086 Linh Hồn Hát Ca, 2188 Khiêu Khích, 2489 Đánh Cắp Sức Mạnh, 80130 và 80131 Nhiệt Huyết Chiến Đấu 1 và 2, 80132 đến 80134 Huyết Mạch Kỳ Lân.

Thán Tư Tường (70040) có mô tả nhưng không ghi số: "Tăng miễn giảm sát thương VL, duy trì trong 3 lượt". Máy chủ đang tính là miễn 100% sát thương vật lý (`sourced_skills.go`).
