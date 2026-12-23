# Bộ prompt đưa game lên production

Bản chép ngày 2026-12-23 từ tài liệu gốc: https://claude.ai/artifact/Q2Q5ZPfurbaJy47fs8VCtv. Khác bản gốc ở chỗ làm việc trên nhánh local, không push và không mở pull request.

Tài liệu này là mục lục của 18 prompt, xếp theo thứ tự cần làm, để đưa mã nguồn mcgame-selfhost từ bản chạy thử lên một server kinh doanh được.

## Hai việc phải chốt trước khi thu tiền

**Quyền thương mại.** “Mã nguồn mở” ở đây chỉ đúng với phần server. File `LICENSE` là Apache 2.0, nhưng `DISCLAIMER.md` ghi rõ giấy phép đó không bao gồm client, hình ảnh, âm thanh và có thể cả dữ liệu game, đồng thời ghi dự án “is not meant for commercial use”.

| Phần | Nguồn gốc theo repo | Dùng để kinh doanh |
| --- | --- | --- |
| Server Go, dashboard | Viết mới, Apache 2.0 | Được, giữ nguyên thông báo giấy phép |
| `pkg/rtmp`, `pkg/amf0` | Fork, Boost Software License 1.0 | Được, giữ nguyên thông báo giấy phép |
| `frontend/` (SWF và khoảng 9.700 file tài nguyên) | Client gốc | Chưa có quyền |
| `docs/client/` (864 file ActionScript) | Dịch ngược từ client gốc, ghi “Copyright by Funcity” | Chưa có quyền |
| `supabase/seeds/` | Có thể lấy từ dữ liệu game gốc | Chưa rõ, coi như chưa có quyền |
| `docs/flashplayer/` | Phần mềm độc quyền của Adobe | Không được phân phối |
| Tên “Vua Pháp Thuật”, “Magic Campus” | Thuộc chủ sở hữu gốc | Chưa có quyền |

Có hai đường hợp lệ: xin giấy phép từ chủ sở hữu, hoặc giữ server và thay toàn bộ tên, client, hình ảnh, âm thanh, cốt truyện, dữ liệu bằng nội dung của bạn. Prompt 2 và 12 phục vụ hai đường này.

