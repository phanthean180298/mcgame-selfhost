# Hệ thống trang bị: chỗ code cũ còn thiếu

Rà ngày 25/12/2026, không gồm phần chế tạo và trang bị pet. Cách kiểm tra: đọc code, đối chiếu client gốc và dữ liệu gốc, chạy test tự động. Chưa thử trong game. Lớp giao diện của bảng trang bị thường (`equipChange`) không có trong bộ client đã giải mã, nên phần đó đối chiếu theo chữ hướng dẫn và dữ liệu.

## A. Cần Phan quyết định

1. **Đồ có thời hạn không bao giờ hết hạn.** 237 mẫu trang bị có thời hạn, gần hết là thời trang và đồ bay loại 1 đến 365 ngày. Server ghi ngày hết hạn và client hiện ngày đó, nhưng không có chỗ nào kiểm tra, nên đồ dùng được mãi. Client có câu "{tên} của bạn đã hết hạn!" nhưng không cho biết bản gốc xóa món đồ hay chỉ ngừng tác dụng.
   - Đề xuất: hết hạn thì mất chỉ số và ngoại hình, không mặc được nữa, món đồ vẫn còn trong túi.
2. **Độ bền không bao giờ giảm**, nên sửa đồ không bao giờ cần. Chữ trong client ghi: chết và về thành mất 20% độ bền, găng tay mất 0,1 mỗi lần thu thập, đồ còn 0 phải sửa bằng Đặc Tu Thần Thạch (vật phẩm 1073).
   - Nếu bật, phải sửa luôn phần sửa đồ: đang bỏ qua loại bạc người chơi chọn, chưa có luật Đặc Tu Thần Thạch và chưa cập nhật số độ bền trên client.
3. **Phân giải trang bị dưới tím cao nhất** nay trả nguyên liệu cấp 1 đúng chữ hướng dẫn. Code cũ trả tới cấp 6. Cần xác nhận giữ như vậy.
4. **Nhân vật đã nâng thần khí bằng bảng cũ** vẫn giữ chỉ số sai, có thể cao hơn bản gốc. Database chưa bị động tới.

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
