# Kiểm tra toàn bộ kĩ năng trong trận (25/12/2026)

3.737 kĩ năng chủ động được xếp loại bằng `MCGAME_SKILL_DUMP=<thư mục có skill.json và buff.json> go test ./internal/application/combat -run TestSkillAudit`. Kết quả ghi ra `audit.txt` (nhóm, xếp loại, id, tên, cấp, chữ gốc, cách máy chủ đọc). Nguồn: lời mô tả kĩ năng, bảng trạng thái, client.

## SP

Nguồn: trang hướng dẫn chính thức năm 2010, http://mc.lezi.com/info.php?tid=262&id=2790.

- Vào trận tối đa 80, trong trận tích đến 150, gục thì về 0, hết trận còn tối đa 80 (`internal/domain/combat/spirit.go`).
- Kĩ năng thần khí trừ SP của người chơi. Không đủ thì thành đòn thường, giống client (`Core.as:1180-1200`). Trước đó máy chủ không trừ.
- Nộ Mục (bị động của thần khí) cộng 3, 5 hoặc 7 SP mỗi lượt (`weapon_passives.go`). Vô Tận Thiên Khung giảm 85% SP phải trả.
- **Tự đặt, chưa có nguồn:** mỗi lượt +5 SP, mỗi đòn phải chịu +5 SP. Trang gốc chỉ nói là có hồi.
- Chưa làm: chết mà có búp bê thế thân thì giữ tối đa 80 SP. Hiện gục là về 0.

## Đã sửa theo chữ gốc

| Kĩ năng | Trước | Nay |
|---|---|---|
| Hộ Vệ, Hộ Vệ!, Sủng Vật Hiệp Hộ | không có tác dụng | đỡ đòn vật lý đơn mục tiêu thay đồng đội đến lượt sau của mình (`guard.go`) |
| Sinh Tử Đồng Lộ | không có tác dụng | chuyển 50/75/100% sát thương giữa chủ và pet |
| Thánh Linh Duy Trì, Linh Hồn Hát Ca, Phúc Âm Chú | không giải trạng thái | mỗi lượt giải 1 trạng thái xấu, 100/75/50% |
| Tiếng Kêu Phẫn Nộ | không để lại gì | mỗi lượt mất 16% sát thương của đòn |
| Khinh Nhu Chi Âm | gây sát thương | chỉ lấy MP, chừa lại phần ghi trong chữ |
| Xung Kích Chấn Động, đá Tấn Công Cấp Tốc, đá Bách Biến Trùng Kích, Pháo Không Khí | 1 lần | 1,5 đến 4 lần |
| Đá Ái Tâm Trị Dũ | hồi 100% | hồi 250% |
| Thẩm Phán Chư Thần | luôn mất 25% HP | 24 đến 60% cơ hội mất 25%, còn lại mất 5% |
| Long Ngữ Bí Chú | luôn trúng | 65%, dạng đá 70% (trượt thì mục tiêu hồi 50% MP) |
| Huyết Cuồng Loạn | luôn mức giữa | theo HP của mình: trên 70%, đến 70%, đến 30% |
| Ngưng Khí Quyết, Phấn Lực Đầu Cầu, Thối Độc Chi Đinh | thiếu phần phụ | chính xác và xuyên phòng; cộng theo nhanh nhẹn; đòn quá máu chỉ lấy 70% HP còn lại |
| Nguyên Quang Dũng Động | luôn giải 1 | tỉ lệ giải 1 hoặc 2 |
| Hủy Diệt, Đế Vương Nộ | dùng lúc nào cũng được | cần 90% và 40% HP |
| Tấn Tiệp Thủ Hộ | đánh vào pet của mình | pet trả 30% HP và nhận trạng thái |
| Khóa Linh Hồn, Xích Thú, Đánh Cắp Sức Mạnh | dính cả boss | không tác dụng với boss |
| Hộ Thân Pháp | không giới hạn số đòn | mất sau 2 hoặc 3 đòn |

## Cách đọc do dự án chọn

- "Tăng N lần" đọc là N lần, không phải 1+N, vì các dạng khác của cùng chiêu ghi "gây ra N lần".
- Khinh Nhu Chi Âm: lấy tổng của hai phần trăm.
- Sinh Tử Đồng Lộ: phần chuyển sang không làm gục người nhận, để lại 1 HP.
- Thiền Không Ý, Tinh Hỏa Tiễn, Nhân Linh Kỹ (5505-5507, 5519-5522) là chiêu đánh nhưng chép chữ giải trạng thái của chiêu khác: không theo chữ đó.
- Nơi tỉ lệ hoặc số lượt trong chữ khác cột của bảng, máy chủ theo cột của bảng.

