# Kỹ năng và cách ra chiêu của boss

Cập nhật 25/12/2026. Bảng ở cuối in lại được bằng `peakchar -bosses` (chỉ đọc).

## Nguồn

- Dữ liệu gốc `data_tbl_creature_skill`: 335 trong 499 boss có danh sách kỹ năng. Dòng lặp là lỗi nhập, chỉ tính một lần.
- Hai bài hướng dẫn cũ khớp với danh sách này: mc.lezi.com/info.php?id=2350 (2/2010, boss dã ngoại) và id=2272 (1/2010, Chiến Thần, Ma Thần).
- mc.lezi.com/info.php?id=2914: Atula tìm người nhanh nhất và người đánh mạnh nhất trong đội.
- Client và trang chính thức tiếng Việt không có kịch bản ra chiêu nào. Cột `aiid` cho thấy máy chủ gốc có kịch bản riêng cho một số boss, kịch bản đó không tìm thấy.

## Video trận thật (xem 25/12/2026)

| Video | Đọc được |
|---|---|
| youtube ubiRkoManZA, 1/2018, bản gốc Việt Nam, xạ thủ 150 và pet đánh Mehdi | Mehdi Urboss (xanh) mỗi lượt dùng một trong Sám Hối 5878, Tiên Tri Ngày Tận Thế 5876, Lời Nguyền Tuyệt Vong 5877. Fernando (hồng) dùng Thần Ma Cuồng Vũ 5880. Trúng xạ thủ 83 đến 87 nghìn, trúng pet 115 đến 119 nghìn, có đòn 412.357, 414.372 và 698.794 lên pet. Kịch Độc 247.365 mỗi lượt, khớp với 10% máu tối đa |
| youtube AqFN74D3P3E, 1/2019, bản gốc, 5 người đánh Rada cấp 160 | Lượt 1 Nhật Thực Vĩnh Hằng 2.353.444, 2.376.751, 2.439.418. Lượt 2 Thâm Uyên Nhãn. Lượt 3 Địa Ngục Kiếm 356 đến 481 triệu lên 3 mục tiêu (giết ngay). Lượt 4 Chúc Phúc Minh Phủ. Phản kích 15 đến 17 nghìn |
| youtube 5C1CjiuPGNE, bản NEO | Rada dùng Tà Ác Kích hai lần (một lần hồi 34.586.105 máu) và Âm Độ Tuyệt Đối |

- Danh sách cũ của Mehdi (5902 đến 5905) là suy ra sai, đã thay. Mehdi Anh ghép với Mehdi Urboss, Mehdi Em ghép với Fernando theo màu (`color_code` -180 và 0).
- Rada: 6 trong 7 chiêu đã thấy trong video, chỉ còn Thán Tư Tường 6837 là suy ra. Chưa biết thứ tự ra chiêu có cố định không, máy chủ vẫn chọn ngẫu nhiên.
- 412.357 và 414.372 gần bằng 1,5 lần công ma pháp 276.000 trong dữ liệu. Có thể bản gốc không cộng thêm sát thương theo cấp và chỉ dao động khoảng 2%. Phần cộng 2% mỗi cấp đã bỏ ngày 30/12/2026 theo lời Phan; dao động 10% còn giữ vì không biết thủ của nhân vật trong video.

## Cách ra chiêu (`internal/domain/combat/npc_ai.go`)

- Trận có boss: mọi quái có kỹ năng dùng một kỹ năng mỗi lượt, chọn đều trong các chiêu đang dùng được. Đây là ước lượng từ bài về Chiến Thần: lượt đầu 3 đến 4 trong 9 Thủ Vệ dùng Hoành Tảo, mỗi Thủ Vệ lúc đó có 3 chiêu dùng được.
- Bị khiêu khích hoặc phong ấn thì đánh thường, đúng như bài cũ. Từ 30/12/2026 (`taunt.go`): bị trào phúng là "không chịu sự điều khiển" (trạng thái 893), nên mọi lệnh, cả phòng thủ và dùng đồ, đều thành đòn đánh thường vào kẻ trào phúng; chỉ bỏ chạy là vẫn được. Kẻ trào phúng chết hoặc bị Họa Địa thì quái chọn mục tiêu khác. Trước đó boss đứng yên khi đã chọn chiêu cho chính mình hoặc đồng đội (Rada: Thán Tư Tường 6837).
- Tự đặt, chưa có nguồn: hồi máu khi có đồng đội dưới 70% máu, hồi MP khi dưới 30%, hồi sinh khi có đồng đội chết, không lặp lại trạng thái tốt đang còn, mục tiêu ngẫu nhiên (trừ Atula).
- Quái thường, trận không có boss: vẫn chỉ đánh thường.
- Boss được dùng liên kích, phản kích, xuyên phòng ngự và kháng xuyên có sẵn trong dữ liệu gốc.

## Cách hiểu chữ của kỹ năng

- "Trực tiếp giết", "trảm sát", "hạ gục": giết chắc chắn, không tác dụng lên boss.
- "Miễn sát thương", "Vô địch": giảm 100% sát thương loại đó trong số lượt ghi trong bảng.
- Rada, Tà Ác Kích: 3 đòn, mỗi đòn 800%, hồi máu bằng 500% sát thương. "Tối đa 60% HP": một đòn không lấy quá 60% máu. Nhật Thực Vĩnh Hằng luôn lấy đủ 60% máu tối đa của mục tiêu: đây là tự đặt. Video cho khoảng 2,4 triệu gần như bằng nhau ở mọi mục tiêu, nên bản gốc cũng có thể là một mức cố định.

## Chưa làm được

- Chiêu triệu hồi thêm quái (loại 24, trừ hồi sinh): chưa thấy cách client thêm quái giữa trận. Ảo ảnh của Atula (6025) cũng vậy.
- Chiêu ghi "sát thương cực lớn" không kèm số: đang tính 100%, trừ Nhật Thực Vĩnh Hằng.
- Không có số nên bỏ qua: Tương Sinh Nguyên Tố 6017, Lão Thái Long Chủng 5973, Ma Thần Nhập Thể 5971, Cuồng Nộ 6868, Xả Thân 6869, Bất Động Như Sơn 6871, Quân Lệnh Như Sơn 6872 và 6873, Thứ Dân Nộ 6876, Trấn Tĩnh 6887. Chiến Hỏa 5904 không ghi lượng MP bị đốt nên chỉ gây sát thương.

## Đánh thử (nhân vật cấp 160 mạnh nhất, 10 trận mỗi dòng, thắng trước lượt 30)

| | Mehdi | Rada | Hành Lang 11 |
|---|---|---|---|
| ChienBinh | 10 | 10 | 0 |
| XaThu | 10 | 0 | 0 |
| DanhY | 3 | 0 | 0 |
| Cả ba | 10 | 10 | 0 |

- ChienBinh thắng Rada vì pet Lôi Lân Ảnh khiêu khích liên tục, Rada không ra được chiêu nào. Không có pet này thì Rada giết trong vài lượt đến vài chục lượt.
- Hành Lang 11 trước đây cả ba thắng 10/10. Nay Can Tướng và Mạc Tà hồi 50% máu cho cả đội quái, hồi sinh nhau, Kiếm Thánh giết 5 người một chiêu. Danh sách chiêu của tầng này là suy ra, không phải gốc.

## Độ tin của phần suy ra

Mỗi chiêu nằm trong bảng kỹ năng gốc và không quái nào khác dùng. Chắc hơn cả là chiêu có tên hoặc chữ gọi đúng boss: Mehdi tầng Kiếp Nạn 6018, Quỷ Vương 5967 và 5970, Solomon 6041, Can Tướng và Mạc Tà 6826, 6827, 6829, Tà Linh 5987 đến 5989, Lôi Nộ 5985. Chiêu của Mehdi, Fernando và Rada: xem mục video. Các chiêu còn lại xếp theo khối liền nhau theo thứ tự boss được thêm vào.

## Suy ra từ tên và thứ tự kỹ năng, hoặc thấy trong video (87 quái)

