# Soát Hạo Thiên theo luật cấp 50 của bản gốc

Lập tối 29/12/2026, đọc thẳng từ dữ liệu của nhân vật (peak8, cấp 50, Hiệp Sĩ). "Không có nguồn" nghĩa là chữ trong game, bảng dữ liệu và các trang hướng dẫn tìm được đều không ghi cấp nhân vật, nên mục đó **chưa được coi là đúng**.

## Đã sai và đã sửa

| Mục | Trước | Luật của bản gốc | Bây giờ |
| --- | --- | --- | --- |
| Kỹ năng nghề | Bài Sơn Đảo Hải, Dịch Cân Kinh, Hoành Tảo Thiên Quân cấp 7; Huyết Mê Cuồng Sát, Ngưng Khí Quyết cấp 6 | Kỹ năng cấp 6 và 7 cần nghề Cao Cấp, nhiệm vụ ở cấp 80. Cấp 50 cao nhất là Trung Cấp, tức kỹ năng cấp 5 | Cả năm về cấp 5, nghề ghi là Trung Cấp |
| Găng tay | Màu cam, có tiền tố, hệ và dòng phụ | Găng không có màu riêng, không chế tạo và không đổi phẩm chất được | Trắng. Giữ sao và ngọc |
| Loại găng | Hộ Thủ VIP Tăng Cường | Chữ của món: chỉ người chơi VIP dùng được. Hạo Thiên không có VIP | Hộ Thủ Tân Thủ (cấp 20), sức mạnh như nhau |
| Thần khí chính | Cấp 15 mà mang số của Vòng 8 (HP 2228, tốc 92), màu trắng | Vòng 8 cần thần khí cấp 20; từ cấp 16 cần nhân vật cấp 100 | Trần của Vòng 7 (1002 và 41), màu cam theo cấp 15 |
| Sao của pet | 23 pet có 12 sao nhưng tăng trưởng thêm bằng 0 | Mỗi sao cộng tăng trưởng, 12 sao là 1,56 | Đủ 1,56. Momo công 218.845 lên 237.143 |
| Hộ vệ | 23 con còn 270 điểm chưa cộng | | Đã cộng |

HP 5.195.747 còn 4.678.771 (do thần khí), công 600.442 còn 587.050 (do kỹ năng), tốc 132.540 còn 129.710.

## Đúng, có nguồn

| Mục | Đang có | Bản gốc yêu cầu | Nguồn |
| --- | --- | --- | --- |
| 12 món trang bị | Cấp 45 đến 50, cam Trác Việt, 10 sao | Cấp nhân vật bằng cấp món đồ | `req_level` |
| Thăng hoa | Chỉ vũ khí 137 và trợ thủ 152 | Món cấp 50 trở lên | `EQUIPTFUNCPANEL_S[161]` |
| Lỗ và ngọc | 10 lỗ mỗi món, ngọc cấp 50 | Đồ khóa tối đa 10 lỗ, ngọc cần cấp 50 | `EQUIPTFUNCPANEL_S[46]`, `req_level` |
| Ấn Thạch | Cấp 5 | Mở ở cấp 50 | `CHARACTORPANEL_S[57]` |
| Thần khí phụ | 5 món, đã tẩy luyện | Cấp 50 | `ACTIVATE_MW_LEVEL`, `EQUIPTFUNCPANEL_S[143]` |
| Cấp thần khí chính | 15 | Dưới 16 thì không cần cấp 100 | `EquiptFuncPanel.as`, `EQUIPTFUNCPANEL_S[180]` |
| Phi hành, thời trang | Tuần Lộc Tinh Không cấp 50, Thời Trang Tinh Linh cấp 1 | Cấp của món | `req_level` |
| Kỹ năng nghề còn lại | Liên Hoàn Quyết 5, Ma Tính 4, Thiên Ma Giải Thể 4, Ám Hồn 3, Táng Thần 2 | Cấp 45 và 50, nghề Trung Cấp trở xuống | `req_level`, `req_c_l` |
| Luyện Hồn | 100 | Mở ở cấp 50, trần 100 | `TRAIN_SOUL_PANEL[7]` |
| Điểm thuộc tính | 245 | 5 điểm mỗi cấp, 49 lần lên cấp | Bảng lên cấp |
| Pet | 25 con, loài cần chủ cấp 50, pet cấp 55 | Chủ đủ cấp dùng, pet hơn chủ tối đa 5 cấp | `use_lv`, `AUTOEXPPANEL_S[5]` |
| Đồ pet | Cấp 40, cam, 10 sao | Cấp của món | `req_level` |
| Sách kỹ năng pet | Cấp 1 hoặc 50 | Cấp của sách | `req_level` |
| Hộ vệ | Đủ 24 chỗ | Cấp 50 | `PANEL_PETGUARD[10]` |
| Huy chương | Ấn Chương Diệt Thần | Cấp 20 | `clevel` |
| Danh hiệu | 52 danh hiệu | Từng cái đã đối chiếu | `docs/memory/peak-120-characters.md` |