**Giấy phép phát hành tại Việt Nam.** Game nhiều người chơi qua máy chủ thuộc loại G1. Theo Nghị định 147/2024, doanh nghiệp cần [giấy phép cung cấp dịch vụ G1](https://luatvietnam.vn/linh-vuc-khac/lam-the-nao-de-duoc-cung-cap-tro-choi-dien-tu-g1-883-99958-article.html) và quyết định phát hành cho từng game. [Hồ sơ quyết định phát hành](https://thuvienphapluat.vn/hoi-dap-phap-luat/thu-tuc-cap-quyet-dinh-phat-hanh-tro-choi-dien-tu-g1-tren-mang-138048046.html) đòi giấy tờ chứng minh quyền sở hữu trí tuệ, nên thiếu quyền thì cũng không xin được phép.

Đây là phần tổng hợp từ các trang luật, không thay cho tư vấn của luật sư. Cho đến khi hai việc trên xong, chỉ nên chạy bản thử nội bộ, không thu tiền và không mở công khai.

## Hiện trạng mã nguồn

Server build được và phần lõi MMO đã có: đăng nhập, bản đồ, chiến đấu, túi đồ, chế tạo, pet, nhiệm vụ, tổ đội, bang hội, giao dịch, cửa hàng VIP, dashboard. Kết quả này đến từ đọc mã và chạy build, vet, test; chưa chạy cả hệ thống Docker và chưa mở client.

- **Test:** 7 test đang lỗi, ở 3 gói `application/pet` (4), `handlers/auth` (1), `handlers/chat` (2). Các gói còn lại đạt.
- **Độ phủ client:** quét chuỗi lệnh gọi trong client ra 814 tên RPC, khoảng 403 đã có hàm xử lý ở server và 411 chưa có. Trong số đã có, 23 hàm trả về rỗng và 44 hàm của nhóm sự kiện chỉ trả dữ liệu khởi đầu.
- **Tài liệu cũ:** `docs/details.md` viết ngày 16/05/2026 còn ghi rune, medal, awakening, mount là chưa làm, trong khi mã đã có.

Những điểm chặn việc mở server:

| Vấn đề | Bằng chứng trong mã | Prompt |
| --- | --- | --- |
| Dashboard không kiểm tra đăng nhập: ai vào được cổng 3000 đều gửi được vật phẩm, sửa tiền, sửa cấu hình | `dashboard/middleware.ts` cho qua mọi request; `admin-session.ts` luôn trả phiên admin | 3 |
| API admin của server Go không so secret | `config.Secret` không được dùng ở đâu trong `adminhttp/` | 3 |
| Redis không mật khẩu và mở cổng 6379 ra ngoài; secret admin mặc định là `admin` | `docker/docker-compose.yml`, `docker/.env.example` | 4 |
| Seed tạo sẵn `admin1`, `admin2` với mật khẩu `123456` | `supabase/seeds/accounts.sql` | 4 |
| Không có đăng ký tài khoản; khóa đăng nhập sai chỉ có cấu hình, chưa có mã thực thi | `auth.Service.Register`, `LoginLockout()` không nơi nào gọi | 5 |
| Mật khẩu cấp hai mặc định là `123456` | `internal/domain/auth/account.go` | 5 |
| Có thể mất tới 60 giây dữ liệu khi tắt server | `centerService.Stop()` không chờ lần lưu cuối | 6 |
| Thay đổi xảy ra trong lúc lưu có thể bị mất dấu | `persistPlayerData` gọi `ClearDirty()` cho toàn bộ dữ liệu | 6 |
| Giao dịch giữa người chơi không nằm trong một transaction | `internal/application/trade/service.go`, `executeTrade` | 6 |
| Không có sổ cái tiền tệ; bảng `trade_logs`, `login_history`, `chat_logs` có nhưng server không ghi | Không có truy vấn nào trong `internal/` | 7 |
| Chưa có thanh toán; gift code tạo được trên dashboard nhưng server chưa có chỗ đổi | Không có mã tương ứng trong `internal/` | 10, 13 |
| Client chỉ chạy bằng Flash Player | README hướng dẫn mở bằng Flash Player projector | 12 |
| Metrics khai báo nhưng không được cập nhật; compose không có Prometheus, Grafana, backup | `metrics.go` chỉ được gọi để mở cổng | 15 |
| `max_connections` chỉ được ghi log, không chặn | `internal/infrastructure/rtmp/server.go` | 16 |
| Chưa có CI | Không có `.github/workflows` | 1 |

## Cách chạy

Mỗi prompt giờ là một file ngắn trong `.agents/skills/prod/prompts/`. Quy tắc chung nằm một chỗ trong skill `prod`, quy tắc về tiền và vật phẩm nằm trong skill `asset-safety`. Trong Claude Code, gõ:

```text
/prod 3
/prod next
/prod 11 boss thế giới
```

Claude chỉ đọc quy tắc chung và đúng một prompt. Trạng thái từng prompt được ghi ở `docs/memory/production-goal.md`, nên phiên sau không phải kiểm tra lại từ đầu.

| Giai đoạn | Prompt | Xong khi |
| --- | --- | --- |
| A. Nền và quyền | 1 nền và CI, 2 kiểm kê quyền | Các bước CI đạt trên máy, biết phải xin phép hoặc thay những gì |
| B. Bảo mật và dữ liệu | 3 dashboard và API admin, 4 hạ tầng và secret, 5 tài khoản, 6 toàn vẹn dữ liệu, 7 sổ cái | Người ngoài không vào được admin, tắt server không mất dữ liệu, mọi đồng tiền truy vết được |
| C. Tính năng | 8 phạm vi mở server, 9 thư, 10 gift code, xếp hạng và hỗ trợ, 11 mẫu cho tính năng lớn | Không còn nút chết trong phạm vi mở server |
| D. Client, thanh toán, tuân thủ | 12 client mới, 13 thanh toán, 14 tuân thủ | Chơi được không cần Flash, thanh toán chạy trên sandbox |
| E. Vận hành | 15 giám sát và sao lưu, 16 thử tải, 17 triển khai, 18 quyết định mở | Đã diễn tập khôi phục, đã thử tải, có quyết định |

Claude tự chạy, chỉ dừng ở chỗ ghi `GATE`: phạm vi mở server (8), đấu giá và giao dịch (11), tên game, quyền và engine (12), quyền và tài khoản sandbox (13), số người chơi và ngân sách (17).

## Nguồn

- [Mã nguồn mcgame-selfhost](https://github.com/phanthean180298/mcgame-selfhost), commit `da07d97`
- [Điều kiện cấp phép game G1](https://luatvietnam.vn/linh-vuc-khac/lam-the-nao-de-duoc-cung-cap-tro-choi-dien-tu-g1-883-99958-article.html), gồm số điện thoại xác thực và giới hạn giờ chơi (LuatVietnam)
- [Điều 43 Nghị định 147/2024](https://hethongphapluat.com/decree-no-147-2024-nd-cp-dated-november-9-2024-on-management-provision-and-use-of-internet-services-and-cyber-information/dieu-43), điều kiện cấp quyết định phát hành
- [Hồ sơ quyết định phát hành G1, Điều 44](https://thuvienphapluat.vn/hoi-dap-phap-luat/thu-tuc-cap-quyet-dinh-phat-hanh-tro-choi-dien-tu-g1-tren-mang-138048046.html) (Thư viện Pháp luật)
- [Mua bán vật phẩm ảo từ 01/7/2026](https://luatvietnam.vn/tin-van-ban-moi/tu-01-7-2026-mua-ban-vat-pham-ao-trong-game-phat-den-3-trieu-dong-186-109743-article.html), Nghị định 174/2026 và khoản 5 Điều 57 Nghị định 147/2024
- [Tổng quan Nghị định 174/2026](https://www.bakermckenzie.com/en/insights/vietnam-decree-174-strengthens-enforcement-of-existing-obligations) (Baker McKenzie), phạt tới 200 triệu đồng khi đổi vật phẩm ra tiền