| Mã | Tên | Kỹ năng |
|---|---|---|
| 786 | Atula Vương | Rừng Tu La (6026), Nghịch Chuyển Âm Dương (6027), Tu La Luân Hồi (6028), Tu La Luân Hồi (6029) |
| 806 | Solomon | Thợ Săn Ma Thần (6040), Solomon Chi Nộ (6041), Ma Hồn Chi Lực (6042) |
| 817 | 72 Cột Ma Thần | Ma Thần Hiến Tế (6044), Ma Chi Quyến CỐ (6045), Ma Thần Loạn Vũ (6046) |
| 1193 | Mehdi Anh | Tiên Tri Ngày Tận Thế (5876), Lời Nguyền Tuyệt Vong (5877), Sám Hối (5878) |
| 1194 | Mehdi Em | Thần Ma Cuồng Vũ (5880) |
| 1245 | Chu Ma Vương【Quái Chính 5 Chu Ma Điện】 | Địa Ngục Liên Kích (5894), Lưỡi Hái Tử Thần (5895) |
| 1246 | Pháp Sư Áo Xanh【Tiểu Quái 5 Chu Ma Điện】 | Loạn Vũ Tà Linh (5898), Trượng Tà Linh (5899), Cường Hóa Tà Linh (5900) |
| 1247 | Lôi Nộ Chiến Thú【Tiểu Quái 5 Chu Ma Điện】 | Sấm Sét Ngập Trời (5896), Lôi Nộ Chiến Kiếm (5897) |
| 1248 | Thủ Hộ Chi Linh【Tiểu Quái 5 Chu Ma Điện】 | Vạn Tiễn Xuyên Tâm (5901) |
| 1252 | Chu Ma Vương【Quái Chính Chu Ma Điện】 | Địa Ngục Liên Kích (5894), Lưỡi Hái Tử Thần (5895) |
| 1255 | Hydra | Ngày Diệt Vong (5935), Phong Bạo Diệt Vong (5936), Độc Dịch Chí Mạng (5937), Đại Lăng Thao Thiên (5938), Dung Nham Địa Ngục (5939) |
| 1256 | Hydra (Nhỏ) | Độc Dịch Chí Mạng (5937), Đại Lăng Thao Thiên (5938) |
| 1269 | Ma Hồn【Kiếp Nạn Vô Ưu - Ma Hồn】 | Bộc Phá Nguyên Tố (5996), Ngũ Sắc Rực Rỡ (5997), Tương Sinh Nguyên Tố (6017) |
| 1272 | Ma Chiến【Kiếp Nạn Vô Ưu - Ma Chiến】 | Ma Thần Tiếu Thiên (5963), Chiến Vũ (5964) |
| 1273 | Phân Thân Ma Chiến【Kiếp Nạn Vô Ưu - Tiểu Quái Ma C | Ma Thần Tiếu Thiên (5963), Chiến Vũ (5964) |
| 1274 | Quỷ Vương【Kiếp Nạn Vô Ưu - Quỷ Vương】 | Quỷ Vương Chi Nộ (5965), Vũ Điệu Ma Quỷ (5966) |
| 1275 | Kẻ Vãng Lai【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 1 | Trùng Sinh Chi Lực (5967), Sinh Sinh Bất Diệt (5968), Sinh Chi Liệm (5975) |
| 1276 | Lão Ông【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 2】 | Khô Mộc (5972), Lão Thái Long Chủng (5973) |
| 1277 | Ma Bệnh【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 3】 | Thuật Hư Nhược (5976), Thuật Chú Độc (5977) |
| 1278 | Tử Thần【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 4】 | Nụ Hôn Thần Chết (5970), Ma Thần Nhập Thể (5971) |
| 1280 | Nộ【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 6】 | Nộ Hỏa Công Tâm (5978) |
| 1281 | Ái【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 7】 | Nhất Tiễn Thương Tâm (5979) |
| 1282 | Khổ【Kiếp Nạn Vô Ưu - Tiểu Quái Quỷ Vương 8】 | Khổ Đa (5980) |
| 1284 | Chu Ma Vương【Kiếp Nạn Vô Ưu - Chu Ma】 | Địa Ngục Liên Kích (5981), Lưỡi Hái Tử Thần (5982) |
| 1285 | Pháp Sư Áo Đỏ【Kiếp Nạn Vô Ưu - Tiểu Quái Chu Ma 1】 | Loạn Vũ Tà Linh (5987), Trượng Tà Linh (5988), Cường Hóa Tà Linh (5989) |
| 1286 | Lôi Nộ Chiến Đế【Kiếp Nạn Vô Ưu - Tiểu Quái Chu Ma | Sấm Sét Ngập Trời (5984), Lôi Nộ Chiến Kiếm (5985), Cuồng Nộ Chiến Ý (5986) |
| 1287 | Thủ Hộ Chi Linh【Kiếp Nạn Vô Ưu - Tiểu Quái Chu Ma | Vạn Tiễn Xuyên Tâm (5990), Thuẫn Ma Pháp (5991) |
| 1288 | Thủ Hộ Chi Long【Kiếp Nạn Vô Ưu - Tiểu Quái Chu Ma | Khói Độc Dày Đặc (5992), Cự Lực Khai Sơn (5993), Thuẫn Vật Lý (5994) |
| 1289 | Thống Lĩnh Ma Điện【Kiếp Nạn Vô Ưu - Tiểu Quái Chu | Đánh Cắp Sức Mạnh (5995) |
| 1290 | Thống Lĩnh Ma Điện 【Kiếp Nạn Vô Ưu - Tiểu Quái Chu | Đánh Cắp Sức Mạnh (5995) |
| 1291 | Thống Lĩnh Ma Điện  【Kiếp Nạn Vô Ưu - Tiểu Quái Ch | Đánh Cắp Sức Mạnh (5995) |
| 1292 | Phong【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 1】 | Phong Sinh Thủy Khởi (5998) |
| 1293 | Hỏa【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 2】 | Liệt Diệm Phần Địa (6001) |
| 1294 | Thủy【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 3】 | Chập Chờn Sóng Vỗ (5999) |
| 1295 | Địa【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 4】 | Địa Hỏa Phần Thiên (6000) |
| 1296 | Quang【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 5】 | Ánh Sáng Nguyên Tố (6002), Quang Minh Chi Kiếm (6003) |
| 1297 | Ám【Kiếp Nạn Vô Ưu - Tiểu Quái Ma Hồn 6】 | Bóng Đêm Nguyên Tố (6004), Hắc Ám Chi Kiếm (6005) |
| 1300 | Hydra【Kiếp Nạn Vô Ưu - Atula】 | Xà Thần Tái Sinh (6020), Độc Dịch Chí Mạng (6021), Đại Lăng Thao Thiên (6022), Phong Bạo Diệt Vong (6023), Ngày Diệt Vong (6024) |
| 1301 | Phân Thân Hydra【Kiếp Nạn Vô Ưu - Tiểu Quái Atula 1 | Độc Dịch Chí Mạng (6021), Đại Lăng Thao Thiên (6022) |
| 1303 | Mehdi Em【Kiếp Nạn Vô Ưu - Mehdi 1】 | Ác Ma Chi Mộng (6015), Ác Ma Chi Nộ (6016), Huynh Đệ Đồng Tâm (6018) |
| 1304 | Mehdi【Kiếp Nạn Vô Ưu - Mehdi 2】 | Ác Ma Chi Mộng (6015), Ác Ma Chi Nộ (6016), Huynh Đệ Đồng Tâm (6018) |
| 1305 | Chu Ma Vương【Kiếp Nạn Vô Ưu - Phân Thân Chu Ma Vươ | Địa Ngục Liên Kích (5981), Lưỡi Hái Tử Thần (5982) |
| 1306 | Atula Vương【Kiếp Nạn Vô Ưu - Atula】 | Rừng Tu La (6026), Nghịch Chuyển Âm Dương (6027), Tu La Luân Hồi (6028), Tu La Luân Hồi (6029) |
| 1307 | Avatar【Kiếp Nạn Vô Ưu - Avatar】 | Vô Tận Thương Khung (6030), Thủ Lĩnh Thành (6031), Hiến Tế (6032) |
| 1308 | Thánh Kiếm【Kiếp Nạn Vô Ưu - Tiểu Quái Avatar 1】 | Tàng Kiếm Quyết (6033), Vạn Kiếm Quyết (6034) |
| 1309 | Thánh Ma【Kiếp Nạn Vô Ưu - Tiểu Quái Avatar 2】 | Trói Buộc Hư Không (6035), Diệu Khúc Ma Pháp (6036) |
| 1310 | Thánh Đạo Sư【Kiếp Nạn Vô Ưu - Tiểu Quái Avatar 2】 | Cự Pháo Ma Pháp (6037), Oanh Tạc Nguyên Tố (6038) |
| 1311 | Thánh Phòng Sư【Kiếp Nạn Vô Ưu - Tiểu Quái Avatar 3 | Thuẫn Kích Siêu Cấp (6039) |
| 1312 | Solomon【Kiếp Nạn Vô Ưu - Solomon】 | Thợ Săn Ma Thần (6040), Solomon Chi Nộ (6041), Ma Hồn Chi Lực (6042) |
| 1315 | Phân Thân Ma Chiến【Tiểu Quái Ma Chiến 1 Kiếp Nạn V | Ma Thần Tiếu Thiên (5963), Chiến Vũ (5964) |
| 1930 | Atula Vương【Sổ Tay Ma Thú】 | Rừng Tu La (6026), Nghịch Chuyển Âm Dương (6027), Tu La Luân Hồi (6028), Tu La Luân Hồi (6029) |
| 1932 | Solomon【Sổ Tay Ma Thú】 | Thợ Săn Ma Thần (6040), Solomon Chi Nộ (6041), Ma Hồn Chi Lực (6042) |
| 2012 | Mehdi Urboss【Sổ Tay Ma Thú】 | Tiên Tri Ngày Tận Thế (5876), Lời Nguyền Tuyệt Vong (5877), Sám Hối (5878) |
| 2013 | Fernando【Sổ Tay Ma Thú】 | Thần Ma Cuồng Vũ (5880) |
| 2182 | Triệu Hồi Gilamesh【HLVTAI3 Quái Chính 1-1】 | Triệu Hồi Sư Hấp Thu (6791), Triệu Hồi Sư Trảm Quyết (6792), Chiêu Ảo Hộ (6793) |
| 2183 | Phong Quái Triệu Hồi【HLVTAI3 Quái Phụ 2-1】 | Phong Phế (6807), Phong Nhược (6808), Phong Bạo Nhị Nguyên (6812) |
| 2184 | Ảo Quái Triệu Hồi【HLVTAI3 Quái Phụ 4-01】 | Thần Hộ Linh (6800), Ảo Ảnh Phá (6801), Ảo Ánh Kích (6802) |
| 2185 | Lâm Quái Triệu Hồi【HLVTAI3 Quái Phụ 3-1】 | Xiêm La Vạn Tượng (6809), Thụ Táng (6810), Thụ Giới Giáng (6811) |
| 2186 | Thủy Quái Triệu Hồi【HLVTAI3 Quái Phụ 01】 | Thần.Thủy Thần Giá Lâm (6803), Thủy Thần Khôi (6804), Thủy Thần Chúc Phúc (6805), Thần.Thủy Thần Quang Tốc Đoạn (6806) |
| 2187 | Thủy Quái Triệu Hồi【HLVTAI3 Quái Phụ 02】 | Thần.Thủy Thần Giá Lâm (6803), Thủy Thần Khôi (6804), Thủy Thần Chúc Phúc (6805), Thần.Thủy Thần Quang Tốc Đoạn (6806) |
| 2188 | Thủy Quái Triệu Hồi【HLVTAI3 Quái Phụ 03】 | Thần.Thủy Thần Giá Lâm (6803), Thủy Thần Khôi (6804), Thủy Thần Chúc Phúc (6805), Thần.Thủy Thần Quang Tốc Đoạn (6806) |
| 2189 | Tuyết Quái Triệu Hồi【HLVTAI3 Quái Phụ 5-02】 | Thần.Lôi Thần Nộ (6794), Bách Phương Phục (6795), Thập Phương Phục (6796) |
| 2190 | Tuyết Quái Triệu Hồi【HLVTAI3 Quái Phụ 5-03】 | Thần.Lôi Thần Nộ (6794), Bách Phương Phục (6795), Thập Phương Phục (6796) |
| 2191 | Ám Quái Triệu Hồi【HLVTAI3 Quái Phụ 6-02】 | Thần.Ám Dạ Quân Vương (6797), Ám Dạ Tư Giảo (6798), Ám Dạ Thâu Tập (6799) |
| 2192 | Kiếm Thánh【HLVT Quái Chính 】 | Nhị Thập Nhị Kiếm (6813), Giải Sát Kiếm (6814), Bùa Chú Kiếm (6816), Phong Bạo Đao Kiếm (6817), Atula Mode (6818), Cuồng Chiến Mode (6819) |
| 2193 | Ảo Kiếm【HLVT】 | Lĩnh Vực Kiếm (6820), Hỗn Loạn Kiếm (6821), Bộc Phá Kiếm (6822) |
| 2194 | Can Tướng【HLVT】 | Tam Nhật Nguyệt Vũ (6823), Sinh Tử Có Nhau♂ (6826), Can TướngMạc Tà (6829), Cuồng Chiến (6830) |
| 2195 | Mạc Tà【HLVT】 | Khuynh Thành Luyến (6824), Tỉ Dực Song Phi (6825), Sinh Tử Có Nhau♀ (6827), Can TướngMạc Tà (6829) |
| 2196 | Rada | Tà Ác Kích (6831), Địa Ngục Kiếm (6832), Thâm Uyên Nhãn (6833), Âm Độ Tuyệt Đối (6834), Nhật Thực Vĩnh Hằng (6835), Chúc Phúc Minh Phủ (6836), Thán Tư Tường (6837) |
| 2235 | Ác Linh【0】 | Khủng Hách (6857), Triệu Hồi Cái Chết (6863) |
| 2236 | Địa Linh | Tử Linh Lực (6866), Thiết Bích (6867), Cuồng Nộ (6868), Xả Thân (6869) |
| 2237 | Ác Linh【Khiêu Chiến1】 | Khủng Hách (6857), Triệu Hồi Cái Chết (6863) |
| 2238 | Ác Linh【Khiêu Chiến2】 | Khủng Hách (6858), Triệu Hồi Cái Chết (6864) |
| 2239 | Ác Linh【Khiêu Chiến3】 | Khủng Hách (6859), Triệu Hồi Cái Chết (6865) |
| 2240 | Quân Thần【HLVT】 | Bất Động Như Sơn (6871), Quân Lệnh Như Sơn (6872), Quân Lệnh Như Sơn (6873), Quân Thần Uy (6874), Quân Thần Nộ (6884) |
| 2241 | Đấu Súng Sĩ【HLVT】 | Hàm Ngư Đột Thích (6875), Thứ Dân Nộ (6876) |
| 2242 | Ma Đạo Sĩ【HLVT】 | Ma Năng Oanh Tạc (6877), Minh Tưởng (6883) |
| 2243 | Hắc Ám Yêu Nữ【HLVT】 | Ngụy Thánh Bác Ái (6878), Ngụy Thánh Từ Bi (6879) |
| 2244 | Mị Ma【HLVT】 | Ác Ma Nghi Thị (6880), Hấp Sinh (6885), Ác Ma Ấn Ký (6888) |
| 2245 | Vệ Sĩ Tinh Anh【HLVT】 | Ám Sát (6881), Bối Thủy Nhất Kích (6882), Trấn Tĩnh (6887) |
| 2288 | Tái Sinh Ma Sứ | Tái Sinh Sinh Kỳ Lực (71052) |
| 2289 | Độc Huyết Ma Sứ | Độc Huyết Mộng Thực (71053) |
| 2320 |  Vận Xui Hôm Nay | Đòn Đánh Xui Rủi (71064), Vận Rủi Bám Theo (71065) |
| 2327 |  Đơn Vị Nguy Hiểm | Cực Kỳ Nguy Hiểm (71069), Mức Nguy Hiểm Cao (71070) |
| 2328 |  Đơn Vị Kịch Độc | Kịch Độc Xé Rách (71071) |
| 2329 |  Đơn Vị Mạnh Mẽ | Quét Sạch Cường Lực (71073) |
| 2330 |  Đơn Vị Trị Liệu | Hồi Phục Tại Chỗ (71074) |

## Chưa tìm thấy kỹ năng, boss chỉ đánh thường (150 boss)

