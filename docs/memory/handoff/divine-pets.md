# Bàn giao: thần thú, tinh linh, tinh cung

Ngày 25/12/2026, 21:10. Việc chuyển sang thread "Hoàn thiện game và đẩy lên git". Quy tắc chung của client mới: `docs/memory/client-web.md`. Phan dặn: chỉ thay khung, bên trong mọi cửa sổ giữ đúng bản gốc.

## Đã xong
- Cửa sổ client mới: Tinh Cung, N.lượng (`08b81392`), Tinh Linh 7 cửa sổ (`3cf7b290`), Sao Lấp Lánh (`52dc3510`). Chỉ xem bằng ảnh với dữ liệu giả, chưa thử trong game.
- Máy chủ: tinh linh bị khóa khi hộ vệ lần đầu (`2562e36a`), cần có trong lần build máy chủ kế tiếp nếu chưa có.
- Phan báo "mô tả kỹ năng của pet thiếu số liệu": thẻ hiện khi bấm vào kỹ năng (`client-web/src/ui/petSkills.ts`) chỉ in câu mô tả. Số nằm ở bảng trạng thái (`TBL_BUFF`, dòng "Hiệu quả"). Nay thẻ dùng chung nội dung với hộp khi rê chuột (`skillTip`), nên có cấp, loại, tiêu hao, hiệu quả, số lượt, tỉ lệ. Đã xem ảnh với 4 kỹ năng Ngạnh Xác Hóa. Cần build client mới thấy.

## Đang làm dở, theo lời Phan (làm trước)
1. **"box hover vào pet chuyển về layout và info như source gốc"**: XONG (`client-web/src/ui/petTip.ts`, ba trang kỹ năng xếp chồng vì hộp không nhận chuột). Sao đúng hình gốc: sáng xanh, tắt xám (bộ lọc của phim gốc trước đây bị bỏ qua khi lấy hình). Ghi chép cũ: Sửa `petTip` trong `client-web/src/ui/tips.ts`; hiện nó là danh sách chữ. Bản gốc là `docs/client/view/view/comp/TipCre.as`, hộp 259x328, số đo ở dưới.
2. **"để ý các chỉ số bẩm sinh của các pet thần thú, đảm bảo chính xác, check source gốc"**: XONG tối 25/12: cả 136 dòng `class_ids` 10 khớp bảng gốc từng cột (tư chất, chỉ số, trưởng thành, máu, nguyên tố), 1.861 dòng kỹ năng có sẵn cũng khớp (trừ con quái "Test" 217). Lỗi tìm ra: các cột `prop_*` bẩm sinh (liên kích, phản kích, bạo, né, chính xác, tốc độ, xuyên phòng, miễn tử) chưa được cộng vào pet, nay đã cộng (`innateRates` trong `internal/domain/pet/pet.go`). Ghi chép cũ: Cần so tư chất, trưởng thành, máu, công thủ, kỹ năng bẩm sinh của 83 dòng pet thần thú trong `data.*` với bảng của client gốc (`rowsOf` trong `client-web/tools/pack/names.ts` đọc được bảng gốc), rồi với số máy chủ tạo ra khi pet sinh. Chỗ gốc để trống thì liệt kê cho Phan, không đoán. Danh sách đã có: `divine-pet-blank-stats.md`.
3. **Kỹ năng vẫn không có số sau khi sửa**: 349 dòng (292 tên) trong 1.713 dòng có ghi loài không có chữ số nào ở cả mô tả lẫn trạng thái; nhiều dòng là kỹ năng quái. 9 kỹ năng thần thú trong đó đã có số từ web và máy chủ đang dùng (`internal/application/combat/sourced_skills.go`, bảng ở `divine-pet-proposed-stats.md` mục 0), nhưng chữ trong client chưa ghi. Phan chưa trả lời về các số này.

