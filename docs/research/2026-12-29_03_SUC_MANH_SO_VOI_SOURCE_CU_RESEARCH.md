# Sức mạnh: hôm nay so với source cũ

> **Cập nhật 29/12/2026, 20:52:** điểm 1 (né) và điểm 2 (bạo từ Xảo) đã có kết luận cho nhân vật: Phan duyệt công thức theo bảng chuẩn, ghi ở `docs/memory/unified-stat-formula.md`. Đề xuất cũ của hai điểm này trong file không còn dùng cho nhân vật. Pet, quái và boss chưa đổi. Các điểm 3 đến 14 vẫn chờ Phan.

Ngày 29/12/2026. Chỉ đọc và tính, không sửa mã, dữ liệu hay công thức nào.

- **Source cũ** là commit đầu tiên `8c516bdf8`. Kho gốc luthebao/mcgame không có trên máy nên không so được với nó.
- **Hôm nay** là commit `445abe0a4` trên `dev`. Máy chủ đang chạy bản dựng 19:04 ngày 29/12. Trong bản đó tôi thấy đường cong né, máu thấp nhất của quái Mạnh và bảng máu boss sổ tay, tức là các thay đổi trong ngày đã có hiệu lực.
- **Cách đo:** cùng nhân vật, cùng dữ liệu, tính bằng mã cũ và mã mới. Sau đó tắt từng thay đổi một để đo riêng. Số đòn đánh là trung bình 20.000 đòn thường (100% công), chưa tính chiêu, liên kích, phản kích.

## Kết luận

1. **Bảng dữ liệu sức mạnh không bị sửa số nào:** quái, boss, kỹ năng, trang bị, bộ, sao, ngọc, ấn, tọa kỵ, thiên phú, chiến hồn. Chỉ khác tên và mô tả đã dịch, 4 bộ dụng cụ đào mới (2501 đến 2504), và cấp yêu cầu của 8 vật phẩm (như 1414 đến 1418 từ 1 lên 80, 1727 từ 30 xuống 1).
2. **Hệ số từ điểm thuộc tính** ra máu, năng lượng, công, thủ, chính xác, tốc độ giữ nguyên như source cũ. Chỉ né và bạo bị đổi.
3. **Máu và công của người, pet tăng nhiều** vì các tính năng trước đây không cộng chỉ số hoặc chưa có, nay đã cộng.
4. **Chưa thấy lỗi tính toán ở các hệ số giữ nguyên.** Tôi không so được với bảng số của game gốc, nên đây không phải bằng chứng là mọi số đều đúng bản gốc.

### Những câu tôi từng nói mà chưa chứng minh được

- "Né cũ sai so với bản gốc": **chưa chứng minh.** Công thức mới chỉ dựa vào đoạn trích tìm kiếm của wiki người chơi, tôi chưa mở được trang.
- "Bạo từ nhanh nhẹn là mình tự cho": **sai.** Số này có trong source cũ. Chữ trong game không nhắc bạo khi nói về Xảo, nhưng điều đó không chứng minh source cũ sai. Bạn bảo sửa dựa trên thông tin sai này của tôi.
- "Quái mặc định 5 bạo là sai": **chưa chứng minh.**
- "Máu quái theo cấp mũ 3 là sai": **chỉ có nguồn cho 22 con** trong danh sách người chơi năm 2010. Quái thường khác là tôi suy ra.

## Chỉ số cũ và mới