| Mã | Tên | Cấp |
|---|---|---|
| 2 | Thất Vị Kê | 1 |
| 12 | Ốc Vệ Sĩ | 30 |
| 27 | Bang Hung | 31/32/33 |
| 43 | Độc Nhãn Ốc Đảo | 15 |
| 62 | Kiến Lớn | 75 |
| 84 | Ác Long Hộ Vệ | 25 |
| 154 | Thỏ Lưu Manh | 5 |
| 182 | Thủ Vệ Mật Thất | 150 |
| 185 | Ốc Tiểu Đội Trưởng | 65 |
| 229 | Tỉ Tỉ Hoa Yêu | 40 |
| 234 | Tiểu Tốt Sói | 35/45 |
| 241 | Ginny | 40 |
| 244 | Ác Hồn | 55 |
| 249 | Sói Tể Nhân | 50 |
| 251 | Khâu Lăng Sơn Quái Lâu La | 40 |
| 257 | Sơn Tặc | 35 |
| 264 | Hồ Tặc Đội Trưởng | 55 |
| 272 | Tinh Linh Tùy Tùng | 60 |
| 300 | Cầu Gai Sần Sùi | 65 |
| 305 | Nộ Viêm Thị Vệ | 75 |
| 348 | Thất Vũ Kê | 5 |
| 349 | Thỏ Điên Răng Vổ | 10 |
| 350 | Trưởng Lão Sơn Quái | 15/20 |
| 351 | Ma Vương Bát Giác | 20 |
| 352 | Quân Sư Cẩu Đầu | 20 |
| 353 | Ốc Giáo Quan | 30 |
| 355 | Gấu Tuyết Tàn Bạo | 25 |
| 396 | Bạch Tuộc Kịch Độc | 72/73/74 |
| 397 | Ốc Canh Cửa | 71/72/73 |
| 398 | Ong Độc | 72/73/74 |
| 535 | Phong Ấn Hộ Vệ | 100 |
| 654 | Sư Tử Vương Lục Châu 【Lục Tiên Cảnh】 | 0 |
| 655 | Nấm Tiểu Yêu 【Trấn Ma Tháp】 | 40 |
| 658 | Hải Tinh Lấp Lánh 【Trấn Ma Tháp】 | 55 |
| 787 | Tiểu Tốt Tula | 135 |
| 929 | Yêu Quái Ẩn Trúc | 90 |
| 930 | Cự Ma Ảo Thạch | 95 |
| 931 | Ma Cát Chỉ Phong | 97 |
| 932 | Siêu Nhân Gấu Trúc | 100 |
| 933 | Tư Tế Ma Cốc | 105 |
| 934 | U Hồn Mê Quang | 110 |
| 935 | Bóng Đen Thủ Hộ | 115 |
| 936 | Lôi Nộ Chiến Ma | 117 |
| 937 | Đoạt Mộng Ma Linh | 120 |
| 938 | Phù Thủy Thánh Ước | 125 |
| 939 | Ma Vương Cực Địa | 130 |
| 940 | Yêu Quái Mị Hoặc | 140 |
| 1002 | Dơi Vĩnh Dạ | 117 |
| 1003 | Dạ Ma Phệ Quang | 121 |
| 1028 | Thần Chết 【BOSS Phi Hành lv95】 | 95 |
| 1031 | Tên Tan Sương Mù 【BOSS Phi Hành lv97】 | 97 |
| 1033 | Pháp Khí Apollo 【BOSS Phi Hành lv100】 | 100 |
| 1035 | Hổ Vô Đại Sư 【BOSS Phi Hành lv105】 | 105 |
| 1038 | Thanatos 【BOSS Phi Hành lv110】 | 110 |
| 1040 | Ánh Sáng Thanh Khiết 【BOSS Phi Hành lv115】 | 115 |
| 1042 | Vị Thần Sa Ngã 【BOSS Phi Hành lv117】 | 117 |
| 1043 | Thầy Pháp Mê Hồn【Phụ Quái Phi Hành lv117】 | 115 |
| 1044 | Thầy Pháp Mị Hoặc 【Phụ Quái Phi Hành lv117】 | 115/116 |
| 1045 | Thầy Mo Nghịch Pháp 【BOSS Phi Hành lv120】 | 120 |
| 1047 | Diệt Thần Chi Thủ 【BOSS Phi Hành lv125】 | 125 |
| 1049 | Ma Linh Dị Thú 【BOSS Phi Hành lv 130】 | 130 |
| 1052 | Ảo Mộng Nữ Yêu 【BOSS Phi Hành lv135】 | 135 |
| 1054 | Pharrell Omnic 【BOSS Phi Hành lv140】 | 140 |
| 1056 | Nữ Vương Phá Hoại 【BOSS Phi Hành lv127】 | 127 |
| 1124 | Thần Hắc Ám【Boss 1 Chuyển Sinh】 | 125 |
| 1125 | Đại Lễ Hắc Ám【Tiểu Quái Boss 1 Chuyển Sinh】 | 125 |
| 1126 | Ảo Ma 【Boss 2 Chuyển Sinh】 | 125 |
| 1127 | Mị Hoặc Đồng【Tiểu Quái Boss 2 Chuyển Sinh】 | 125 |
| 1129 | Thần Oss 【Boss Phụ Tuyến】 | 145 |
| 1130 | Lĩnh Chủ Cổ Diệm 【Boss Phụ Tuyến】 | 150 |
| 1131 | Tượng Ác Ma 【Boss Chính Tuyến】 | 150 |
| 1132 | Thành Chủ【Boss Chính Tuyến】 | 150 |
| 1133 | Phản Quân Cổ Thành 【Boss Tiểu Binh Chính Tuyến】 | 150 |
| 1134 | Ma Khống Tâm【Boss Tiểu Quái Phụ Tuyến】 | 145 |
| 1135 | Phản Tượng Ác Ma 【Boss Chính Tuyến】 | 150 |
| 1136 | Tiểu Tướng Lĩnh Chủ 【Tiểu Quái Boss Phụ Tuyến】 | 145 |
| 1143 | Cự Ma Thạch Tượng【BOSS Phi Hành lv145】 | 145 |
| 1145 | Vong Linh Ma Thuẫn【BOSS Phi Hành lv150】 | 150 |
| 1146 | Tiểu Vong Linh【Phụ Quái Phi Hành lv145】 | 145 |
| 1147 | Kỵ Sĩ Cơ Giáp【BOSS lv150】 | 145 |
| 1149 | Tiểu Binh Cổ Thành【BOSS lv150】 | 150 |
| 1150 | Tiểu Binh Cổ Thành【Phụ Quái lv150】 | 145 |
| 1893 | Thất Sắc Kê【Sổ Tay Ma Thú】 | 5 |
| 1894 | Thỏ Điên Răng Vổ【Sổ Tay Ma Thú】 | 10 |
| 1895 | Trưởng Lão Sơn Quái【Sổ Tay Ma Thú】 | 15 |
| 1896 | Ma Vương Bát Giác【Sổ Tay Ma Thú】 | 20 |
| 1897 | Quân Sư Cẩu Đầu【Sổ Tay Ma Thú】 | 20 |
| 1898 | Ốc Giáo Quan【Sổ Tay Ma Thú】 | 30 |
| 1900 | Gấu Tuyết Tàn Bạo【Sổ Tay Ma Thú】 | 25 |
| 1934 | Yêu Quái Ẩn Trúc【Sổ Tay Ma Thú】 | 90 |
| 1935 | Cự Ma Ảo Thạch【Sổ Tay Ma Thú】 | 95 |
| 1936 | Ma Cát Chỉ Phong【Sổ Tay Ma Thú】 | 97 |
| 1937 | Siêu Nhân Gấu Trúc【Sổ Tay Ma Thú】 | 100 |
| 1938 | Tư Tế Ma Cốc【Sổ Tay Ma Thú】 | 105 |
| 1939 | U Hồn Mê Quang【Sổ Tay Ma Thú】 | 110 |
| 1940 | Bóng Đen Thủ Hộ【Sổ Tay Ma Thú】 | 115 |
| 1941 | Lôi Nộ Chiến Ma【Sổ Tay Ma Thú】 | 117 |
| 1942 | Đoạt Mộng Ma Linh【Sổ Tay Ma Thú】 | 120 |
| 1943 | Phù Thủy Thánh Ước【Sổ Tay Ma Thú】 | 125 |
| 1944 | Ma Vương Cực Địa【Sổ Tay Ma Thú】 | 130 |
| 1945 | Yêu Quái Mị Hoặc【Sổ Tay Ma Thú】 | 140 |
| 1959 | Phệ Quang Dạ Ma【Sổ Tay Ma Thú】 | 121 |
| 1975 | Thần Chết 【Sổ Tay Ma Thú】 | 95 |
| 1978 | Tên Tan Sương Mù【Sổ Tay Ma Thú】 | 97 |
| 1980 | Pháp Khí Apollo【Sổ Tay Ma Thú】 | 100 |
| 1982 | Hổ Vô Đại Sư 【Sổ Tay Ma Thú】 | 105 |
| 1985 | Thanatos【Sổ Tay Ma Thú】 | 110 |
| 1987 | Ánh Sáng Thanh Khiết【Sổ Tay Ma Thú】 | 115 |
| 1989 | Vị Thần Sa Ngã 【Sổ Tay Ma Thú】 | 117 |
| 1992 | Thầy Mo Nghịch Pháp【Sổ Tay Ma Thú】 | 120 |
| 1994 | Diệt Thần Chi Thủ【Sổ Tay Ma Thú】 | 125 |
| 1996 | Ma Linh Dị Thú 【Sổ Tay Ma Thú】 | 130 |
| 1999 | Ảo Mộng Nữ Yêu 【Sổ Tay Ma Thú】 | 135 |
| 2001 | Pharrell Omnic【Sổ Tay Ma Thú】 | 140 |
| 2003 | Nữ Vương Phá Hoại【Sổ Tay Ma Thú】 | 127 |
| 2004 | Cự Ma Thạch Tượng【Sổ Tay Ma Thú】 | 145 |
| 2006 | Vong Linh Ma Thuẫn【Sổ Tay Ma Thú】 | 150 |
| 2007 | Tiểu Vong Linh【Sổ Tay Ma Thú】 | 150 |
| 2008 | Kỵ Sĩ Cơ Giáp【Sổ Tay Ma Thú】 | 145 |
| 2010 | Tiểu Binh Cổ Thành【Sổ Tay Ma Thú】 | 150 |
| 2172 | Tùy Tùng Huyết Tộc【Sổ Tay Ma Thú】 | 160 |
| 2173 | Nấm Nhỏ Thánh Linh【Quái Phụ Lv155 】 | 150/155 |
| 2174 | Nấm Vương Thánh Linh【BOSS Lv155】 | 150/155 |
| 2175 | Tiểu Long Gian Ác【Quái Phụ Trên Không Lv155】 | 150/155 |
| 2176 | Rồng Xanh Gian Ác【Quái Chính Lv155 】 | 150/155 |
| 2177 | Tiểu Đệ Chuột Tinh Linh【Quái Phụ Lv160】 | 155/160 |
| 2178 | Chuột Tinh Linh【BOSS Lv160】 | 155/160 |
| 2179 | Tiểu Đệ Huyết Tộc【Quái Phụ Trên Không Lv160】 | 155/160 |
| 2180 | Huyết Tộc Vương【BOSS Trên Không Lv160】 | 155/160 |
| 2285 | Buli | 170 |
| 2286 | Bula | 170 |
| 2294 | Vua Bất Tử [Kho Báu Bí Ẩn] | -1 |
| 2296 | Chúa Tể Kịch Độc [Kho Báu Bí Ẩn] | -1 |
| 2300 | Thiết Giáp Vệ [Kho Báu Bí Ẩn] | -1 |
| 2302 | Kẻ Dẫn Dắt Vong Hồn [Kho Báu Bí Ẩn] | -1 |
| 2304 | Pharaon Kabu III [Kho Báu Bí Ẩn] | -1 |
| 2305 | Đại Tư Tế Táng Lễ [Kho Báu Bí Ẩn] | -1 |
| 2306 | Xác Ướp Kích Động [Kho Báu Bí Ẩn] | -1 |
| 2314 | Người Dẫn Chương Trình [Huấn Luyện Cân Bằng] | -1 |
| 2315 | Trợ Lý Dẫn Chương Trình | -1 |
| 2316 | Phụ Tá Dẫn Chương Trình | -1 |
| 2317 | Ảo Ảnh Người Dẫn Chương Trình [Huấn Luyện Cân Bằng] | -1 |
| 2318 | Trợ Lý Ảo Ảnh | -1 |
| 2319 |  Phụ Tá Ảo Ảnh | -1 |
| 2321 |  Diễn Viên [Đặc Biệt] | -1 |
| 2322 |  Diễn Viên [Ngây Thơ] | -1 |
| 2323 |  Nhân Viên Tràn Đầy Năng Lượng | -1 |
| 2324 |  Nhân Viên Toàn Tâm Toàn Ý | -1 |
| 2325 |  Cơn Thịnh Nộ Của Nhà Ra Đề | -1 |
| 2326 |  Hình Phạt Của Nhà Ra Đề | -1 |