**Không có và đúng là chưa được có:** Năng lượng tự nhiên (70), Tinh Cung (80), Thức Tỉnh (80), Tiên Nữ (80), ngọc hồn pet (80), tiến hóa pet (120), đồ Kỳ Linh (150), thú cưỡi và Ma Pháp Bí Trận (chuyển sinh).

## Không có nguồn về cấp nhân vật

| Mục | Đang có |
| --- | --- |
| Chiến Hồn | 8 và 8 ô ở cấp cao nhất |
| Chân Hồn | Cây cấp 50, 22 hình |
| Hồn Khí | Cấp 50, đủ ấn |
| Ma Pháp Kết Tinh | 16 ô cấp 9 |
| Mật Bảo, Ma Tâm, Hắc Diệu Thạch | Đầy |
| Khế ước pet | 50 cả bốn dòng |
| Tu luyện | 30 cả tám dòng |
| Huy chương thám hiểm | Cấp cao nhất |
| Sách ấn ký | 8 trang cấp 10 |
| Cấp hộ vệ | 5 và 30 |
| Kỹ năng thần khí chính | Cấp 3. Chữ gốc nói lên theo cấp thần khí nhưng không ghi mốc |

Trang hướng dẫn của 4399 và funmily chỉ ghi cấp của kỹ năng nghề; tìm thêm bằng tên Trung và Việt của các mục trên không ra trang nào của game này.

## Chờ Phan quyết, chưa đụng vào

| Mã | Đang có | Điều đáng ngờ | Ai có |
| --- | --- | --- | --- |
| H1 | Hào Quang Chiến Thần 10 (+29% công) và Chiến Thần Bảo Hộ 10 (+29% thủ) | Dữ liệu gốc đánh dấu là kỹ năng thử, không có sách, nhiệm vụ hay NPC nào dạy | Cả 8 acc peak và Test160 |
| H2 | 4 kỹ năng bang cấp 10, Nhiệt Huyết Dâng Trào, Dòng Suối Ma Lực | Chữ gốc: vào bang và được bang chủ mở mới học được. Cả 8 acc đều chưa có bang | Cả 8 acc peak |
| H3 | Thiên phú pet | Bảng cho phép từ cấp 50, nhưng chữ gốc nói Điểm Anh Linh lấy từ Viễn Chinh, cấp 150 | Hạo Thiên |
| H4 | Kỹ năng chuyển sinh | Cần chuyển sinh, chưa ai chuyển sinh được | PeakChienBinh, PeakXaThu, PeakDanhY |
| H5 | Thú cưỡi | Cần chuyển sinh | 7 acc peak còn lại |
| H6 | Ma Pháp Bí Trận | Cần chuyển sinh | PeakChienBinh, PeakPhan120, PeakKiem120 |

## Các acc khác

- Bốn acc cấp 120: 8 kỹ năng nghề từ cấp 10 về cấp 9. Cấp 10 cần nghề Tông Sư, nhiệm vụ ở cấp 150; cấp 120 là Chuyên Gia.
- Ba acc cấp 160: kỹ năng cấp 10 là đúng, nghề ghi là Tông Sư.
- Cả 8 găng về trắng. PeakKiem120 đang có VIP nên giữ găng VIP, các acc khác đổi sang găng thường đúng cấp.