| | Máu | Công | Thủ | Tốc độ | Chính xác | Né | Bạo |
|---|---|---|---|---|---|---|---|
| PeakChienBinh (160) | 1.733.171 → 8.906.917 | 243.766 → 804.082 | 407.182 → 1.623.104 | 72.596 → 150.552 | 453 → 697 | 163 → 127 | 190 → 275 |
| PeakXaThu (160) | 1.668.970 → 7.558.128 | 241.257 → 748.980 | 379.750 → 1.180.247 | | 397 → 595 | 153 → 124 | 197 → 292 |
| PeakDanhY (160) | 1.671.218 → 7.692.702 | phép 219.679 → 704.200 | 396.686 → 1.209.656 | | 206 → 341 | 118 → 114 | 149 → 272 |
| Hạo Thiên (50) | 1.332.536 → 4.352.157 | 119.911 → 422.709 | 295.495 → 740.804 | 47.815 → 90.781 | 335 → 359 | **439 → 111** | **433 → 168** |
| Lôi Lân Ảnh | 862.219 → 6.575.421 | 180.399 → 1.404.751 | 187.872 → 1.015.987 | 29.519 → 199.991 | 6.318 → 20.658 | **652 → 76** | **529 → 174** |

| Chỉ số khác | PeakChienBinh | Hạo Thiên | Lôi Lân Ảnh |
|---|---|---|---|
| Năng lượng | 68.414 → 75.740 | 65.015 → 83.745 | |
| Công phép | 158.149 → 441.295 | 96.924 → 230.269 | |
| Thủ phép | 402.404 → 1.393.035 | 292.013 → 663.555 | 92.425 → 1.229.425 |
| Liên kích | 0 | 7 → 18 | 14 → 24 |
| Phản kích | 21 → 21 | 0 | 48 → 53 |
| Kháng bạo | 78 → 154 | 66 → 112 | |
| Tăng sát thương vật lý / phép | 35/35 → 92,6/49,6 | 35/35 → 69,7/65 | 0 → 65/22 |
| Giảm sát thương cuối vật lý / phép | chưa có (55 điểm này từng là xuyên phòng) → 84,9/60,1 | chưa có (35, từng là xuyên phòng) → 55/35 | 0 → 92/52 |
| Xuyên phòng | không dùng riêng → 38,1 | → 79,7 | → 72 |

| Quái và boss | Máu | Né | Bạo | Khác |
|---|---|---|---|---|
| Mehdi Urboss | 120.546.562 → 75.937.500 | 975 → 198 | 770 → 20 | công 526.500 → 202.000, còn nhân 1,5; liên và phản kích 0 → 80 |
| Rada | 835.993.600, không đổi | 840 → 63 | 770 → 20 | liên 30, phản 15, xuyên 30 |
| Lôi Nộ Chiến Ma (117) | 5.745.786, không đổi | 71 → 24 | 88 → 28 | |
| Bọt Thủy Tinh (55) | 374.135, không đổi | 32 → 17 | 44 → 20 | |
| Dơi Vĩnh Dạ thường (117) | 127.808 → 3.734 | | | |
| Dơi Vĩnh Dạ Mạnh (117) | 127.808 → 59.610 | | | |
| Tùy Tùng Huyết Tộc | 326.860 → 4.422.600 | | | theo bảng bạn gửi, nhân 1,5 |

| Một đòn thường | Mã cũ | Hôm nay |
|---|---|---|
| PeakChienBinh đánh Mehdi | 4.170, trượt 50% | khoảng 14,8 triệu |
| PeakChienBinh đánh Rada | 3.852, trượt 50% | khoảng 12,1 triệu |
| Lôi Lân Ảnh đánh Rada | 1.747 | khoảng 33,5 triệu |
| Hạo Thiên đánh Mehdi | 337 | khoảng 2,85 triệu |
| Mehdi đánh PeakChienBinh | 7.446 | 8.092 |
| Rada đánh Hạo Thiên | 12.016 | 470.125 |
| PeakChienBinh đánh PeakXaThu | 9.776 (171 đòn mới hạ) | khoảng 619.000 (12 đòn) |

Với mã cũ, nhân vật đỉnh cao cần hàng nghìn đòn mới hạ được Mehdi hoặc Rada, nên không thắng được trong 30 vòng.

## A. Chưa có lời duyệt riêng của bạn, ảnh hưởng lớn ở trên

"Trả về" nghĩa là về đúng source cũ. Bảng xếp theo mức ảnh hưởng, còn số thứ tự trùng với danh sách trong tin nhắn.

