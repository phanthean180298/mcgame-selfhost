# Hệ thống trang bị: chỗ code cũ còn thiếu

Rà ngày 25/12/2026, không gồm phần chế tạo và trang bị pet. Cách kiểm tra: đọc code, đối chiếu client gốc và dữ liệu gốc, chạy test tự động. Chưa thử trong game. Lớp giao diện của bảng trang bị thường (`equipChange`) không có trong bộ client đã giải mã, nên phần đó đối chiếu theo chữ hướng dẫn và dữ liệu.

## A. Phan đã quyết định (25/12/2026)

1. **Đồ có thời hạn** (237 mẫu, gần hết là thời trang và đồ bay): dùng được vĩnh viễn, không làm phần hết hạn. Khung mô tả món đồ vẫn hiện ngày hết hạn theo dữ liệu gốc.
2. **Độ bền**: giữ như hiện tại, không giảm.
3. **Phân giải**: nguyên liệu thấp hơn 1 cấp so với lúc chế, không bao giờ ra cấp 6. Lục ra cấp 1, lam cấp 2, tím cấp 3, tím trác việt cấp 4 (đúng chữ trong client), cam cấp 5.
4. **Thần khí chính nâng bằng bảng cũ**: phải tính lại. Đã đọc database ngày 25/12/2026: chỉ có 3 thần khí chính, thuộc 3 nhân vật thử PeakChienBinh, PeakXaThu, PeakDanhY, đều cấp 20, vòng 8, chỉ số đúng bằng 2 lần số của mẫu như bảng gốc. Không có món nào sai, nên không phải sửa database.

## B. Tính năng client có nút nhưng server chưa có

| Lệnh client gọi | Nơi gọi |
|---|---|
| `changeWingRes`, `newWingAdvanced`, `buyCritItem` | bảng cánh |
| `onSureChangeWingColor` | bảng đổi màu cánh |
| `initDecoratePanel` | bảng nhân vật |
| `onValidateSublime`, `onValidateSublimePet` | bảng thăng hoa |
| `ssdExtractRecipe`, `largessdExtractRecipe` | rút công thức thời trang bằng Điểm thời thượng (300 và 2880 điểm) |

Hai lệnh cuối có nhận nhưng luôn báo không đủ điểm, vì server chưa có loại điểm này và dữ liệu không cho biết điểm kiếm từ đâu.

Còn thiếu:
- Thưởng khi đủ bộ trang trí Hồn Khí và thưởng liên kết hai bộ: dữ liệu không có con số. Bảng hiện tổng của từng món, và server chỉ cộng từng món.
- Thần khí chính không học được kỹ năng tăng trưởng thứ 2 đến 4, nên nút tẩy kỹ năng không có gì để tẩy ở thần khí mới.
- Kỹ năng của thần khí phụ (nhóm 7-11 đến 7-25) chưa có tác dụng và không được phát.
- Phân giải túi quà thần khí phụ chưa hỗ trợ.
- Sự kiện sao `MC_BIRTH` chưa hỗ trợ; không vật phẩm nào cho buff 3263.

## C. Số liệu đang ước lượng vì dữ liệu gốc không có

- Thăng hoa: mỗi lần thất bại cộng 1%; giá mua bụi tự động.
- Khí Linh: mức tối đa của từng dòng. Hồn: tối đa 10 khi mẫu để trống, loại hồn 1 đến 8.
- Đổi tiền tố: tỷ lệ 22/22/22/22/12.
- Sao: thất bại từ sao 8 về 0. Chữ trong client chỉ ghi điều này cho pet.
- Thần khí: tỷ lệ màu khi tinh luyện 50/30/18/2; tỷ lệ tẩy chia đều; đá Lam hoặc Hồng khi phân giải 50/50; mức tăng tỷ lệ sau mỗi lần nạp hỏng chưa biết nên không cộng.
- Thần khí: chữ trong client ghi yêu cầu cấp nhân vật mâu thuẫn nhau (vòng 13 cần 120, 16 cần 130, 19 cần 140; server dùng cấp 100 từ 16).
- Mật Bảo: tỷ lệ sao 70/25/5; 10 điểm kỹ năng mỗi lần chế.
- Phù văn: mỗi Hồn Khí chỉ nhận một phù văn cho mỗi thuộc tính ở mỗi bên.
- Thần khí phát không kèm phẩm chất, ví dụ từ trang admin, nhận đủ số của mẫu.
