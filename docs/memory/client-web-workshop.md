# Xưởng trang bị trong client mới (bảng "Tạo")

Mở bằng nút "Chế tạo" ở menu phải. Bố cục theo bảng gốc `EquiptFuncPanel` và `EquipFunc`. Quy tắc của server: [equipment-modifications.md](equipment-modifications.md), bảng nút và lệnh: [crafting-panel-client.md](crafting-panel-client.md).

## File

| File | Việc |
|---|---|
| `tools/pack/gear.ts` | Ghi `data/workshop.json`: công thức, ngọc cấp sau, số lỗ, hướng dẫn. Chạy riêng: `pnpm pictures gear` |
| `src/game/workshop.ts` | Quy tắc hiển thị (tỷ lệ, món nào đặt được) và các lệnh |
| `src/ui/bench.ts` | Phần dùng chung: ô đặt đồ, danh sách chọn, hỏi lại, một việc mỗi lần |
| `src/ui/workshopPanel.ts` | Cửa sổ và các tab |
| `src/ui/workshopParts.ts` | Danh sách việc bên trái, thăng tinh: dùng chung cho Cải tạo và T.bị pet |
| `src/game/workshopPet.ts`, `src/ui/workshopPet.ts` | Giá, lệnh và trang T.bị pet |
| `src/game/workshopMagic.ts`, `src/ui/workshopMagic.ts`, `workshopRefine.ts` | Giá, điều kiện, lệnh và trang Thần khí; tẩy luyện ở file riêng |
| `src/game/workshopWing.ts`, `src/ui/workshopWing.ts`, `workshopFeather.ts` | Giá, điều kiện, lệnh và trang Cánh; lông vũ ở file riêng |
| `src/game/workshopRefit.ts`, `src/ui/workshopRefit.ts`, `workshopSublime.ts` | Các việc Cải tạo còn lại; thăng hoa và đổi khắc chế dùng chung cho người và pet |
| `src/ui/workshopMake.ts`, `workshopMix.ts`, `workshopGear.ts` | Chế đồ; hợp nguyên liệu và thăng ngọc; cải tạo |

## Đã có

Chế đồ, hợp nguyên liệu, thăng bảo thạch, đục lỗ, thăng tinh, khảm và tháo ngọc, đổi linh hồn, thăng cấp, đổi chất lượng, chữ ký, đổi nguyên tố, đổi khóa, phân giải, thăng hoa, đổi khắc chế.

T.bị pet: thăng tinh, thăng cấp, đổi màu, đổi khóa, tái thiết lập thuộc tính, thăng hoa, đổi khắc chế.

Thần khí: thăng cấp, phân giải (cả túi thần khí phụ), sửa chữa, tẩy luyện, tái thiết kỹ năng, chuyển thuộc tính, tái lập thuộc tính, tăng vòng.

Cánh (bản gốc là cửa sổ riêng `WingFuncPanel`, ở đây là tab cuối): dung hợp thường và cao cấp, tái thiết lập thuộc tính, đổi khóa, đục lỗ, thăng tinh, thăng cấp lông vũ, khảm và bỏ lông vũ, dung hợp lông vũ.

Kỹ năng sống (nút "Sản xuất" ở menu phải, `src/game/lifeSkill.ts`, `src/ui/lifePanel.ts`): nấu ăn và chế thuốc, cấp 1 đến 7, làm một hoặc làm hết. Công thức cấp 8 không có nguyên liệu trong dữ liệu, bản gốc cũng không hiện.

## Chưa có

Thăng cấp cánh (Linh Vũ, đổi hình dạng): server cũng chưa có `newWingAdvanced`, `changeWingRes`, `buyCritItem`. Mục này hiện mờ và báo "chưa có trong bản mới".

## Cần nhớ

- Đặt đồ bằng cách bấm ô rồi chọn trong danh sách, không kéo thả, để dùng được trên điện thoại.
- `jewelSet` trả một số và `jewelDel` trả đúng/sai, nên client đọc lại `getJewelData` để biết kết quả.
- Nút "Tháo hết" (Phan yêu cầu 30/12, bản gốc không có) gọi `jewelDelAll`, cần máy chủ có lệnh này. Cửa sổ ấn thạch không có nút này.
- Server bỏ qua cùng một lệnh gửi lại trong khoảng 1,1 giây. `Workshop.ask` tự chờ 1,2 giây.
- Nguyên liệu và Kim Cương dùng chung một mã cho mọi cấp; màu của món đồ là cấp (màu 0 là cấp 1). Túi đồ cũng hiện cấp từ nay.
- Tỷ lệ hợp nguyên liệu lên cấp 6 trên bảng chưa cộng phần thưởng VIP; server tự cộng.