| Số | Source cũ | Hôm nay | Commit | Ai quyết, nguồn | Ảnh hưởng khi trả về | Đề xuất |
|---|---|---|---|---|---|---|
| 6. Xuyên phòng | Bỏ qua một phần thủ theo phần trăm, lấy từ ô `praDef` | Xác suất bỏ qua toàn bộ thủ, lấy từ ô xuyên phòng `finalDefy` | `f737e8cf5` 24/12, `f1b18914a` 25/12 và mã trận | Tự làm. Client ghi rõ tên hai ô, nhưng kiểu "xác suất bỏ hết" là tôi tự hiểu | Người đánh người giảm khoảng 65 đến 110 lần: PeakChienBinh đánh PeakXaThu 619.000 → 9.300. Đánh boss giảm 0 đến 12%, boss đánh mình tăng khoảng 12% | **Giữ tạm.** Trả về thì hai người mạnh cần khoảng 800 đòn mới hạ nhau, dài hơn cả mã cũ (171) |
| 4. Máu quái bản đồ | Cấp × cấp × cấp / 1000 | Tăng 0,4 mỗi cấp; 22 con theo danh sách 2010; quái Mạnh từ cấp 80 có mức thấp nhất | `e24860cea`, `f0e80bdae`, `c5b770942` 25/12; `7a62ffbed` 29/12 | Tự làm. Danh sách 2010 chỉ có 22 con, còn lại suy ra | Dơi Vĩnh Dạ thường 3.734 → 127.808, Mạnh 59.610 → 127.808. Quái thấp cấp đổi ít | **Trả về**, đúng với lời bạn báo máu quá thấp |
| 2. Bạo từ nhanh nhẹn | 0,10 bạo mỗi điểm nhanh nhẹn sau tư chất và trưởng thành | Không có | `3bbb88398` 29/12 | Bạn bảo "Sửa ngay", nhưng theo thông tin sai của tôi | PeakChienBinh 275 → 407, Hạo Thiên 168 → 527, Lôi Lân Ảnh 174 → 1.159. Mehdi 20 → 770, nên đánh mình đau gấp đôi | **Trả về** |
| 1. Né từ nhanh nhẹn | 0,11 né mỗi điểm nhanh nhẹn sau tư chất và trưởng thành | Đường căn bậc hai của wiki người chơi | `dcb7fa7fe` 29/12 | Tự làm. Bạn chỉ nhờ kiểm tra. Nguồn là đoạn trích tìm kiếm | PeakChienBinh 127 → 240, Hạo Thiên 111 → 452, Lôi Lân Ảnh 76 → 1.242. Mehdi 198 → 975, nên PeakChienBinh và Hạo Thiên lại trượt 50% đòn vật lý | **Trả về** |
| 7. Giảm sát thương cuối | Ô `praDef` là xuyên phòng của người đánh | Ô `praDef` giảm sát thương của người bị đánh | `f737e8cf5` 24/12, `f1b18914a` 25/12 | Tự làm. Client ghi ô này là "Giảm sát thương cuối" | Bỏ đi thì Mehdi đánh PeakChienBinh đau gấp 6,6 lần đòn vật lý, 2,5 lần đòn phép | **Giữ**, client ghi rõ |
| 8. Bạo gấp mấy lần và mức trần | Gấp 1,5 lần, tỉ lệ tối đa 50% | Gấp 2 lần, tối đa 100% | `f82942e44` 25/12 cho mức gấp 2 lần | Tự làm. Gấp 2: hướng dẫn mc.lezi.com. Trần 100%: một hướng dẫn trên lequ.com nói đến mức 70% trở lên | Mỗi phần bớt khoảng 25% sát thương. Cả hai: PeakChienBinh đánh Mehdi 14,8 → 9,2 triệu, Lôi Lân Ảnh 42,5 → 23 triệu | **Giữ**, có hướng dẫn của game gốc. Nguồn này không phải mã gốc |
| 5. Hàng trước, hàng sau, và hồi máu | Đứng trước đánh +10%; cận chiến vào hàng sau −30%; đánh xa −10%; hồi máu +1% mỗi cấp | Đã bỏ hết | `8c5c6ee1c` 25/12 | Tự làm, theo câu "chỗ nào bị thiếu dữ liệu thì tạm để trống" của bạn | Hồi máu ở cấp 160 tăng gấp 2,6 lần; đòn đánh đổi theo chỗ đứng | **Trả về**, source cũ có sẵn |
| 9. Đòn phép | Né được như đòn vật lý, liên kích được | Không né được, chỉ liên kích khi mô tả ghi | `d9fcdb162` 25/12 | Tự làm, theo hướng dẫn game gốc | Đòn phép lại có thể trượt tới 50% | **Giữ** |
| 10. Hệ khắc nhau | Quang > Địa > Thủy > Ám > Phong > Quang; Hỏa không khắc ai | Quang > Ám; Ám > bốn hệ; bốn hệ > Quang; Phong > Địa > Thủy > Hỏa > Phong | `87ab22cd6` 29/12 | Tự làm. Nguồn là chữ trong client, `Language.as` GAMEPREDEF_S 249 đến 254 | Mức cộng trừ vẫn là 25% như cũ, chỉ đổi cặp | **Giữ**, chữ trong game ghi rõ |
| 3. Quái không có bạo trong dữ liệu | Mặc định 5 bạo | 0 | `4b4ddc272` 29/12 | Tự làm | Rất nhỏ. Trả về mục 2 thì phần lớn quái đã có bạo | **Trả về** |
| 11. 15 sách kỹ năng pet không dạy gì | Không có tác dụng | Dạy kỹ năng, ghép theo hệ, bậc và tác dụng. "Man Lực" (2242) luôn ra 4172 (+5% / −5%), trước là ngẫu nhiên 4172 hoặc 60903 (+5000) | `27f94e1d1` 29/12 | Tự làm, dữ liệu không có liên kết | Trả về thì 15 sách lại không dùng được | **Giữ**, nhưng bạn nên xem từng cặp sách |
| 12. Chín kỹ năng pet thần thú | Để trống số | Số từ trang VTC cũ và trang tiếng Trung | `7d6c007db` 25/12 | Tự làm. Chỉ là đoạn trích tìm kiếm. Bạn được báo ngày 25/12 | Các chiêu này mất số | **Giữ** đến khi bạn có số đúng |