## Còn thiếu số, chờ Phan

- Ôm Bom Cùng Chết (6057-6066), Thánh Thuẫn (6699), Tâm Tâm Tương Ấn (3304), Trúng Độc! (50701-50710), Minh Hỏa, Niệm Lực (5747-5750), đá Tự Nhiên Thuẫn Quần Thể (60763, 60764), Thiên Bích Chúc Phúc cấp cao (giới hạn 1500 MP).
- Các kĩ năng pet ở mục 1 của `divine-pet-blank-stats.md`.
- Vật phẩm: Thổ Tân Ma Hoàn (2684) ghi 1000 x cấp, công thức chế (2657) ghi 100 x cấp. Đang dùng 100 (lựa chọn của dự án). Túi Ô-xy (3328), Băng Tinh Thạch (2826), Túi Thù Du (6269) chỉ dùng cho một boss và không có số.

## Lệnh Vị trí (-80)

- Nguồn: client gửi `tid` -1 và phát hành vi 14000 bằng cách đổi chỗ hai người trong `sid` và `tid` (`BattleStage.swapView`, `BattleCreatureView.BH_POSITION`). Người và pet đều có nút này.
- Máy chủ (`internal/domain/combat/swap_place.go`): người và pet đổi chỗ cho nhau, tốn lượt của người ra lệnh, có hiệu lực đến hết trận hoặc đến lần đổi sau.
- Dự án chọn: không có pet còn sống thì chỉ mất lượt, vì client lỗi khi đổi với ô trống. Lệnh không có mô tả nào trong client và không tìm thấy hướng dẫn trên mạng.
- Pet gọi ra giữa trận đứng ở ô đối diện chủ (`FacingCell`), cả khi chủ đứng hàng trước.
- Gateway `play` chưa có lệnh này.

## Hàng trước, hàng sau

- Nguồn: client gốc (`BattleCreatureView.as`: `checkAttackValid`, `behindSomeOne`, `checkSkillValid`; `Battle.as`: `isBehindSomeOne`). Ô 0-4 và 10-14 là hàng sau, người đứng trước ô p là ô p+5.
- Người đứng sau một đồng đội còn sống không đánh thường và không dùng chiêu cận chiến (loại 1 trong bảng) được vào kẻ cũng đứng sau đồng đội còn sống. Pet cũng vậy. Chiêu loại khác, vật phẩm, bắt pet không bị xét.
- Máy chủ (`internal/domain/combat/back_row.go`, `handlers/combat/reachable_orders.go`): từ chối lúc ra lệnh, báo một câu và vẫn chờ lệnh khác. Câu báo là của dự án vì không biết máy chủ gốc trả gì.
- Lệnh tự động: đứng hàng sau thì chọn kẻ không bị che, đứng hàng trước thì chọn bất kỳ kẻ còn sống nào.
- Quái vẫn chọn ngẫu nhiên trong tất cả người và pet, vì không biết máy chủ gốc chọn thế nào.
- Mục tiêu đã gục trước lượt: pet tự chọn kẻ khác (chữ trong hướng dẫn pet của bản gốc), đòn thường của người vẫn mất.

## Tê liệt (trạng thái 70)

- Client gốc đặt tên trạng thái 70 là `BATTLE_STATE_LIGHT` (`Battle.as:51`). Kháng Tê Liệt là thuộc tính 23, "Thạch chính xác" là thuộc tính 57. Các bùa hóa đá, đóng băng đều là trạng thái 70.
- Trước 25/12/2026 không trận nào đọc hai số này. Nay tính như choáng, mê, độc (`buff_text.go`, `battle_resist.go`), nên món ăn kháng tê liệt (1700, 2700) có tác dụng.

## HP, MP của pet sau trận

- Từ 26/12/2026, theo yêu cầu của Phan: nhân vật và pet hồi đầy HP, MP miễn phí sau mỗi trận, túi cứu thương của bản gốc bỏ đi. Nhân vật gục trong trận thua vẫn phải dùng Hình Nhân hoặc về điểm an toàn.
- Dự án chọn: pet gục thì còn 1 HP.

## Công thức sát thương

