# Vật phẩm dùng trong trận

Bảng số liệu nằm ở `internal/application/combat/battle_items.go` (`BattleItemEffect`), lấy từ lời mô tả gốc của từng vật phẩm. Vật phẩm không có trong bảng thì bị từ chối và vẫn ở trong túi.

- Luồng xử lý: `battleUpdateCmd` với `action=-60`, `id` là id của món trong túi, `tid` là vị trí hoặc id mục tiêu. `internal/domain/combat/item_use.go` chọn mục tiêu, trừ một món rồi chạy như chiêu hỗ trợ (`executeSupport`).
- Mục tiêu: pet, đồng đội hoặc bản thân. Không chọn hoặc chọn nhầm quái thì dùng cho người ra lệnh. Vật phẩm chỉ dành cho người chơi (SP, bẫy bắt pet) mà chọn pet thì về chủ của pet.
- Hồi sinh (1037) cần một mục tiêu đã gục, các loại khác cần mục tiêu còn sống. Không có mục tiêu hợp lệ thì không trừ vật phẩm.
- Vật phẩm nhiều mục tiêu: mục tiêu được chọn, rồi chọn ngẫu nhiên người cùng phe cho đủ số.
- Mọi vật phẩm trong trận đều xét cấp yêu cầu của nhân vật; loại hồi theo cấp dùng cấp của chủ, cả khi pet dùng.
- Khi có người hết giờ, lệnh của những người còn lại vẫn chạy đủ, kể cả vật phẩm và bắt pet (`TimeoutHandler.SetCommandHandlers`).
- Ngoài trận: 1136, 1137, 1138, 3032, 3829, 3297, 3299 dùng được cho nhân vật (`shareMedicines` trong `internal/application/item/heal_amounts.go`). 3829 hồi đủ khi ở ngoài trận, một nửa khi trong trận.

## Chỗ dữ liệu gốc không khớp nhau

- 29: lời vật phẩm ghi 3 điểm, trạng thái 571 ghi và chứa 10 điểm. Đang dùng 10.
- 2686 và 2687: bảng trạng thái đảo loại vật lý và ma pháp so với lời mô tả. Đang theo lời mô tả.
- 1890 và 3231: vật phẩm ghi xóa tất cả trạng thái xấu, chiêu đi kèm ghi 1. Đang xóa tất cả.
- 2684: lời vật phẩm ghi 1000 x cấp độ, công thức chế 2657 ghi 100 x cấp độ. Từ 25/12/2026 dùng 100, vì thuốc cùng loại hồi 60 đến 90 x cấp độ. Đây là lựa chọn của dự án, Phan chưa duyệt; đổi lại ở `battle_items.go`. Lời vật phẩm người chơi đọc vẫn ghi 1000.

## Tự đặt

Công thức bắt pet gốc chưa biết. Mỗi điểm bắt pet của bẫy cộng 1 điểm phần trăm, Luyện Thú Đơn nhân tỷ lệ lên 1,5 hoặc 2 lần, tối đa 95% (`catch.go`). Độ khó của pet (1 đến 12, 0 là không bắt được): tỷ lệ chia cho độ khó còn lại sau khi trừ điểm bắt pet, nên độ khó 1 giữ nguyên. Đây là công thức tự đặt. Bản gốc có câu "Điểm bắt Pet của bạn là {num}, quá thấp nên không thể bắt Pet", nhưng không rõ điểm có sẵn của mỗi người. Kỹ năng Phục Pháp Thuật (Thợ Săn, 1 đến 10 điểm) và huy chương cộng điểm bắt pet chưa được tính.

## Chưa làm

- Linh Lung (4015 đến 4018) có kho chứa riêng, chưa dùng được trong trận.
- Sách và phi tiêu dùng trong trận (3946 đến 3951, 4715, 4716, 1289, 1156, 1165 đến 1172, 3989) bị từ chối.
