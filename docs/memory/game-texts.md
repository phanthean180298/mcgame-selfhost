# Chữ trong game: chỉ tiếng Việt

Phan yêu cầu ngày 29/12/2026: không còn chữ Trung nào hiển thị trong game.

## Sửa bản dịch ở đâu

- Một chỗ duy nhất: `docs/database/translations.json` (bảng, cột, các id, `was` là chữ cũ, `text` là chữ mới).
- Sau khi sửa: `go run ./cmd/gametexts seeds` ghi vào `supabase/seeds`, `go run ./cmd/gametexts sql` in các câu cập nhật cho cơ sở dữ liệu. Máy chủ đọc chữ lúc khởi động nên cần khởi động lại.
- Giao diện web: `node tools/pack/run.mjs words` rồi `tips` trong `client-web`. Tên vật phẩm và trang bị lấy từ seeds, nên giống tên máy chủ dùng.

## Kiểm tra tự động

- `go test ./cmd/gametexts` báo lỗi khi seeds hoặc mã nguồn có chữ Trung, Nhật, Hàn, hoặc seeds khác bản dịch.
- Mỗi lần đóng gói, `tools/pack/run.mjs` quét lại `public/art` và trả mã lỗi 1 nếu còn chữ.

## Cần nhớ

- Mô tả kỹ năng và buff được máy chủ đọc để tính sát thương và hồi máu (`internal/application/combat/skill_text*.go`, `buff_text*.go`). Đổi câu chữ có thể đổi luật đánh: so kết quả đọc trước và sau khi sửa.
- Bản đồ có sẵn không được đóng gói lại nếu không ép. `maps/22.json` trong thư mục đóng gói được sửa tay một tên (id 1691, để trống); đóng gói lại từ đầu cho cùng kết quả.
- Không nên chạy cả bộ hình: nó ghi hình cũ đè lên `NPC_CRE_100013~-57.jpg` đã vẽ lại. `words` và `tips` cũng ghi lại hình này, nên đóng gói vào bản sao (`CLIENT_WEB_FILES`) rồi chép các tệp JSON.
- Giữ chữ Trung có chủ ý vì người chơi không thấy: `npc.script_off`, `npc.at`, `sceneitem_template.name`, `skill.script_req_l`, `quest_loop.script_get`, `quest_loop.script_give_up`, `maze.result_script`, và mẫu đọc chữ trong `skill_text.go`.

## Hình gốc vẽ sẵn chữ Trung

37 hình. Phan (29/12/2026): chữ Trung trong icon không cần sửa. Mẫu chữ Việt cho bảng Điểm danh và dải Trò chơi nhỏ ở `~/Documents/mcgame-art/chu-viet-trong-hinh`, chờ Phan duyệt. `fair/gems.png` cũng có chữ nhưng game không dùng (bàn cờ dùng `gemsground.webp` đã sạch chữ).

- Bảng: `events/attendance-paper.png`, `ui/original/feast.webp`, `realmlucky*.webp`, `realmauto*.webp`, `icons/ui/UI_FUNC_000039.jpg`.
- Biểu tượng `ITEM_NORMAL_`: 140041, 140065, 140066, 160049 đến 160055, 170017, 170024 đến 170027, 170063, 170079, 170082, 170084, 170100, 180014, 200115, 200871 đến 200879; `SKILL_NORMAL_100186`.
- Đã xem bằng mắt mọi biểu tượng vật phẩm, trang bị, kỹ năng, giao diện. Bản đồ và hình chuyển động chỉ quét bằng máy.