## B. Tính năng nâng sức mạnh nay đã cộng chỉ số

Bạn yêu cầu chung ngày 24/12: "Tìm tất cả các feature nâng sức mạnh cho ng chơi nhé" và "Cả pet nữa, test tất cả các tính năng miễn là có thể nâng chỉ số ngừoi chơi và pet". Bạn chưa duyệt từng con số. Phần lớn lấy từ bảng dữ liệu hoặc chữ của client, nên tôi đề xuất **giữ** cả nhóm (số 13).

Cột bên phải là chỉ số PeakChienBinh mất đi nếu tắt riêng mục đó. Các mục có từ source cũ nhưng nay tính khác được ghi rõ.

| Mục | Máu | Công | Ghi chú |
|---|---|---|---|
| Ngọc cấp 5, mỗi viên +1% máu | −2.348.680 | | `8329a3c1f`. **Ảnh hưởng máu lớn nhất.** Nguồn: hướng dẫn khảm trong client, EQUIPTFUNCPANEL_S 39 |
| Kỹ năng bị động | −936.116 | −149.493 | `982340bb6`, thủ −766.023 |
| Mật bảo tính theo hàm riêng | −2.170.812 | −40.734 | `0cfd9e2c9`. Tắt nghĩa là quay về cách tính như trang bị thường |
| Tọa kỵ | −669.804 | −74.383 | `a8d46e44e` |
| Huân chương thám hiểm, cộng mọi cấp | −643.365 | −90.885 | `a610ad4a7`. Tắt là bỏ cả mục, không phải về cách cũ |
| Phù văn | −466.378 | −51.837 | `de5b73b4c`; giảm sát thương cuối −20 |
| Trang bị đủ 10 sao | −542.003 | −55.074 | `0a49e68d6`. Client ghi máu +10/20/30%, công +5/10/15% |
| Ấn chương (sách khắc ấn) | −473.280 | −50.370 | `a48e40d82` |
| Ma tâm | −305.946 | −5.556 | `0cebc5cc7`; xuyên phòng −7,7. Vì mục 6, tắt nó làm đòn PeakChienBinh đánh PeakXaThu còn 8% |
| Thăng hoa trang bị | −295.800 | −32.850 | `4600966aa` |
| Giác tỉnh, cộng mọi cấp | −295.800 | −32.850 | `be5959216`. Cũ chỉ cộng cấp hiện tại. Tắt là bỏ cả mục |
| Tiểu tiên | −198.601 | −39.071 | `f737e8cf5` |
| Mật bảo trận (công thức bí ẩn) | −98.679 | −5.519 | `2af52677f` |
| Dòng linh lực trên trang bị | −70.992 | −7.886 | `97e5ea09f`; giảm sát thương cuối −9,6 |
| Dòng khóa trên trang bị | +158.645 | −12.069 | `dea8cccc6`. Cũ cộng số thẳng, nay là phần trăm dòng chính. Đây là chênh lệch so với cách cũ |