Không có công thức gốc trong client, dữ liệu hay các trang web đã tìm (25/12/2026). Hướng dẫn chính thức chỉ nói bằng lời: [chỉ số nhân vật, bản phồn thể](http://mc.funmily.com/03guide/index_08-04.shtml), [thuộc tính trang bị, 06/08/2009](https://mc.lezi.com/info.php?id=1743).

Có nguồn và đã theo (`magic_blow.go`):

- Né tránh chỉ tránh đòn vật lý. Trước 25/12/2026 ma pháp cũng bị né.
- Liên kích chỉ theo đòn vật lý. Chiêu ma pháp chỉ liên kích khi chữ của nó ghi vậy (60711, 71051).
- Khác hướng dẫn theo lời Phan (25/12): phản kích trả cả đòn ma pháp, và đòn phản cũng liên kích được. Hướng dẫn chỉ ghi phản kích khi bị đánh vật lý.
- Bạo kích: 2 + b lần đòn thường, Xạ Thủ 2,5 + b, b là Sát thương bạo (thư mục tham khảo của Phan, duyệt 30/12/2026; trước đó nhân 2 x (1 + b)). Đổi lại ở `CriticalBlow` và `MarksmanCriticalMore` trong `damage.go`.
- Chuỗi nguyên tố của Xạ Thủ: xem mục 4 của `missing-original-numbers.md`.

Tự đặt, không có nguồn:

| Số | Giá trị | Chỗ |
| --- | --- | --- |
| Thang phòng ngự | công của người đánh, không thấp hơn 300 + 5 x cấp, cho mọi trận (với quái từ 25/12, người và pet từ 31/12/2026) | `defenseReduction` |
| Theo cấp người đánh | +2% sát thương mỗi cấp | `damage.go` |
| Dao động | 90% đến 110% | `damage.go` |
| Đòn liên kích, đòn phản kích của quái (người và pet: 100%, Phan chọn 30/12/2026) | 60%, 50% (có từ bản code đầu tiên 03/10/2026, không ghi nguồn) | `damage.go` |
| Mỗi đòn liên của đánh thường, người và pet | 100%, tối đa 11 đòn | `chain_blows.go` |
| Trần né, giảm sát thương | 50%, 75% | `damage.go` |
| Máu quái thường và quái Mạnh ở map | 22 boss map theo bảng máu người chơi bản gốc ghi năm 2010 (lequ.com); các con khác: thể chất x tư chất x `life` x 0,4 mỗi cấp, chỉnh theo bảng đó. Quái thường không có bảng riêng nên vẫn là suy luận. Từ 29/12/2026 quái Mạnh từ cấp 80 có máu tối thiểu 33,05 x cấp^1,5744 (cấp 112: 55.600, cấp 160: 97.500), bằng nửa đường máu boss của bảng 2010. Đây là số suy ra, không phải số gốc, Phan chưa chọn số; bỏ lại bằng `strongFloorScale = 0` | `wild_stats.go` |
| Độ mạnh khi khắc hệ | x1,25 và x0,75. Hệ nào khắc hệ nào thì theo đúng chữ của client từ 29/12/2026 (`beatenElements`): Quang khắc Ám; Ám khắc Phong, Địa, Thủy, Hỏa; bốn hệ này khắc Quang; Phong > Địa > Thủy > Hỏa > Phong. Trước đó là vòng Ngũ Hành tự đặt | `getElementModifier` |
| SP | mang vào tối đa 80, +5 mỗi hiệp, +5 mỗi đòn | `spirit.go` |
| Bắt pet | 20 + 65 x phần HP đã mất, trần 95, chia cho độ khó | `catch.go` |
| Kinh nghiệm theo chênh cấp | +5% mỗi cấp quái cao hơn, -10% mỗi cấp thấp hơn | `damage.go` |
| Tiền của quái | cấp x 5 | phần thưởng trận |
| Quái chọn mục tiêu | ngẫu nhiên, hồi máu dưới 70%, nghỉ dưới 30% | `npc_ai.go` |

## Boss đứng ở bản đồ 200

Bản đồ 200 là chỗ gốc để tạm NPC, không phải nơi xuất hiện. `frontend/s/sv/profile/activity.xml` ghi chỗ thật của 13 boss, đều ở kênh 1: Chiến Thần (42), Ma Thần (35), Tà Thần (22), Tử Thần và Ma Chiến (23), Ác Thần (29), Thạch Yêu (18), Bách Thảo Tinh (19), Phủ Ma (21), Quỷ Vương (24), Avatar (36), Atula Vương (20), Solomon (56). Giờ xuất hiện không có trong dữ liệu. Mehdi, Rada, Buli, Bula không có bản đồ nào. Chưa đặt con nào, chờ Phan.
