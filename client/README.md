# Client H5 (bản thử cũ)

> Đây không phải bản chơi chính. Bản chơi chính là [`client-web/`](../client-web/), cách mở ở mục "Play the game" trong [README](../README.md).

Client trình duyệt viết mới, chỉ dựa trên [tài liệu giao thức](../docs/protocol/README.md). Phần đầu tiên: kết nối,
đăng nhập, chọn và tạo nhân vật, vào bản đồ, đi lại, qua cổng, thấy người khác, tự nối lại khi mất mạng.
Phần hai: chat, trận đánh một người, phần thưởng, túi đồ, về nơi an toàn.

## Luật

- Người hoặc phiên AI viết client không mở `docs/client`, `docs/memory`, `docs/research`, `frontend/`, `internal/` hay hình của game gốc.
- Mọi hình, chữ, tên nằm trong `content/base/`. Mỗi tệp phải có người làm, ngày, giấy phép trong `credits.json`; thiếu thì không build được.
- Không dùng tên game gốc. Bước build cũng kiểm tra điều này trong gói nội dung.
- Mật khẩu chỉ giữ trong bộ nhớ của trang, không ghi xuống máy.

## Chạy

Cần server của `make game up` đang chạy, rồi trong thư mục này:

| Lệnh | Việc |
| --- | --- |
| `pnpm install` | Cài gói, một lần |
| `pnpm dev` | Mở tại http://127.0.0.1:5173 |
| `pnpm test` | Test nhanh với server giả |
| `pnpm e2e` | Chạy trên Chrome với server thật, bằng `client1`, `client2`, `client3`. Không dùng `admin1`, `admin2`. Thêm `E2E_CHILD=1` để thử giới hạn giờ chơi của người dưới 18 (cần Docker, khoảng 3 phút) |
| `VITE_PLAY_URL=wss://… pnpm build` | Đóng gói vào `dist/`. Địa chỉ ngoài máy này phải là `wss://` |

## Cấu trúc

| Thư mục | Việc |
| --- | --- |
| `src/net` | Một kết nối: gửi yêu cầu, ghép trả lời, giữ kết nối sống |
| `src/session` | Từ đăng nhập tới lúc vào bản đồ, và tự nối lại |
| `src/play` | Những gì của một nhân vật khi đang chơi: chỉ số, chat, túi, chiêu; sống qua cả lúc đổi bản đồ và mất mạng |
| `src/battle` | Một trận đánh: nhận lệnh, chiếu từng bước của mỗi hiệp |
| `src/world` | Bản đồ, đi lại, máy quay. Chỉ `pixiView.ts` được dùng PixiJS; đổi engine là viết lại tệp này theo `view.ts` |
| `src/ui` | Các màn hình bằng HTML |
| `src/content` | Đọc gói nội dung |
| `content/base` | Gói nội dung tạm. Gói khác: đặt cạnh nó rồi build với `CONTENT_PACK=<tên>` |

Tên bản đồ theo mã số nằm ở `maps` trong `pack.json`; chưa có tên thì hiện "Vùng đất số N".
Tương tự với quái (`monsters`), chiêu (`skills`) và vật phẩm (`items`, chia theo loại).