### Số đo hộp pet của bản gốc (trái, trên)
- Hình 3,3 cỡ 50x50; tên 56,6 rộng 149, màu theo phẩm chất; nút đóng góc phải 15x15; "Cấp độ mang theo: N" sát phải (cách 30), trên 3; khóa 56,27 màu #3CFF00; "Đang ở：…" 100,24; tên hộ vệ 122,27 màu #F9F900.
- Hàng 12 sao 100.5,47, mỗi sao 10x10, cách 1, sáng theo `upgradeNum`. Hai hình: `ResManager_ICON_PET_STAR_LIGHT` (2949) và `_DARK` (3888).
- Cấp 44,65; thân mật 44,80; thọ mệnh 44,96; điểm chưa cộng 44,111; nguyên tố 44,128 (có màu); hệ 13,144; bắt được hay không 12,159 (đỏ hoặc xanh).
- Dáng pet: điểm chân 177,162. Năm điểm đã cộng (Lực, Xảo, Nhẫn, Trí, Thần) giữa ô 55 rộng 45, trên 201, 217, 232, 245, 261. Năm tư chất cuối giữa ô 102 rộng 60, trên 197, 211, 227, 243, 259.
- Hệ số phẩm chất "gốc+thêm" 176,178 rộng 67, cỡ 9. Phần thêm cộng 0,1 / 0,3 / 0,35 / 0,4 ở sao 9 / 10 / 11 / 12.
- Ngũ giác 100x103 tại 152,181 (`PentagonCanvas.as`): bán kính 40, thang 10000, nhỏ nhất 5%, nét màu số `3377407` (#3388FF); tư chất gốc màu #00FF00 mờ 0,5, tư chất cuối màu #6600FF mờ 0,3.
- Kỹ năng: 3 trang, mỗi trang 5 ô 34x34 tại trên 285, trái 65, 102, 139, 177, 215; nút trang "1", "2", "3" tại 11, 29, 47, trên 294, cỡ 15.
- Các chữ dẫn ("Cấp", "Thân mật"…) không có trong mã, chúng nằm trong hình nền kiểu `CanvasTipCre`. Hình nền này chưa tìm ra ký hiệu trong phim chính. `look.mjs` chỉ mở được cửa sổ trong `compDragable`.
- `hover.css` giới hạn hộp rộng 280 và có lề 11/14: hộp pet cần lớp riêng không lề. Hộp không nhận chuột, nên ba trang kỹ năng cần cách hiện khác (bản gốc bấm được nút trang).

## Còn lại sau đó
- **Hồn pet (58)**: đã đo, xem mục "Hồn pet" trong `client-web.md` và mục dưới.
- Chưa bắt đầu: Linh thạch (71, `PetStonePanel`), Điêu khắc (75, `PetPVESystem`), Xủ quẻ (18, `PetSoulProductPanel`), Vũ Hóa (vật phẩm 3911, `toPetFeather`), Khế Ước (vật phẩm 4979, `contractPet`). Đăng ký nút sự kiện ở `client-web/src/ui/eventWindows.ts`.
- Nút Thức tỉnh giữa thẻ Tinh Cung chưa có cửa sổ.
- Chờ Phan: số đề xuất cho kỹ năng không có nguồn (`divine-pet-proposed-stats.md`). Không đưa vào khi chưa duyệt.

### Hồn pet: vị trí trong cửa sổ 640x490 (trái, trên, rộng, cao)
- Tab 19,36,480,22: Cây Chân Hồn, Thăng Cấp, Thần Hóa, Đổi Thần Dụ. Thân 11,60,620,405.
- **Trang 1**: nền 616 tại 14,63 (612x400). Ba khung 200x260 tại 21, 223, 426, trên 98; hình 613, 614, 615 lệch 3,3 (195x255). Nút trên 325: "Thu thập miễn phí" trái 83 (`freePRSCollect`), "Dùng vàng thu thập" 293,120 (`goldPRSCollect`, 148 vàng), "Thu thập 6 lần" 495,91 (`goldPRSCollectThree`, 888 vàng). Chữ hướng dẫn `PRS_PANEL[38]` 30,368,605,95. "Chân Hồn Thạch" 451,70, số 552,70.
- **Trang 2**: khung trái 15,68,430,390, cây lệch 3,3 (425x385), hình 608 đến 612 theo bậc 10 cấp. Mười nút (cộng 15,68): 189,289; 232,253; 189,224; 136,198; 98,156; 150,124; 205,98; 258,75; 235,45; 187,11. Nút tắt 619, đang ở 620, đã qua 621 (30x30); nút thứ 10 dùng 603 đến 607 (55x55). Chữ cần / có 135,387 và 135,404 màu #00FFFF, số tại 249. "Thăng cấp" 196,426,68,23 (`addSoulTreeLvl`).
- Khung phải trang 2 và 3: 451,67,170,390, nền 618; tiêu đề "Thuộc tính tăng" 509,83 vàng; vạch 461,110,150; dòng từ 461,123, cách 20, thứ tự thuộc tính 1, 4, 5, 6, 7, 11, 13, 31, 14, 34, 61, 59, 60, 62, 63. Số 59, 60, 62, 63 chia 100 kèm %; 13, 14, 31, 34, 61 chia 100; còn lại giữ nguyên. Chữ ở `Language.PRS_PROP` và `PRS_PROP_TIP`.
- **Trang 3**: nền 617 tại 14,63. "Hóa Nữ Thần" 22,68,83 và "Hóa Thần Đặc Biệt" 116,68,113 (cột `tab` 0 và 1, xếp theo `position`); "Hình Dạng Hóa Thần" 271,71. Ba dáng 135x180 tại 34, 174, 314, trên 94; chữ trạng thái trên 246; nút trên 277, trái 66, 211, 352: Kích hoạt (`activePRSShow` hoặc `activePRSShowSpe`), Hóa thân (`replacePRSShow`), Hủy bỏ (`cancelPRSShow`). Lật trang 157,300. Hướng dẫn `PRS_PANEL[39]` 26,337,425,120.
- **Trang 4**: trái 19,67,260,388: số Kết Tinh 54,77, "Cách nhận" 198,77 (`PRS_PANEL[43]`), 5 dòng 199x60 trái 50, trên 110, 176, 241, 303, 364 (ô 10,13; tên 52,9; giá 53,34; nút Đổi góc phải dưới, `exchangePRSChip`), lật trang 75,427. Phải trên 297,75,315,180: "Đổi Mảnh Vỡ" 424,85, ba ô 386, 439, 490 trên 157, "Đổi" 382,214 (`swapPRSChip`), "Đổi Nhanh" 460,214 (`swapPRSChipTimes`). Túi mảnh 296,260,315,185: ô 351, 393, 435, 477, 519, trên 317 và 356, lật trang 379,407.
- Hình là icon `4130220000xxx`. Mọi lệnh có tham số đầu là mã nhân vật, trừ `updateActivePRSShow` (danh sách dáng hết hạn).
- Chi phí lên cấp: máy chủ trừ `costStone` của cấp kế, bản gốc hiện `costStone` của cấp đang có (cấp 50 là 0). Khi `tid` bằng 0 bản gốc không vẽ gì.

## Bẫy
- `client-web/src/game/petSoul.ts` và `tests/petSoul.test.ts` chưa commit không phải của mình (thuộc hệ Mệnh Hồn, khác Hồn pet).
- Tên tắt tinh linh: `ste` là Lực, `sta` là Nhẫn. `pager` đếm trang từ 0. Máy chủ bỏ lệnh cùng tên gửi lại trong khoảng 1,1 giây.
- Hình đóng gói nằm ngoài kho, ở thư mục cache của máy; chạy `node tools/pack/run.mjs stars` trong `client-web` để tạo lại hình Tinh Cung và Tinh Linh.
- Muốn thử trong game phải báo Phan lộ trình và chi phí trước. Không đăng nhập admin1.

## Chưa commit
Không còn tệp nào của thread này. Các tệp đang đổi trong kho là của thread khác.