- Giá của T.bị pet trong `workshopPet.ts` chép từ `internal/application/item/pet_equipment.go`; đổi một bên thì đổi cả hai.
- Đồ đang mặc và đồ pet đang đeo làm được mọi việc ngay tại chỗ (Phan yêu cầu 29/12; ô của bản gốc chỉ nhận đồ kéo từ túi). `isAtHand` trong `src/game/workshop.ts` chọn đồ, túi bên phải xếp chúng lên đầu với chữ "Mặc".
- Ngoại lệ: phân giải trang bị (mất hẳn món đồ) và cánh phụ khi dung hợp vẫn phải nằm trong túi.
- Sau mỗi việc server gọi `refreshWearer` (`handlers/item/gear.go`): chỉ số người hoặc pet được tính lại từ đầu từ các món đang mặc, không cộng dồn. Kiểm tra: `worn_gear_test.go`.
- Chỉ số mới gửi bằng `onUPP` với khóa `property`. `onInitViewProp` không client nào nghe (bản gốc chỉ dùng tên này cho câu trả lời của một lệnh hỏi), nên trước 29/12 rèn đồ đang mặc, danh hiệu, ấn, thú cưỡi, thức tỉnh... xong bảng không đổi cho đến khi mặc lại đồ.
- Thăng cấp đồ đang mặc, đồ pet, hoặc dung hợp cánh đang mặc bị từ chối trước khi thu phí nếu người hay pet chưa mặc được món mới.

- Giá thần tu, giới hạn vòng và màu dòng tẩy luyện trong `src/game/workshopMagic.ts` chép từ `internal/domain/magicweapon` và `internal/application/magicweapon`; bảng Pha Lê lấy từ `TBL_ARTIFACT`.
- Tái lập thuộc tính và tẩy hàng loạt trả kết quả bằng lệnh gọi riêng của server, nên dùng `Session.askFor`.
- Phân giải và chuyển thuộc tính cần mật khẩu cấp 2 (`Bench.askSecond`).

- Số của cánh trong `src/game/workshopWing.ts` chép từ `internal/application/item/wing.go`, `feather.go` và `refine.go`. Lỗ lẻ dành cho nhân vật, lỗ chẵn cho pet.
- `wingJoin` chỉ trả đúng/sai: nếu sai mà cánh phụ còn đủ thì là server từ chối, nếu cánh phụ mất thì là dung hợp thất bại.
- `newCook` và `newMedicine` trả `true` hoặc `null`, client đọc cả hai thành rỗng. Thành công được nhận ra nhờ `onUpdateLifeDex` mà server gửi trước câu trả lời.
- Nguyên liệu khóa làm thành phẩm khóa. "Tự đặt" chỉ lấy ô không khóa khi cả ba nguyên liệu đều có ô không khóa.
- Giá và điều kiện trong `src/game/workshopRefit.ts` chép từ `internal/application/item/refine.go`, `sublimation.go` và các handler `change_*.go`, `resolve.go`. Vật liệu cấp 4 chỉ dùng để thăng cấp đồ tím; cấp 6 cần trang bị (bản sau khi thăng) từ cấp 61.
- Đổi chất lượng, nguyên tố, khóa: server thu phí ngay khi quay, người chơi chỉ chọn nhận hay bỏ kết quả.
- Thăng hoa: thiếu Bụi Vô Hạn thì không mua tự động vì chưa biết giá gốc. Đổi khắc chế: thiếu Bụi Ma Pháp thì hỏi trước rồi trả 5 vàng qua `onValidateRestrain`.

## Kiểm tra

Test nhỏ `tests/workshop.test.ts`, `tests/workshopPet.test.ts`, `tests/workshopMagic.test.ts`, `tests/workshopWing.test.ts`, `tests/workshopRefit.test.ts` và xem hình bảng với dữ liệu giả, máy tính và điện thoại. Chưa thử với server trong game.

## Materials that lie ready (29 Dec 2026)

Where only one kind of thing will do, it lies in its place by itself: `readyOf` takes the lowest level that will do, and of that the locked pile. This covers the diamond for holes, the materials of a recipe (`fill` when it is chosen, and again after making), the materials of a dish or medicine that is known, and in the training window the pills for "Phục Sinh" (1870) and "Tẩy Điểm" (1526).

Left to the player, because the choice changes the result: gems for the holes, what to mix or grow, the star pill of a pet, the pill for aptitudes, skill books, and blessings or lucky stones that are optional.

## Tỉ lệ thành công (rà 29/12)

- Luyện pet: tỉ lệ luôn hiện ở Cường Hóa, Dung Hợp, Ảo Hóa; kết quả báo bằng dòng thông báo, không đè lên tỉ lệ. Buff 3262 dùng bảng sao tốt hơn.
- VIP (`TBL_PM_RIGHT`): ghép nguyên liệu cấp 6 và cánh tím cộng 1 đến 6 điểm từ VIP 4; dung hợp pet tím cộng từ VIP 3.
- Hồn Khí: buff 3264 cộng 10 điểm (`deco_luck.go`), client hiện "+10%" cạnh tỉ lệ như bản gốc.
- Bản gốc không hiện tỉ lệ ở: thú cưỡi (chỉ có điểm may mắn), tinh linh, Tụ Linh Bảo Thạch, tiến hóa pet. Giữ như vậy.
- Thức Tỉnh (`AwakenPanel`) và trang Vũ Hóa của `PetEvolutionPanel` có trong client mới từ 29/12/2026, cả hai hiện dòng tỉ lệ như bản gốc.