## Có danh sách trong dữ liệu gốc (335 boss)

| Mã | Tên | Cấp | Kỹ năng |
|---|---|---|---|
| 6 | Đảo Điếu Nam | 90 | Thiểm Diệu Xung Kích (3465), Thê Nha (3466), Tinh Hồng Giả Diện (3467), Trạm Lam Giả Diện (3468), Tàn Nhẫn Ảo Ảnh (3469) |
| 11 | Đạo Tặc | 36 | Tấn Tộc Tàn Sát (3378) |
| 53 | Mặt Quỷ | 66 | Quỷ Diện Trật Tự (3438), Tà Thần Trảm (3439) |
| 55 | Xà Yêu Lãnh Chúa | 70 | Khủng Bố Độc Vân (3440), Lục Nguyệt Phi Tuyết (3442) |
| 58 | Xà Yêu Lâu La | 68 | Mãng Xà Đinh Thích (3443) |
| 59 | Phong Điệp Cuồng Vũ | 82 | Phẫn Nộ Điệp Vũ (3450) |
| 60 | Người Đưa Tin | 78 | Truy Hồn Châm (3446), Triền Nhiễu Mê Vụ (3448), Ảo Vụ Tuyệt Cảnh (3449) |
| 61 | Khổng Lồ Kaos | 76 | Thiên Thần Hộ Thể (3444), Đại Địa Lôi Đình (3445) |
| 63 | Hồ Điệp Tinh | 74/75/76 | Cuồng Vũ Châm Thích (3451), Mê Loạn Hoa Phấn (3452) |
| 64 | Hồn Ma | 80 | Phệ Hồn (3458), Tâm Trí Lĩnh Vực (3460), Nhiếp Hồn (3459) |
| 66 | Trúc Tinh | 75/76/77 | Trúc Lâm Sơ Ảnh (3461) |
| 67 | Nữ Vương Cuồng Loạn | 85 | Phong Cuồng Đầu Trịch (3453), Linh Vũ Châm (3454), Gaia Chi Nộ (3455) |
| 68 | Băng Cung Hộ Vệ | 80 | Dã Man Xung Kích (3456) |
| 69 | Thị Nữ Nữ Vương | 80 | Băng Tinh Phi Vũ (3457) |
| 80 | Cương Thi Vương | 60 | Phục Thù Lợi Nhẫn Cao Cấp (2892), Hắc Huyết Xâm Nhiễm Cao Cấp (2880), Ma Nhẫn Trảm Kích Cao Cấp (2898), Khúc Ca Diệt Vong Cao Cấp (2904), Vô Biên Thê Dạ Cao Cấp (2910), Hắc Dạ Ma Ảnh Cao Cấp (2886) |
| 86 | Bạch Linh Thần Tử | 80 | Bạch Linh Trảm (3584), Thiên Nguyệt Diệu (3585), Vĩnh Hằng Thuẫn (3587), Vân Vụ Triền Nhiễu (3586) |
| 90 | Tiên Phong Long Tộc | 89 | Thiên Thủy Ngưng Băng (3600), Băng Thạch Cuồng Vũ (3601), Long Tường Băng Vân Phá (3602), Tuyệt Đối Linh Độ (3603), Tấn Long Chấn Sí (3604) |
| 92 | Khảo Quan Liêu Vân | 40 | Lạc Kích (2006), Thôi Miên Khúc (2036), Tứ Diện Sở Ca (2026), Điệp Khúc Miên Hoa (2049), Tiết Tấu Chưởng Khống (2061), Thích Đạp Chi Âm (2082), Khinh Nhu Chi Âm (2016), Mê Mị Chi Âm (2071), Trọng Kim Chi Hồn (2104), Âm Hưởng Cuồng Triều (2093) |
| 93 | Băng Cung Phản Nghịch | 87 | Tập Phong Nhất Đao Trảm (3605), Thiên Thường Sinh Mệnh (3492), Bôn Tuyết Kiếm (3606) |
| 94 | Khảo Quan Thiên Khung | 40 | Vân Phong Biến Chuyển (1876), Băng Trùy (1823), Đại Địa Chi Nộ (1813), Nộ Hỏa Xung Thiên (1886), Hải Vương Hống (1866), Tinh Hà Chấn Động (1855), Phi Vũ (1793), Viêm Bạo (1844), Vẫn Thạch (1833), Cuồng Phong Đạn (1803) |
| 95 | Mãnh Thú Trúc Lâm | 87 | Thị Huyết Tê Giảo (3609), Liệt Quân Chấn (3608), Mãnh Hổ Bác (3607), Minh Nguyệt (3610) |
| 96 | Khảo Quan Linh Vũ | 40 | Quang Minh Hộ Thân (1927), Cuồng Bạo Chi Hồn (1971), Thần Chi Mệnh (1907), Thần Thánh Phẫn Nộ (1917), Thần Ân Khôi Phục (1994) |
| 97 | Tiểu Dã Thú | 85 | Thú Hào (3612), Dã Thú Xung Kích (3611) |
| 98 | Hiền Triết Trúc Lâm | 86 | Du Chuẩn Lam (3615), Thế Giới Thụ Nhuận (3614), Mãn Nguyệt Tinh Huy (3613), Thệ Vô Thần (3617), Như Mộc Xuân Phong (3616) |
| 99 | Khảo Quan Bàn Địa | 40 | Phòng Ngự (1782), Thuẫn Kích (1771), ★Khai Sơn Chi Lực★ (3702), ★Phá Toái★ (3703), ★Hậu Phát Chế Nhân★ (3704), ★Xung Kích★ (3705), ★Thuẫn Kích★ (3706) |
| 100 | Phân Thân Hiền Triết | 86 | Xuân Phong Hóa Vũ (3618), Tà Phong Tế Vũ (3619), Trầm Nguyệt Lệ Vũ (3620) |
| 101 | Khổng Lồ Đá | 92 | Kim Thuộc Trảm (3621), Ma Thần Trảm (3622), Hám Sơn Chấn Địa (3623), Ngăn Khí Giới (3624) |
| 102 | Dung Nham Cầu | 87 | Năng Nguyên Cung Cấp (3626), Đơn Thể Chàng Kích (3625) |
| 104 | Viễn Cổ Thủ Hộ Thú | 90 | Âm Tốc Thiết Cát (3628), Ma Thần Triệu Hồi (3631), Viễn Cổ Càn Khôn Trảm (3630), Viễn Cổ Phá Sơn Kích (3629) |
| 105 | Thú Hộ Vệ | 85 | Kích Thạch Cuồng Lưu (3632), Lạc Vũ Cuồng Lôi (3633), Thạch Trung Kiếm (3634), Hộ Vệ Bích Nhận (3635) |
| 126 | Chiêu Tài Mao | 50 | Chiêu Tài Tiến Bảo (3712), Kiến Ngã Sinh Tài (3713), Thiên Giáng Tài Mao (3714), Tài Thần Hộ Thể (3715) |
| 127 | Bách Thảo Tinh | 95 | Phong Thần Bạo Nộ (2613), Hắc Sắc Thiểm Điện (3721), Hủy Diệt Liệt Viêm (3720) |
| 130 | Phủ Ma | 95 | Liệt Trảm (3722), Hủy Thiên Diệt Địa (3723), Phẫn Nộ Điệp Vũ (3450) |
| 131 | Ma Chiến | 110 | Ma Thần Khiếu Thiên (3725), Tinh Thần Thôn Phệ (3726), Khởi Tử Hồi Sinh (3494) |
| 141 | Chiến Thần | 60 | Kim Thuộc Trảm (3621), Phẫn Nộ Điệp Vũ (3450), Tích Lực Trung Cấp (3531), Chiến Thần Lâm Thế (3743) |
| 142 | Tử Thần | 60 | Liên Hoàn Lạc Kích (3742) |
| 143 | Ma Thần | 60 | Lạc Kích (2010), Phi Vũ (1798), Quang Trừng Giới (1902), Độc Thích Quần Thể (3561) |
| 144 | Tà Thần | 60 | Phi Vũ (1798), Thiên Thường Sinh Mệnh (3492) |
| 145 | Thủ Vệ | 66 | Khởi Tử Hồi Sinh (3494), Hoành Tảo Thiên Quân (2244), Trọng Kim Chi Hồn (2100), ★Tiết Tấu Chưởng Khống★ (3760) |
| 152 | Gấu Trúc Vương | 55 | Cuồng Phong Thuật (2608), Thôi Miên Khúc (2040), Khúc Ca Diệt Vong Cao Cấp (2904), Hắc Dạ Ma Ảnh Cao Cấp (2886), Vô Biên Thê Dạ Cao Cấp (2910), Thích Đạp Chi Âm (2087), Điệp Khúc Miên Hoa (2054), Khinh Nhu Chi Âm (2021) |
| 153 | Thủ Hoang Nhân Hộ Vệ | 60 | Lạc Kích (2006), Tứ Diện Sở Ca (2026), Điệp Khúc Miên Hoa (2049), Tiết Tấu Chưởng Khống (2061), Thích Đạp Chi Âm (2082), Âm Hưởng Cuồng Triều (2093), Thôi Miên Khúc (2040), Mê Mị Chi Âm (2075) |
| 155 | Nấm Vương | 10 | Diệp Vũ Chi Thuật (2694), Phòng Ngự Hình Thái (2718), Cự Mộc Áp Thân (2792) |
| 156 | Nấm Thủ Vệ | 5 | Thụ Cân Triền Nhiễu (2794) |
| 157 | Kê Vương | 5 | Đột Thích Xung Phong (2736), ★Xung Kích★ (3695) |
| 158 | Grama | 15 | ★Khai Sơn Chi Lực★ (3692), ★Phá Toái★ (3693), ★Thuẫn Kích★ (3696) |
| 159 | Thủ Lĩnh Độc Nhãn | 20 | Kim Qua Đại Chùy (2799), Hoành Tảo (2765) |
| 160 | Alumo | 20 | Linh Điểm Liệt Kích (2381), Lai Hồi Công Kích (2715), Phòng Ngự Hình Thái (2718) |
| 161 | Bạch Tuộc Lâu La | 15 | Lai Hồi Công Kích (2714) |
| 162 | Độc Nhãn Xanh Đội Trưởng | 20/25 | Tiêm Giác Đột Tiến (2665) |
| 164 | Độc Nhãn Xanh Tiểu Binh | 20 | Châm Nhĩ Gào Khóc (2661) |
| 165 | Độc Nhãn Xanh Thủ Lĩnh | 25 | Bát Diệp Trảm (2753), Đột Thích Xung Phong (2736), Kim Qua Đại Chùy (2799), Hắc Huyết Xâm Nhiễm (2809) |
| 166 | Thủ Lĩnh Khổng Lồ | 20 | Phòng Ngự Hình Thái (2718), Ma Nhẫn Trảm Kích (2673), Thần Thánh Phẫn Nộ (1913) |
| 167 | Sa Tặc Lâu La | 15 | Kim Qua Đại Chùy (2798) |
| 168 | Cự Nhân Hộ Vệ | 15 | Hoành Tảo (2755) |
| 169 | Sa Tặc Thủ Lĩnh | 20 | Đột Thích Xung Phong (2666), Bát Diệp Trảm (2668), Nghịch Lân Phong Nhẫn (2816) |
| 170 | Hổ Bì Dương Lâu La | 20 | Cường Lực Quang Xạ (2703) |
| 171 | Hổ Bì Dương Thích Hát | 25 | Âm Hưởng Cuồng Triều (2089), Lạc Kích (2002), Khinh Nhu Chi Âm (2012), Điệp Khúc Miên Hoa (2043) |
| 172 | Độc Nhãn Đào Quặng Thủ Lĩnh | 25 | ★Hậu Phát Chế Nhân★ (3694), ★Xung Kích★ (3695), ★Thuẫn Kích★ (3696) |
| 174 | Chủ Nhân Mật Thất | 31 | Thiên Thủy Ngưng Băng (3600), Liệt Quân Chấn (3608), Trạm Lam Giả Diện (3468) |
| 175 | Hắc Thủ | 30 | Thần Ân Khôi Phục (1990), Cuồng Bạo Chi Hồn (1967), Tứ Diện Sở Ca (2652), Thích Đạp Chi Âm (2078), Tinh Hà Chấn Động (1851) |
| 176 | Ốc Vương Ngàn Năm | 30 | Băng Trùy (1819), Hải Vương Hống (1862), Thần Ân Khôi Phục (1990), Tiết Tấu Chưởng Khống (2057) |
| 177 | Tướng Lĩnh Ốc Vương | 25 | Thiết Luân Đầu Trịch (2716) |
| 178 | Tiểu Binh Ốc Vương | 25 | Siêu Tốc Trảm (2660) |
| 180 | Yêu Vương Viễn Cổ | 60 | Tinh Hà Chấn Động (1861), Hải Vương Hống (1871), Vân Phong Biến Chuyển (1881), Nộ Hỏa Xung Thiên (1891), Đại Địa Chi Nộ (1818), Trọng Kim Chi Hồn (2100) |
| 202 | Thỏ Đại Ca | 10 | Hấp Huyết (2395) |
| 204 | Tư Tế Bồi Táng 【Kho Báu Đại Mạc】 | 150 | Đồng Quy Vu Tận (3783) |
| 211 | Jia Thật Thà | 30 | Thích Đạp Chi Âm (2078), Khinh Nhu Chi Âm (2012), Âm Hưởng Cuồng Triều (2089), Hỏa Diệm Xung Kích (2707), Kích Trạng Loạn Tâm (2845) |
| 214 | Bang Chủ Răng Cửa | 10 | Hoành Tảo (2765) |
| 216 | Khảo Quan Huyền Lâm | 40 | Phấn Lực Đầu Cầu (2118), Thối Độc Chi Đinh (2148), Phá Giáp Kích (2199) |
| 218 | Tiểu Sơn Tặc | 40 | Linh Điểm Liệt Kích (2381), Hoành Tảo Trung Cấp (3021) |
| 219 | Thi Hành Quan Rota | 40 | Tấc Lực Trung Cấp (2991) |
| 220 | Cận Vệ Của Rink | 45 | Quang Minh Hộ Thân (1932), Phòng Ngự (1782) |
| 221 | Rink Kẻ Phục Thù | 45 | Toái Băng Phong Bạo Cao Cấp (3020), Tán Hoa Vũ Cao Cấp (3008), Hàn Băng Chi Hồn Cao Cấp (3014), Hoành Tảo Cao Cấp (3026), Bát Diệp Trảm Cao Cấp (3002) |
| 222 | Sa Trần Mục Sư | 40 | Vẫn Thạch (1833), Cuồng Phong Thuật (2610), Sa Vực Tuyệt Cảnh (3117) |
| 223 | Nữ Vương Hoa Yêu | 45 | Phong Thần Bạo Nộ (2611), Cuồng Phong Thuật (2608), Vô Biên Thê Dạ Cao Cấp (2910), Hắc Dạ Ma Ảnh Cao Cấp (2886), Ma Nhẫn Trảm Kích Cao Cấp (2898), Hắc Huyết Xâm Nhiễm Cao Cấp (2880), Khúc Ca Diệt Vong Cao Cấp (2904), Phục Thù Lợi Nhẫn Cao Cấp (2892), Mê Tâm Vụ (2388) |
| 224 | Phân Thân Hoa Yêu | 40 | Thần Chi Mệnh (1903), Khúc Ca Diệt Vong Trung Cấp (2901) |
| 225 | Phong Hộ Pháp | 40 | Cuồng Phong Đạn (1799) |
| 226 | Hỏa Hộ Pháp | 40 | Viêm Bạo (1840) |
| 227 | Địa Hộ Pháp | 40 | Vẫn Thạch (1830) |
| 228 | Thủy Hộ Pháp | 40 | Băng Trùy (1819) |
| 230 | Hung Sát | 50 | Vô Biên Thê Dạ Trung Cấp (2909), Khúc Ca Diệt Vong Trung Cấp (2903), Hắc Dạ Ma Ảnh Trung Cấp (2885) |
| 231 | Muội Muội Hoa Yêu | 40 | Thiên Lôi Cuồng Nộ (2774), Mê Tâm Vụ (2386), Quang Minh Hộ Thân (1926) |
| 232 | Bảo Bảo Hoa Yêu | 40/45 | Cuồng Phong Thuật (2609), Phong Thần Bạo Nộ (2612), Hắc Huyết Xâm Nhiễm Cao Cấp (2881), Ma Nhẫn Trảm Kích Cao Cấp (2899), Khúc Ca Diệt Vong Cao Cấp (2905), Hắc Dạ Ma Ảnh Cao Cấp (2887), Vô Biên Thê Dạ Cao Cấp (2911) |
| 233 | Dũng Sĩ Sói | 50 | Thích Nhĩ Hô Khiếu Cao Cấp (3030), Đột Thích Xung Phong Cao Cấp (3036), Hoành Tảo Tiễn Vĩ Cao Cấp (3042), Tiết Tấu Chưởng Khống (2066) |
| 235 | Người Canh Mộ Orca | 50 | Phục Thù Lợi Nhận (2662), Hắc Huyết Xâm Nhiễm (2809) |
| 236 | Tiêu Khắc | 45 | Hoành Tảo Thiên Quân (2239), Bài Sơn Đảo Hải (2219) |
| 238 | Y Lộ | 50 | Phục Thù Lợi Nhẫn Cao Cấp (2894), Hắc Huyết Xâm Nhiễm Cao Cấp (2882), Ma Nhẫn Trảm Kích Cao Cấp (2900), Khúc Ca Diệt Vong Cao Cấp (2906), Hắc Dạ Ma Ảnh Cao Cấp (2888), Vô Biên Thê Dạ Cao Cấp (2912) |
| 240 | Lâu La Phù Thủy | 50 | Hắc Dạ Ma Ảnh Trung Cấp (2883), Khúc Ca Diệt Vong Trung Cấp (2901), Vô Biên Thê Dạ Trung Cấp (2907), Thần Chi Mệnh (1903) |
| 242 | Thảo Nguyên Gấu Vương | 53 | Tạ Chi Nộ Hống (3330), Phản Xạ Bích Lũy (3331), Mao Bì Kiên Nhận (3332) |
| 245 | Oán Linh | 55 | Hắc Dạ Ma Ảnh Cao Cấp (2886) |
| 247 | Sói Mẹ Hung Ác | 55 | Tấc Lực Cao Cấp (2994), Bát Diệp Trảm Cao Cấp (3000), Hoành Tảo Cao Cấp (3024), Thôi Miên Khúc (2040) |
| 248 | Phân Thân Hung Sát | 43/44/46 | Vô Biên Thê Dạ Trung Cấp (2909), Khúc Ca Diệt Vong Trung Cấp (2903), Hắc Dạ Ma Ảnh Trung Cấp (2885) |
| 250 | Khâu Lăng Sơn Quái Khổng Lồ | 45 | Tấc Lực Cao Cấp (2994), Bát Diệp Trảm Cao Cấp (3000), Hoành Tảo Cao Cấp (3024) |
| 252 | Lang Nhân Béo | 58 | Thích Nhĩ Hô Khiếu Cao Cấp (3031), Đột Thích Xung Phong Cao Cấp (3037) |
| 253 | Quỷ Điệp Phu Nhân | 65 | Hắc Dạ Ma Ảnh Cao Cấp (2887), Vô Biên Thê Dạ Cao Cấp (2911), Mê Mị Chi Âm (2076) |
| 254 | Thần Chết | 65 | Kịch Độc Thu Cát (3333), Linh Hồn Bì Bại (3334), Vong Linh Xung Kích (3335) |
| 255 | Kỵ Sĩ Ếch | 60/61/66 | Vinh Diệu Hiệu Giác (3336), Đột Kích Vô Tình (3337), Thần Thánh Xung Phong (3338) |
| 256 | Misalu | 65 | Phấn Lực Suất Đầu (3339), Chấn Địa Thuật (3340) |
| 258 | Gấu Bảo Thạch | 60 | Tất Sát Phá Không (3119), Hùng Hùng Chi Nộ (3120), Kim Cương Chú (3121) |
| 259 | Tù Trưởng Tộc Sói | 55 | Thú Tâm Giác Tỉnh (3122), Kim Nhận Trảo (3123), Ý Chí Lang (3124) |
| 260 | Tư Tế Tộc Sói | 50 | Thần Ân Khôi Phục (1990), Cực Quang Xạ Tuyến Cao Cấp (3060) |
| 261 | Thiên Niên Thụ | 60 | Nút Xoay Ngàn Năm (3129), Cường Lan Diệp Vũ (3130) |
| 262 | Hắc Lĩnh Cân | 60 | Hắc Huyết Động (3125), Thôi Miên Đao (3127), Tất Sát Chi Kích (3128) |
| 263 | Hồ Tặc Cuồng Bạo | 55 | ★Khai Sơn Chi Lực★ (3692) |
| 265 | Tinh Linh Vương | 65 | Quang Lưu Vũ (3131), Linh Đế Nhẫn (3132), Tình Yêu Nữ Thần (3133) |
| 271 | Tinh Linh Hộ Vệ | 60 | Phòng Ngự (1778) |
| 298 | Ốc Đại Đội Trưởng | 70 | Thủy Thương (3150), Thủy Mạc (3151), Nhân Diệt (3152) |
| 299 | Ngũ Giác Thạch | 70 | Phún Vụ Thạch Hóa (3153), Gai Bì Đinh Thích (3154) |
| 301 | Anh Linh | 75 | Dũng Chi Tâm (3134), Vô Úy Chi Nhẫn (3135), Bất Khuất Chi Chí (3136) |
| 302 | Ong Mật Nữ Vương | 75 | Phiến Sí Tụ Phong (3156), Cuồng Bạo Chi Hồn (1973), Băng Trùy (1828) |
| 303 | Nộ Viêm Lam Đế | 80 | Lam Nộ Chi Kích (3157), Thịnh Nộ (3158) |
| 304 | Cận Vệ Nữ Vương | 70 | Phong Trâm Xuyên Tích (3161) |
| 306 | Băng Đồng Yêu | 80 | Băng Đông Thổ Cấp (3159), Thủy Tinh Phi Linh (3160) |
| 314 | Tà Hắc Lĩnh | 80 | Dung Nham Phá Giáp Cao Cấp (3092), Hỏa Diệm Xung Kích Cao Cấp (3086) |
| 315 | Tà Tâm Hắc Lĩnh | 85 | Tinh Hà Chấn Động (1858), Băng Trùy (1827), Cuồng Phong Đạn (1807), Phún Vụ Thạch Hóa (3153) |
| 321 | Pharaoh Cabu III 【Kho Báu Đại Mạc】 | 60 | Phán Quyết Anubis (3113), Khons Phò Trợ (3114), Apis Giúp Sức (3115) |
| 322 | Đại Tư Tế Bồi Táng 【Kho Báu Đại Mạc】 | 60 | Thôi Miên Khúc (2040), Tử Nguyệt Ma Diễm (3660) |
| 323 | Độc Xà Lãnh Chúa 【Kho Báu Đại Mạc】 | 60 | Thích Nhĩ Hô Khiếu Cao Cấp (3032), Đột Thích Xung Phong Cao Cấp (3038), Hoành Tảo Tiễn Vĩ Cao Cấp (3044), Độc Thích Quần Thể (3561) |
| 324 | Bất Hủ Vương 【Kho Báu Đại Mạc】 | 60 | Bài Sơn Đảo Hải (2221), Hoành Tảo Thiên Quân (2241), Huyết Mê Cuồng Sát (2262) |
| 325 | Đồng Bì Thiết Vệ 【Kho Báu Đại Mạc】 | 60 | Khai Sơn Chi Lực (1084), Xung Kích (1754), Thuẫn Kích (1775) |
| 326 | Xác Ướp Hồi Sinh 【Kho Báu Đại Mạc】 | 60 | Phá Giáp Kích (2201), Phấn Lực Đầu Cầu (2120) |
| 327 | Hướng Dẫn Vong Hồn 【Kho Báu Đại Mạc】 | 60 | Thôi Miên Khúc (2040), Trọng Kim Chi Hồn (2109), Mê Mị Chi Âm (2075), Lạc Kích (2008), Âm Hưởng Cuồng Triều (2095) |
| 330 | Khảo Quan Lưu Hỏa | 40 | Bài Sơn Đảo Hải (2219), Hoành Tảo Thiên Quân (2239), Ám Hồn (2249), Huyết Mê Cuồng Sát (2260), Ngưng Khí Quyết (2271), Ma Tính (2293), Thiên Ma Giải Thể (2303), Táng Thần (3143) |
| 346 | Linh Hồn Người Thợ | 50 | Diệp Vũ Chi Thuật Cao Cấp (2948), Thụ Đằng Trừu Đả Cao Cấp (2930), Kim Qua Đại Chùy Cao Cấp (2924), Kí Sinh Chủng Tử Cao Cấp (2942), Thuẫn Kích (1771), ★Hậu Phát Chế Nhân★ (3704), ★Xung Kích★ (3705), ★Thuẫn Kích★ (3706) |
| 354 | Cổ Thụ Lão Yêu | 30 | Cự Mộc Áp Thân Cao Cấp (2952) |
| 356 | Chiến Thần Sói | 35 | Lạc Kích (2007), Hoành Tảo Thiên Quân (2240) |
| 357 | Gấu Đen | 45 | Thích Nhĩ Hô Khiếu Cao Cấp (3030) |
| 358 | Miêu Vương | 35 | Thôi Miên Khúc (2037) |
| 359 | Nấm Yêu Huyết Hồng | 40 | Vô Hình Độc Bích (3240) |
| 360 | Dạ Xoa Vương | 45 | Trọng Kim Chi Hồn (2105) |
| 361 | Hấp Huyết Hoa Yêu | 40 | Huyết Mê Cuồng Sát (2261) |
| 403 | Thủ Lĩnh Hồ Tặc | 45 | Lai Hồi Công Kích (2715) |
| 404 | Bọt Thủy Tinh | 55 | Băng Đông Thổ Cấp (3159), Phún Vụ Thạch Hóa (3153) |
| 405 | Cự Nhân Ma | 60 | Gai Bì Đinh Thích (3154), Phản Xạ Bích Lũy (3331) |
| 406 | Hải Tinh Phệ Hồn | 65 | Kịch Độc Thu Cát (3333), Linh Hồn Bì Bại (3334) |
| 407 | Ác Ma Thượng Cổ | 70 | Nhân Diệt (3152), Lam Nộ Chi Kích (3157) |
| 408 | Ong Cửu Li Kịch Độc | 75/80 | Phong Trâm Xuyên Tích (3161), Phiến Sí Tụ Phong (3156) |
| 409 | Cuồng Bạo Thần Tử | 75/80 | Dũng Chi Tâm (3134), Hắc Tà Đao (3126) |
| 410 | Ác Hổ Ma Giới | 80 | Thú Tâm Giác Tỉnh (3122), Vong Linh Xung Kích (3335), Thủy Tinh Phi Linh (3160) |
| 411 | Băng Cung Chiến Thần | 80/85 | Băng Đông Thổ Cấp (3159), Kim Nhận Trảo (3123) |
| 412 | Thiên Diện Ma Vương | 80 | Ma Âm Nhiếp Tâm (3402), Thần Ân Thiên Mộc (3403), Chướng Lịch Cụ Phong (3404) |
| 465 | Trưởng Lão Thiên Khung | 80 | Tinh Hà Chấn Động (1855), Phi Vũ (1793), Áo Nghĩa - Linh Năng Minh Mẫn (3408) |
| 466 | Trưởng Lão Linh Vũ | 80 | Thần Ân Khôi Phục (1994), Áo Nghĩa - Thiên Bích Chúc Phúc (3407) |
| 467 | Trưởng Lão Bàn Địa | 80 | Thuẫn Kích (1771), Phòng Ngự (1782), ★Thuẫn Kích★ (3706) |
| 468 | Trưởng Lão Huyền Lâm | 80 | Phá Giáp Kích (2199), Thối Độc Chi Đinh (2148), Phấn Lực Đầu Cầu (2118), Áo Nghĩa - Tấn Tiệp Thủ Hộ (3409) |
| 469 | Trưởng Lão Liêu Vân | 80 | Thôi Miên Khúc (2036), Trọng Kim Chi Hồn (2104), Mê Mị Chi Âm (2071), Lạc Kích (2006), Áo Nghĩa - Tà Năng Kết Giới (3406) |
| 470 | Trưởng Lão Lưu Hỏa | 80 | Bài Sơn Đảo Hải (2219), Hoành Tảo Thiên Quân (2239), Ám Hồn (2249), Táng Thần (3143), Áo Nghĩa - Nộ Lôi Chiến (3410) |
| 471 | Khảo Quan Thiên Khung Đặc Cấp | 90 | Tinh Hà Chấn Động (1855), Phi Vũ (1793), Vân Phong Biến Chuyển (1876), Áo Nghĩa - Linh Năng Minh Mẫn (3408) |
| 472 | Khảo Quan Linh Vũ Đặc Cấp | 90 | Thần Ân Khôi Phục (1994), Thần Thánh Phẫn Nộ (1917), Áo Nghĩa - Thiên Bích Chúc Phúc (3407) |
| 473 | Khảo Quan Huyền Lâm Đặc Cấp | 90 | Thối Độc Chi Đinh (2148), Phá Giáp Kích (2199), Phấn Lực Đầu Cầu (2118) |
| 474 | Khảo Quan Liêu Vân Đặc Cấp | 90 | Thôi Miên Khúc (2036), Trọng Kim Chi Hồn (2104), Mê Mị Chi Âm (2071), Lạc Kích (2006), Âm Hưởng Cuồng Triều (2093), Áo Nghĩa - Tà Năng Kết Giới (3406) |
| 475 | Khảo Quan Lưu Hỏa Đặc Cấp | 90 | Bài Sơn Đảo Hải (2219), Hoành Tảo Thiên Quân (2239), Ám Hồn (2249), Táng Thần (3143) |
| 476 | Khảo Quan Bàn Địa Đặc Cấp | 90 | Thuẫn Kích (1771), Phòng Ngự (1782), ★Phá Toái★ (3703), ★Xung Kích★ (3705), ★Thuẫn Kích★ (3706) |
| 477 | Phản Quân Đại Tướng | 50 | Cố Nguyên Nhập Thạch (3462), Thiên Phong Quyển Thiên Quân (3463) |
| 489 | Ẩn Phong Long | 30 | Cuồng Phong Đạn (1801), Vân Phong Biến Chuyển (1874), Phong Quyển Tàn Vân (3491) |
| 490 | Hám Địa Long | 30 | Đoạn Nguyệt Trảm (3478), Nhược Điểm Kích Phá (3479), Gaia Tiểu Nộ (3488) |
| 491 | Đinh Thủy Long | 30 | Thần Trạch (3496), Thần Tá Hộ Thân (3493), Băng Tiễn (3509) |
| 492 | Tinh Hoả Long | 30 | Tâm Linh Hỏa (3483), Tâm Long Biến (3485), Kira (3487) |
| 493 | Quang Dực Long | 30 | Thiên Tường Long Thiểm (3471), Lôi Đình Liệt Thiểm (3472), Thiểm Lượng Quang (3480), Tinh Quang Thiểm Diệu (3481) |
| 494 | Ám Dạ Long | 30 | Nguyệt Luân (3490), Thiên Phạt (3499), Tội Vịnh (3498) |
| 495 | Thánh Long | 30 | Tinh Hà Chấn Động (1853), Khởi Tử Hồi Sinh (3494), Thiên Ma Cuồng Vũ (3482), Nộ Hải Tàng Châm (3489) |
| 496 | Long Hồn | 30 | Thiên Thường Sinh Mệnh (3492), Khế Ước Tử Thần (3510), Phi Vũ (1789), Vong Hồn Thông Kích (3520) |
| 498 | Luyện Ngục Vong Linh | 100 | Tử Vong Triệu Hồi (3641), Linh Hồn Nhiên Thiêu (3643), U Minh Thực Hồn (3645), Hiệp Ước Bất Tử (3646), Nhiếp Hồn Thuật (3647), Tử Vong Phi Vũ (3648) |
| 499 | Linh Lan Tà Tâm | 98 | Tà Tâm Kích (3652), Tà Tâm Sách Động (3653), Linh Hồn Thôn Phệ (3654) |
| 501 | Hỏa Ma Vương | 96 | Xích Hỏa Diễm (3657), Thương Nguyệt Diễm (3658), Tử Hỏa Diễm (3659), Tử Nguyệt Ma Diễm (3660) |
| 502 | Ác Ma Thủ Lĩnh | 100 | Ma Thần Giáng Lâm (3661), Ám Hắc Huyết Ấn (3662), Hắc Sắc Thương Khung (3663), Ma Ảo Nguyệt (3664) |
| 503 | Tà Tâm Hộ Vệ | 95 | Tê Liệt (3655), Huyết Ngân (3656) |
| 504 | Ác Ma | 96 | Tàn Nguyệt Nhẫn Thị (3665), Âm Dương Ảo Kích (3666) |
| 513 | Ác Linh | 100 | Quyến Luyến Không Rời (3680), Độc Thích Đơn Thể (3555), Tà Long Phụ Thể (3785), Ác Thần Phụ Thể (3786), Luyện Ngục Sưu Hồn (3787) |
| 514 | Ôn Dịch Ma | 95 | Phẫn Nộ Điệp Vũ (3450), Ngự Kiếm Phi Vũ (3727), Ma Ảo Kiếm (3728) |
| 515 | Phù Chú Vương | 100 | Trọng Kim Chi Hồn (2109), Mê Mị Chi Âm (2075), Ma Âm Nhiếp Tâm (3402), Tuyệt Đối Linh Độ (3603), Thiên Thần Hộ Thể (3444) |
| 516 | Phá Hoại Vương | 100 | Chấn Thiên Hám Địa (3793), Độc Thích Quần Thể (3561), Tự Nhiên Thuẫn Quần Thể (3577) |
| 517 | Ác Mộng Vương | 100 | Thiên Thường Sinh Mệnh (3492), Tự Nhiên Thuẫn Quần Thể (3577), Nguyệt Luân (3490), Tài Thần Hộ Thể (3715) |
| 518 | Phong Ấn Thủ Vệ - Lam | 100 | Long Tường Băng Vân Phá (3602), Ma Thần Khiếu Thiên (3725), Hủy Diệt Liệt Viêm (3720) |
| 519 | Phong Ấn Thủ Vệ - Lục | 100 | Hủy Thiên Diệt Địa (3723), Phẫn Nộ Điệp Vũ (3450), Nhược Điểm Kích Phá (3479) |
| 520 | Phong Ấn Thủ Vệ - Đỏ | 100 | Long Tường Băng Vân Phá (3602), Ma Thần Khiếu Thiên (3725), Hủy Diệt Liệt Viêm (3720) |
| 521 | Phong Ấn Thủ Vệ - Vàng | 100 | Phẫn Nộ Điệp Vũ (3450), Nhược Điểm Kích Phá (3479), Hủy Thiên Diệt Địa (3723) |
| 522 | Phong Ấn Thủ Vệ - Tím | 100 | Liên Hoàn Phi Vũ (3782), Liên Hoàn Lạc Kích (3742), Phong Ấn Hồi Phục (3800), Quyến Luyến Không Rời (3680) |
| 523 | Phong Ấn Thủ Vệ - Bạc | 100 | Tuyệt Đối Phong Ấn (3799), Tử Vong Phong Ấn (3801), Chấn Thiên Hám Địa (3793) |
| 524 | Kẻ Bắt Vong Hồn | 105 | Bài Sơn Đảo Hải (2224), Mê Mị Chi Âm (2076), Trọng Kim Chi Hồn (2106) |
| 525 | Linh Hồn Tà Ác | 105 | Viễn Cổ Phá Sơn Kích (3629), Phẫn Nộ Điệp Vũ (3450), Thiên Phong Quyển Thiên Quân (3463) |
| 526 | Evan | 105 | Nguyệt Luân (3490), Long Tường Băng Vân Phá (3602), Tội Vịnh (3498), Thiên Phạt (3499) |
| 527 | Anh Hùng Ký Ức | 105 | Phẫn Nộ Điệp Vũ (3450), Nhược Điểm Kích Phá (3479), Đoạn Nguyệt Trảm (3478), Bôn Tuyết Kiếm (3606) |
| 528 | Xương Rồng Ma | 95 | Diệt Thế Tuyệt Sát (3784), Thiên Thần Hộ Thể (3444), Tự Nhiên Thuẫn Đơn Thể (3574), Độc Thích Quần Thể (3557) |
| 529 | Xương Rồng Tà Ác | 95 | Tự Nhiên Lực (3781), Liên Hoàn Phi Vũ (3782) |
| 530 | Tà Đạo | 95 | Tự Nhiên Lực (3781), Chiêu Tài Tiến Bảo (3712), Độc Thích Quần Thể (3561) |
| 531 | Tử Linh | 100 | Xác Ướp Hồi Sinh (3776), Tử Vong Phi Vũ (3648), Ma Âm Nhiếp Tâm (3402) |
| 532 | Pháp Sư Nguyền Rủa | 100 | Liên Hoàn Phi Vũ (3782), Liên Hoàn Lạc Kích (3742), Quyến Luyến Không Rời (3680) |
| 533 | Kỵ Sĩ Điên | 100 | Tiểu Chấn Thiên Hám Địa (3796), Thạch Trung Kiếm (3634), Băng Thạch Cuồng Vũ (3601) |
| 534 | Ma Ảo Giác | 100 | Tử Thần Mộng (3798), Gaia Tiểu Nộ (3488) |
| 536 | Quỷ Vương | 115 | Đào Thải Trảm (3795) |
| 542 | Ác Thần | 115 | Sấm Sét Vực Sâu (3802), Đồ Long Thức (3806), Ma Ảo Kiếm (3728), Phẫn Nộ Điệp Vũ (3450) |
| 543 | Minh Sĩ | 115 | Ngự Kiếm Phi Vũ (3727),  (3803) |
| 544 | Yêu Sư | 115 | Ma Hồn Lực (3804), Liên Hoàn Lạc Kích (3742) |
| 592 | Thạch Yêu | 90 | Kích Thạch (3855), Lạc Thạch (3856), Thiên Phong Quyển Thiên Quân (3463) |
| 595 | Thủ Hộ Y | 105 | Sấm Sét Vực Sâu (3802), Thiên Phong Quyển Thiên Quân (3463), Độc Thích Quần Thể (3561) |
| 596 | Tượng Thủ Hộ | 105 | Tự Nhiên Thuẫn Quần Thể (3577),  (3803), Ma Hồn Lực (3804), Siêu Cấp Hộ Thuẫn (3915) |
| 597 | Tinh Linh Đêm | 110 | Bách Vạn Kỳ Lôi (3859), Linh Hồn Áp Bức (3860), Dạ Yến (3861) |
| 599 | Quang Dực Vương | 110 | Quang Dực Trảm (3864), Quang Huy Vũ (3865), Huyễn Mục Quang (3866) |
| 600 | Quang Tự Chiến Sĩ | 110 | Công Kích Chưa Rõ (3867), Thiên Phong Quyển Thiên Quân (3463) |
| 601 | Hắc Long Vương | 110 | Duy Ngã Độc Tôn (3885), Ngự Kiếm Phi Vũ (3727), Ma Ảo Kiếm (3728) |
| 602 | Long Vương Hộ Vệ | 110 | Phẫn Nộ Điệp Vũ (3450), Gaia Chi Nộ (3455), Siêu Cấp Hộ Thuẫn (3915) |
| 603 | Công Chúa Hải Vực | 115 | Mê Mị Chi Âm (2075), Trọng Kim Chi Hồn (2109), Âm Hưởng Cuồng Triều (2098), Lạc Kích (2010) |
| 604 | Thị Nữ Hải Vực | 115 | Thiên Thường Sinh Mệnh (3492), Liên Hoàn Lạc Kích (3742), Liên Hoàn Phi Vũ (3782), Siêu Cấp Hộ Thuẫn (3915) |
| 605 | Thần Phách | 115 | Liệt Trảm (3722), Hủy Thiên Diệt Địa (3723), Bài Sơn Đảo Hải (2224) |
| 606 | Thần Vệ | 115 | Thiên Thường Sinh Mệnh (3492), Ngự Kiếm Phi Vũ (3727), Ma Ảo Kiếm (3728) |
| 620 | Lãnh Chúa Phệ Nhật | 116 | Quỷ Ảnh Liên Trảm (3908), Ngự Kiếm Phi Vũ (3727), Ma Ảo Kiếm (3728) |
| 621 | Lửa Tà Ma | 116 | Xích Hỏa Diễm (3657), Thương Nguyệt Diễm (3658), Tử Nguyệt Ma Diễm (3660) |
| 622 | Thi Thể Ác Ma | 116 | Tà Tâm Kích (3652), Gaia Chi Nộ (3455), Phẫn Nộ Điệp Vũ (3450) |
| 633 | Phù Thủy Tà Ác 【Lục Tiên Cảnh】 | 0 | Bách Vạn Kỳ Lôi (3859), Hắc Sắc Thiểm Điện (3721), Luyện Ngục Sưu Hồn (3787) |
| 634 | Phù Thủy Phương Đông 【Lục Tiên Cảnh】 | 0 | Liên Hoàn Lạc Kích (3742), Sấm Sét Vực Sâu (3802), Đồ Long Thức (3806) |
| 653 | Thực Nhân Hoa Vương 【Lục Tiên Cảnh】 | 0 | Vong Hồn Thôi Miên Khúc (3790) |
| 672 | Khảo Quan Chuyên Gia Thiên Khung | 120 | Phi Vũ (1797), Tinh Hà Chấn Động (1858), Băng Trùy (1827) |
| 673 | Khảo Quan Chuyên Gia Linh Vũ | 120 | Quang Trừng Giới (1901), Thần Chi Mệnh (1911), Quang Minh Hộ Thân (1931) |
| 674 | Khảo Quan Chuyên Gia Huyền Lâm | 120 | Phấn Lực Đầu Cầu (2122), Thối Độc Chi Đinh (2152), Phá Giáp Kích (2203) |
| 675 | Khảo Quan Chuyên Gia Liêu Vân | 120 | Trọng Lạc Kích (3919), Tiết Tấu Chưởng Khống (2065), Trọng Kim Chi Hồn (2108), Mê Mị Chi Âm (2074) |
| 676 | Khảo Quan Chuyên Gia Lưu Hỏa | 120 | Bài Sơn Đảo Hải (2223), Hoành Tảo Thiên Quân (2243), Huyết Mê Cuồng Sát (2264) |
| 677 | Khảo Quan Chuyên Gia Bàn Địa | 120 | Kinh Nhận Bích Lũy (3421), Khai Sơn Chi Lực (1084), Thuẫn Kích (1775) |
| 736 | Sứ Giả Thần Thánh | 115 | Mê Mị Chi Âm (2074), Độc Thích Đơn Thể (3555), Giáng Thần (4064) |
| 737 | Hộ Pháp Sứ Giả | 115 | Bài Sơn Đảo Hải (2223),  (3803) |
| 739 | Dơi Ác Ma | 115 | Lượng Quang (4003), Chân Không Huyền Phong (4010), Lưu Tinh Bộc Kích (3999) |
| 740 | Ác Ma Lâu La | 115 | Hấp Huyết Thuật (3996), Thiên Phong Quyển Thiên Quân (3463) |
| 741 | Thái Cổ Ma Thần | 120 | Thiên Thần Hộ Thể (3444), Thiền Ý Bát Đả (3985), Kim Thiền Thoát Xác (3986) |
| 742 | Ma Thần Thị Vệ | 120 |  (3803), Dã Thú Cuồng Vũ (3303) |
| 744 | Ác Ma Thần Quan | 120 | Long Tường Băng Vân Phá (3602), Hủy Diệt Liệt Viêm (3720), Liên Hoàn Lạc Kích (3742) |
| 745 | Tiểu Ác Ma | 120 | Lưu Tinh Bộc Kích (3999), Quyến Luyến Không Rời (3680) |
| 753 | Avatar | 125 | Thiên Thần Hộ Thể (3444), Tự Nhiên Thuẫn Quần Thể (3577), Độc Thích Đơn Thể (3555) |
| 754 | Kiếm Thánh | 125 | Tiểu Chấn Thiên Hám Địa (3796), Bài Sơn Đảo Hải (2221), Huyết Mê Cuồng Sát (2262) |
| 755 | Ma Thánh | 125 | Phi Vũ (1795), Tinh Hà Chấn Động (1857), Liên Hoàn Lạc Kích (3742) |
| 756 | Thánh Đạo Sư | 125 | Mê Mị Chi Âm (2076), Trọng Kim Chi Hồn (2106), Trào Phúng Quần Thể (3567) |
| 828 | Ác Mộng Quái | 135 | Trấn Hồn (4891), Mê Mị Chi Âm (2071) |
| 829 | Phi Ma | 135 | Phủ Xung (4892), Phi Ma Liên Kích (4893) |
| 878 | Thuật Sĩ Đào Mỏ | 130 | Hoành Tảo Thiên Quân (2243), Trọng Kim Chi Hồn (2108), Phá Giáp Kích (2203) |
| 879 | Đội Trưởng Cô Thôn | 135 | Phấn Lực Đầu Cầu (2122), Bài Sơn Đảo Hải (2221), Hoành Tảo Thiên Quân (2241), Mê Mị Chi Âm (2076) |
| 880 | Nhiếp Hồn Quái | 140 | Hoành Tảo Thiên Quân (2239), Trọng Kim Chi Hồn (2104), Khinh Nhu Chi Âm (2020) |
| 881 | Băng Cự Long | 130 | Quỷ Ảnh Liên Trảm (3908), Thần Thánh Phẫn Nộ (1921), Thuẫn Kích (1775) |
| 917 | Phù Thủy Blair | 105 | Ma Lực Hắc Ám (5373), Phi Vũ (1793) |
| 941 | Tiểu Quái Ẩn Trúc | 86 | Phá Giáp Kích (2199), Phi Vũ (1793) |
| 942 | Tiểu Quái Bàn Thạch | 91 | Khai Sơn Chi Lực (1060), Phấn Lực Đầu Cầu (2118) |
| 943 | Tiểu Ma Phệ Phong | 93 | Phá Giáp Kích (2203), Bài Sơn Đảo Hải (2221) |
| 944 | Gấu Trúc Làm Loạn | 96 | Dã Thú Cuồng Vũ (3303), Khai Sơn Chi Lực (1084) |
| 945 | Kỳ Binh Ma Cốc | 101 | Thôi Miên Khúc (2036), Ám Hồn (2249), Huyết Mê Cuồng Sát (2260) |
| 946 | Tiểu Yêu Quang Tự | 106 | Quang Trừng Giới (1901), Thần Thánh Phẫn Nộ (1919), Trọng Kim Chi Hồn (2104) |
| 947 | Thạch Yêu Viễn Cổ | 111 | Thôi Miên Khúc (2037), Khai Sơn Chi Lực (1059), Quang Trừng Giới (1896) |
| 948 | Khổng Lồ Tử Khí | 112 | Khai Sơn Chi Lực (1060), Thuẫn Kích (1773), Phấn Lực Đầu Cầu (2120) |
| 949 | Tiểu Yêu Ảo Mộng | 116 | Bộc Phá (5408), Phi Vũ (1793) |
| 950 | Tiểu Yêu Thánh Ước | 121 | Cuồng Phong Đạn (1805), Phi Vũ (1795), Mê Mị Chi Âm (2076) |
| 951 | Tiểu Yêu Băng Tuyết | 126 | Dã Thú Cuồng Vũ (3303), Pháo Kích (3822), Thuẫn Kích (1775) |
| 952 | Người Rơm Hắc Tâm | 136 | Tinh Hà Chấn Động (1858), Quang Trừng Giới (1901), Huyết Mê Cuồng Sát (2264) |
| 1013 | Phỉ Thúy Hư Không 【Phụ Quái Phi Hành lv65】 | 62 | Vô Biên Thê Dạ Cao Cấp (2912) |
| 1014 | Hải Tinh Bềnh Bồng 【Phụ Quái Phi Hành lv65】 | 62 | Vô Hình Độc Bích (3240) |
| 1015 | Gấu Siêu Mập 【BOSS Phi Hành lv65】 | 65 | Lạc Kích (2008), Vô Hình Độc Bích (3240) |
| 1016 | Hài Nhi Chết Khô 【Phụ Quái Phi Hành lv70】 | 66 | Phấn Lực Đầu Cầu (2119) |
| 1017 | Thầy Tế Lễ 【BOSS Phi Hành lv70】 | 70 | Cuồng Bạo Chi Hồn (1973), Thần Ân Khôi Phục (1996) |
| 1018 | Nô Bọc Hỗn Loạn  【Phụ Quái Phi Hành lv75】 | 71 | Khai Sơn Chi Lực (1060), Phá Toái (1712) |
| 1019 | Yêu Bướm Mộng Ma  【BOSS Phi Hành lv75】 | 75 | Chí Mạng Xúc Giác (3719), Thối Độc Chi Đinh (2150) |
| 1020 | Hoa Hồn Thi Nữ  【Phụ Quái Phi Hành lv75】 | 78 | Ảo Hoa Kỳ Hương (2834), Toái Băng Phong Bạo Cao Cấp (3020) |
| 1021 | Quỷ Nhãn Vu Yêu 【Phụ Quái Phi Hành lv75】 | 78 | Điệp Khúc Miên Hoa (2051) |
| 1022 | Băng Thạch Tuyết Thần  【BOSS Phi Hành lv80】 | 80 | Toái Băng Phong Bạo Cao Cấp (3020), Băng Đông Thổ Cấp (3159) |
| 1023 | Biến Dị Hổ Vải 【Phụ Quái Phi Hành lv80】 | 80 | Dã Thú Cuồng Vũ (3301) |
| 1024 | Bá Chủ Bù Nhìn 【BOSS Phi Hành lv85】 | 85 | Thú Tâm Giác Tỉnh (3122), Dã Thú Cuồng Vũ (3301) |
| 1025 | Mai Hoa Tiểu Long 【Phụ Quái Phi Hành lv85】 | 80/82/85 | Băng Trùy (1826) |
| 1026 | Băng Xuyên Thủ Hộ 【BOSS Phi Hành lv90】 | 90 | Băng Đông Thổ Cấp (3159) |
| 1027 | Tinh Linh Đêm 【Phụ Quái Phi Hành lv90】 | 90 | Tinh Hà Chấn Động (1857) |
| 1029 | Ong Độc Quấy Phá 【Phụ Quái Phi Hành lv95】 | 91 | Kịch Độc Thu Cát (3333) |
| 1030 | Bươm Bướm Quấy Phá 【Phụ Quái Phi Hành lv95】 | 92 | Trọng Kim Chi Hồn (2106) |
| 1032 | Tiín Đồ Mê Muội 【Phụ Quái Phi Hành lv97】 | 94/95 | Hoành Tảo Thiên Quân (2241) |
| 1034 | Hổ Vô Hộ Pháp 【Phụ Quái Phi Hành lv100】 | 100/101 | Thôi Miên Khúc (2039), Lạc Kích (2009) |
| 1036 | Kẻ Đánh Đòn 【Phụ Quái Phi Hành lv105】 | 105/106 | Bài Sơn Đảo Hải (2221), Huyết Mê Cuồng Sát (2262) |
| 1037 | Siêu Nhân 【Phụ Quái Phi Hành lv105】 | 105/106 | Thần Ân Khôi Phục (1996) |
| 1039 | Đảo Ảnh 【Phụ Quái Phi Hành lv110】 | 110/111 | Mê Mị Chi Âm (2073) |
| 1041 | Binh Khí Thần Thánh 【Phụ Quái Phi Hành lv115】 | 112/113 | Ám Hồn (2252) |
| 1046 | Thảo Phạt 【Phụ Quái lv 120】 | 120/121 | Viêm Bạo (1847), Vân Phong Biến Chuyển (1879) |
| 1048 | Quả Cầu Năng Lượng 【Phụ Quái Phi Hànhlv125】 | 125/126 | Viêm Bạo (1848), Hải Vương Hống (1870) |
| 1050 | Pet Nữ Yêu 【Phụ Quái Phi Hành lv130】 | 130/131 | Quang Trừng Giới (1899) |
| 1051 | Búp Bê Nữ Yêu 【Phụ Quái Phi Hành lv130】 | 132 | Cuồng Bạo Chi Hồn (1974) |
| 1053 | Thôn Tính Cho Dực 【Phụ Quái Phi Hành lv140】 | 135/136 | Thần Thánh Tịnh Hóa (1951) |
| 1055 | Phi Hành Phá Hoại 【Phụ Quái Phi Hành lv121】 | 120/121/122 | Tinh Hà Chấn Động (1859) |
| 1137 | Khảo Quan Tông Sư Thiên Khung | 150 | Phi Vũ (1798), Tinh Hà Chấn Động (1861), Viêm Bạo (1849), Đại Địa Chi Nộ (1818) |
| 1138 | Khảo Quan Tông Sư Liêu Vân | 150 | Thần Chi Mệnh (1912), Cuồng Bạo Chi Hồn (1976) |
| 1139 | Khảo Quan Tông Sư Huyền Lâm | 150 | Phá Giáp Kích (2204), Phấn Lực Đầu Cầu (2123), Thối Độc Chi Đinh (2153) |
| 1140 | Khảo Quan Tông Sư Linh Vũ | 150 | Lạc Kích (2010), Thôi Miên Khúc (2040), Trọng Kim Chi Hồn (2109), Âm Hưởng Cuồng Triều (2098) |
| 1141 | Khảo Quan Tông Sư Lưu Hỏa | 150 | Bài Sơn Đảo Hải (2224), Ma Tính (2298), Hoành Tảo Thiên Quân (2244), Ám Hồn (2254) |
| 1142 | Khảo Quan Tông Sư Bàn Địa | 150 | Khai Sơn Chi Lực (1085), Xung Kích (1755), Thuẫn Kích (1777) |
| 1144 | Cự Ma Nha Trảo【Phụ Quái Phi Hành lv145】 | 140 | Tinh Hà Chấn Động (1857), Hải Vương Hống (1868) |
| 1148 | Nhện Nham Hiểm【BOSS lv150】 | 140 | Thối Độc Chi Đinh (2148) |
| 1882 | Bách Thảo Tinh【Sổ Tay Ma Thú】 | 95 | Phong Thần Bạo Nộ (2613) |
| 1883 | Phủ Ma【Sổ Tay Ma Thú】 | 95 | Liệt Trảm (3722) |
| 1884 | Ma Chiến【Sổ Tay Ma Thú】 | 105 | Ma Thần Khiếu Thiên (3725) |
| 1888 | Chiến Thần【Sổ Tay Ma Thú】 | 155 | Kim Thuộc Trảm (3621) |
| 1889 | Tử Thần【Sổ Tay Ma Thú】 | 155 | Liên Hoàn Lạc Kích (3742) |
| 1890 | Ma Thần【Sổ Tay Ma Thú】 | 155 | Lạc Kích (2010) |
| 1891 | Tà Thần【Sổ Tay Ma Thú】 | 155 | Phi Vũ (1798) |
| 1892 | Thủ Vệ【Sổ Tay Ma Thú】 | 105/155 | Khởi Tử Hồi Sinh (3494) |
| 1899 | Cổ Thụ Lão Yêu【Sổ Tay Ma Thú】 | 30 | Cự Mộc Áp Thân Cao Cấp (2952) |
| 1901 | Chiến Thần Sói【Sổ Tay Ma Thú】 | 35 | Lạc Kích (2007) |
| 1902 | Gấu Đen【Sổ Tay Ma Thú】 | 45 | Thích Nhĩ Hô Khiếu Cao Cấp (3030) |
| 1903 | Miêu Vương【Sổ Tay Ma Thú】 | 35 | Thôi Miên Khúc (2037) |
| 1904 | Nấm Yêu Huyết Hồng【Sổ Tay Ma Thú】 | 40 | Vô Hình Độc Bích (3240) |
| 1905 | Dạ Xoa Vương【Sổ Tay Ma Thú】 | 45 | Trọng Kim Chi Hồn (2105) |
| 1906 | Hấp Huyết Hoa Yêu【Sổ Tay Ma Thú】 | 40 | Huyết Mê Cuồng Sát (2261) |
| 1907 | Bọt Thủy Tinh【Sổ Tay Ma Thú】 | 55 | Băng Đông Thổ Cấp (3159) |
| 1908 | Cự Nhân Ma【Sổ Tay Ma Thú】 | 60 | Gai Bì Đinh Thích (3154) |
| 1909 | Hải Tinh Phệ Hồn【Sổ Tay Ma Thú】 | 65 | Kịch Độc Thu Cát (3333) |
| 1910 | Ác Ma Thượng Cổ【Sổ Tay Ma Thú】 | 70 | Nhân Diệt (3152) |
| 1911 | Ong Cửu Li Kịch Độc【Sổ Tay Ma Thú】 | 75 | Phong Trâm Xuyên Tích (3161) |
| 1912 | Cuồng Bạo Thần Tử【Sổ Tay Ma Thú】 | 75 | Dũng Chi Tâm (3134) |
| 1913 | Ác Hổ Ma Giới【Sổ Tay Ma Thú】 | 80 | Thú Tâm Giác Tỉnh (3122) |
| 1914 | Băng Cung Chiến Thần【Sổ Tay Ma Thú】 | 85 | Băng Đông Thổ Cấp (3159) |
| 1915 | Quỷ Vương【Sổ Tay Ma Thú】 | 115 | Đào Thải Trảm (3795) |
| 1920 | Quỷ Đói【Sổ Tay Ma Thú】 | 95/115/155 | Sinh Mệnh Cấp Thủ (3789) |
| 1921 | Ác Thần【Sổ Tay Ma Thú】 | 115 | Sấm Sét Vực Sâu (3802) |
| 1924 | Thạch Yêu【Sổ Tay Ma Thú】 | 90 | Kích Thạch (3855) |
| 1926 | Avatar【Sổ Tay Ma Thú】 | 125 | Thiên Thần Hộ Thể (3444) |
| 1947 | Tiểu Quái Bàn Thạch【Sổ Tay Ma Thú】 | 90 | Khai Sơn Chi Lực (1060) |
| 1948 | Tiểu Ma Phệ Phong【Sổ Tay Ma Thú】 | 97 | Phá Giáp Kích (2203) |
| 1950 | Kỳ Binh Ma Cốc【Sổ Tay Ma Thú】 | 105 | Thôi Miên Khúc (2036) |
| 1951 | Tiểu Yêu Quang Tự【Sổ Tay Ma Thú】 | 120 | Quang Trừng Giới (1901) |
| 1953 | Khổng Lồ Tử Khí【Sổ Tay Ma Thú】 | 110/155 | Khai Sơn Chi Lực (1060) |
| 1954 | Tiểu Yêu Ảo Mộng【Sổ Tay Ma Thú】 | 120 | Bộc Phá (5408) |
| 1955 | Tiểu Yêu Thánh Ước【Sổ Tay Ma Thú】 | 125 | Cuồng Phong Đạn (1805) |
| 1956 | Tiểu Yêu Băng Tuyết【Sổ Tay Ma Thú】 | 80 | Dã Thú Cuồng Vũ (3303) |
| 1957 | Người Rơm Hắc Tâm【Sổ Tay Ma Thú】 | 85 | Tinh Hà Chấn Động (1858) |
| 1962 | Gấu Siêu Mập【Sổ Tay Ma Thú】 | 65 | Lạc Kích (2008) |
| 1964 | Thầy Tế Lễ【Sổ Tay Ma Thú】 | 70 | Cuồng Bạo Chi Hồn (1973) |
| 1966 | Yêu Bướm Mộng Ma【Sổ Tay Ma Thú】 | 75 | Chí Mạng Xúc Giác (3719) |
| 1969 | Băng Thạch Tuyết Thần【Sổ Tay Ma Thú】 | 80 | Toái Băng Phong Bạo Cao Cấp (3020) |
| 1971 | Bá Chủ Bù Nhìn【Sổ Tay Ma Thú】 | 85 | Thú Tâm Giác Tỉnh (3122) |
| 1973 | Băng Xuyên Thủ Hộ 【Sổ Tay Ma Thú】 | 90 | Băng Đông Thổ Cấp (3159) |
| 1976 | Ong Độc Quấy Phá【Sổ Tay Ma Thú】 | 75 | Kịch Độc Thu Cát (3333) |
| 1977 | Bươm Bướm Quấy Phá【Sổ Tay Ma Thú】 | 75 | Trọng Kim Chi Hồn (2106) |
| 1979 | Tiín Đồ Mê Muội【Sổ Tay Ma Thú】 | 70/155 | Hoành Tảo Thiên Quân (2241) |
| 1981 | Hổ Vô Hộ Pháp【Sổ Tay Ma Thú】 | 105 | Thôi Miên Khúc (2039) |
| 1998 | Búp Bê Nữ Yêu【Sổ Tay Ma Thú】 | 135 | Cuồng Bạo Chi Hồn (1974) |
| 2002 | Phi Hành Phá Hoại【Sổ Tay Ma Thú】 | 127 | Tinh Hà Chấn Động (1859) |

## Chỗ đứng của boss (29/12/2026)

- Boss luôn đứng giữa đội (ô 0), quái phụ đứng quanh (`leaderFirst` trong `application/combat/boss_place.go`). Trước đó ai đứng trước trong bảng gốc thì đứng giữa, nên boss được ghi cuối bảng, như Mehdi Urboss của Sổ Tay Ma Thú, đứng ngoài cùng.
- `boss_flag` trong `TBL_NPC_CREATURE`: 1 là boss, 2 là quái phụ.