Khác trong nhóm này, chưa đo riêng: tỉ lệ nhỏ hơn 1 không còn bị nhân 100 (`0b75be6fd`), chữ số lẻ được giữ, danh hiệu cộng số ghi trong mô tả (`351fb061b`), vũ khí đang đeo cho chiêu (`15d21b1cc`), sao cũ của ma pháp trận không còn cộng chỉ số (`be5959216`, client không hiện chỉ số).

### Pet

| Phần | Source cũ | Hôm nay | Nguồn |
|---|---|---|---|
| Trưởng thành | Hệ số gốc cộng phần thêm | Theo phẩm chất trong bảng pet | client, `5910ace5e` |
| Tư chất, sao, tiến hóa, lông vũ, nuốt pet | Quy tắc riêng, như tiến hóa +5% tư chất | Theo bảng và cửa sổ pet | client, `65fcb0df5`, `fc02b1f0a` |
| Chỉ số bẩm sinh (liên, phản, bạo, né, chính xác, tốc độ, xuyên phòng) | Không dùng | Dùng đúng số trong bảng | bảng quái, `782d6c666`. **Đơn vị là tôi tự hiểu** |
| Hộ vệ, hồn, đá, thiên phú, chân hồn, khế ước, sổ tay | Phần lớn không cộng | Đã cộng | bảng và client, 24 đến 25/12 |

### Chiêu trong trận

Source cũ lấy cột "kinh nghiệm học chiêu" làm sát thương và cột khác làm hệ số. Nay phần trăm và tác dụng đọc từ mô tả chiêu (`56a73d725`, `094df99f4`, 25/12). Bạn yêu cầu chung ngày 25/12: "Đảm bảo tất cả các chỉ số sức mạnh, kĩ năng, lối chơi phải tuân theo tuyệt đối bản gốc". Đề xuất **giữ** (số 14).

Vì tác dụng đọc từ mô tả, dịch lại chữ có thể đổi tác dụng. Commit dịch `7dc693530` đã làm vậy với Ma Kiếm Hủy Diệt (6379), nay hồi 10% máu khi hạ địch, và các chiêu 6401, 6405, 6417.

Chuỗi hệ của Xạ Thủ (×1,8 và ×2,2) dựa trên game tham khảo; tỉ lệ 25% ra Quang là đoán.

## C. Bạn đã yêu cầu hoặc duyệt, đề xuất giữ

| Phần | Hôm nay | Lời của bạn |
|---|---|---|
| Thủ khi đánh với quái | So với công của người đánh, không chỉ với 300 + 5 × cấp. `92065b7cd`, `0a3360efd` | "duyệt tất cả", 25/12 lúc 10:50, trả lời câu hỏi "đổi công thức sát thương không". Câu hỏi có ghi rõ đây không phải công thức gốc. Việc người đánh người giữ cách cũ là tôi chọn, đã báo bạn |
| Trần liên kích 25% và phản kích 30% | Nâng lên 100%. `42584afc3` | Bạn đã đồng ý ngày 25/12 |
| Phản kích liên kích được | Có. `a33ed7736` | Theo trí nhớ của bạn |
| Boss dùng chiêu | Dùng chiêu trong dữ liệu mỗi vòng, cũ chỉ 30%. `0594697ac` | "khôi phục cả hệ thống kĩ năng và trí thông minh sử dụng kĩ năng của các boss". Cách chọn chiêu là ước lượng |
| Boss sổ tay | Theo bảng bạn gửi; từ Ma Chiến trở lên nhân 1,5. `8d6083226` | "gấp 1,5 lần ấy" |
| Boss bản đồ cấp 5 đến 45 | Máu theo danh sách 2010. `3d2a53fdb` | "boss map thì cứ giữ vậy cũng oke rồi" |
| 29 boss bản đồ chưa có trận, khiêu khích của pet, boss đứng giữa | Đã thêm. `734143c38`, `8d7d7630c` | Bạn yêu cầu |
| Chiêu khống chế như Mê Tâm | Boss không né được | Bạn nêu ra |

Thủ khi đánh với quái là phần quyết định lớn nhất ở trận boss. Bỏ nó thì PeakChienBinh đánh Mehdi còn 40%, và Mehdi đánh PeakChienBinh chỉ còn khoảng 10 đến 12%.

## Cách trả về và thứ tự

Mỗi mục trả về riêng được. Các điểm cần chú ý:

1. **Mục 4:** trả cả bốn commit cùng lúc. Nếu chỉ trả máu quái thường, mức thấp nhất của quái Mạnh không còn cần nữa. Giữ lại 14 boss bản đồ cấp 5 đến 45 và bảng sổ tay vì bạn đã duyệt.
2. **Mục 2 và 1:** đều ở `stats/profile.go`, trả riêng được. Cả hai áp dụng cho người, pet và boss. Trả cả hai thì PeakChienBinh đánh Mehdi trung bình còn 7,4 triệu mỗi đòn, vì trượt một nửa. Mehdi đánh lại đau gấp đôi.
3. **Mục 3:** trả cùng mục 2.
4. **Mục 6 và 7:** hai nửa của cùng một thay đổi. Muốn giống hệt source cũ thì trả cả hai. Chỉ trả mục 6 thì xuyên phòng vẫn lấy từ đúng ô, nhưng tính theo phần.
5. **Mục 8, 5, 9, 10:** độc lập với nhau.
6. Sau khi trả về phải sửa các bài kiểm thử và ghi chú đi kèm, rồi dựng lại máy chủ.

## Giới hạn của lần đo

- Các số của mỗi mục đo trên mã hôm nay, tắt từng mục một. Các mục nhân với nhau nên không cộng dồn được.
- Mục "xuyên phòng" khi trả về được tính bằng ô xuyên phòng `finalDefy` với công thức phần trăm cũ. Source cũ dùng ô `praDef`, nên số có thể khác.
- Mục 5 và 9 không đo bằng đòn đánh, chỉ tính từ công thức. Mục 11 và 12 không đo.
- Tôi chỉ tìm lời duyệt trong khung chat dự án đến 16:09 ngày 25/12, ba thread liên quan và ghi chú. Có thể bạn đã duyệt ở chỗ khác mà tôi chưa thấy.
- Bạn cũng nhắn "approve tất cả các thread" ngày 25/12 lúc 13:36. Câu đó không nêu công thức nào, nên tôi không tính là duyệt cho mục nào ở phần A.
