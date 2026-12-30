# Mục tiêu production và các lưu ý

Chép từ project "Selfhost Vua Pháp Thuật (Magic Campus)" trên claude.ai ngày 2026-12-23. Đây là bản chụp, không tự cập nhật theo project.

**Chuẩn bị lên online:** bắt đầu từ danh sách ghim ở đầu [kế hoạch máy chủ](../plans/2026-12-25_01_PRODUCTION_HOSTING.md).

**Host thử cho vài người, tắt nạp:** [kế hoạch 30/12](../plans/2026-12-30_01_TEST_HOST.md). Server có đường `/remote` cho client-web từ ngày này.

## Mục tiêu

Dựng server riêng của Vua Pháp Thuật (Magic Campus) và đưa lên mức vận hành kinh doanh được. Việc cần làm được chia thành 18 prompt trong 5 giai đoạn: [PRODUCTION_PROMPTS](../plans/2026-12-23_01_PRODUCTION_PROMPTS.md).

## Lưu ý chính

- **Quyền thương mại chưa xác nhận.** Mã server là Apache 2.0. `DISCLAIMER.md` loại trừ client SWF, tài nguyên, client dịch ngược, Flash Player và có thể cả seed. Trước khi thu tiền cần có giấy phép, hoặc thay toàn bộ tên, client và nội dung.
- **Chưa mở server ra internet trước khi xong prompt 3 và 4.** Tại commit `da07d97`, dashboard và API admin của server Go không kiểm tra đăng nhập.
- **7 test đang lỗi** tại commit đó: pet 4, auth 1, chat 2.
- `docs/details.md` đã cũ. Khi tài liệu khác mã, tin mã.
- Prompt 12 (client mới không cần Flash) là phần lớn nhất, nên bắt đầu ngay sau prompt 2.

Kết quả trên đến từ đọc mã và chạy build, vet, test. Chưa chạy hệ thống Docker và chưa mở client.

## Trạng thái từng prompt

Skill `prod` đọc và cập nhật bảng này. Trạng thái: chưa, một phần, xong, chờ chủ dự án.

| # | Việc | Phụ thuộc | Trạng thái | Còn lại, đã kiểm chứng bằng gì |
| --- | --- | --- | --- | --- |
| 1 | Nền, test đỏ, CI | - | xong | `make check` xanh, 90 migration và seed chạy trên database trống. CI chưa chạy trên GitHub vì chưa push |
| 2 | Kiểm kê quyền | - | xong | [Báo cáo](../research/2026-12-23_01_RIGHTS_INVENTORY_RESEARCH.md). Chưa xác nhận Funcity còn giữ quyền và ai giữ nhãn hiệu tại Việt Nam |
| 3 | Dashboard và API admin | 1 | xong | Lệnh API không phiên trả 401, sai vai trò trả 403. Đăng nhập owner bằng mã 2 lớp đã thử trên trình duyệt với Supabase thật. Chưa thử vai trò viewer trên trình duyệt |
| 4 | Hạ tầng và secret | 3 | một phần | Xong: cổng chỉ mở ở 127.0.0.1, từ chối secret mẫu, giới hạn tài nguyên, user Postgres ít quyền, lệnh tạo owner. Còn: HTTPS và `crossdomain.xml` cần tên miền |
| 5 | Tài khoản và đăng nhập | 4 | một phần | Xong và đã chạy thật: đăng ký, OTP, quên mật khẩu, khóa khi thử sai, khóa tài khoản, mật khẩu cấp 2. Còn: mật khẩu cấp 2 mặc định lại là 123456 theo ý chủ dự án (25/12/2026), xem lại trước khi mở cho người chơi thật; nhà cung cấp SMS thật, vé đăng nhập (chờ prompt 12), thử bằng client Flash |
| 6 | Toàn vẹn dữ liệu | 1 | một phần | Xong: lưu theo giao dịch, tắt server chờ lưu, trao đổi nguyên khối, mua hàng an toàn, test với `-race`. Còn: hủy trận đấu và trao đổi khi tắt, thử tắt server khi có người chơi thật, vật phẩm mới ghi trước chi phí |
| 7 | Sổ cái và nhật ký GM | 6 | xong | Trigger ghi sổ, nhật ký GM, báo cáo ngày, khôi phục vật phẩm, đã thử trên dashboard. Lý do của thay đổi lưu qua cache là `periodic` hoặc `disconnect` |
| 8 | Phạm vi mở server | 1 | xong, tạm chọn | [Bảng phạm vi](../research/2026-12-23_03_LAUNCH_SCOPE_RESEARCH.md): điều phối viên tạm chọn năm nhóm, chủ dự án có thể đổi. Xong: tắt 25 nút chưa có thật, báo tính năng chưa mở, vá cửa hàng, vá nhiệm vụ kẹt. Chưa chơi thử bằng client Flash |
| 9 | Thư | 7, 8 | xong | [mail.md](mail.md). 50 lần nhận cùng lúc chỉ trả một lần trên Postgres thật. Chưa thử bằng client Flash |
| 10 | Gift code, xếp hạng, hỗ trợ | 9 | xong | [gift-codes-ranking.md](gift-codes-ranking.md), [support.md](support.md). 60 lượt nhập cùng lúc, giới hạn 7, trả đúng 7. Khóa chat, trả lời hỗ trợ, tạo gift code đã thử trên dashboard. Chưa thử bằng client Flash |
| 11 | Tính năng lớn | 8, 9 | dừng | Boss thế giới chờ file `CallBack.as` đầy đủ. Nhiệm vụ tự động, Ma tâm, huân chương hoãn vì chưa ai dùng được, lý do ở [bảng phạm vi](../research/2026-12-23_03_LAUNCH_SCOPE_RESEARCH.md) |
| 12 | Client mới | 2 | đang làm | Nền tảng H5. Phần server đợt 1 và 2 xong ([browser-gateway.md](browser-gateway.md)); client viết ở luồng riêng |
| 13 | Thanh toán | 7 | chưa | |
| 14 | Tuân thủ | 5 | xong phần mã | [compliance.md](compliance.md), [bảng yêu cầu](../research/2026-12-23_02_VIETNAM_COMPLIANCE_RESEARCH.md). Còn: luật sư đọc bảng và bốn bản nháp; SMS thật; bật `identity_required` trước khi mở; client hiện nhãn tuổi |
| 15 | Giám sát và sao lưu | 6, 7 | gần xong | Có số đo, `/health` thật, báo lỗi, sao lưu liên tục mã hóa, đã diễn tập khôi phục (`docs/memory/monitoring.md`, `database.md`, `runbook.md`). Còn chờ chủ dự án: địa chỉ webhook, nơi chứa bản sao ngoài máy, cho phép tải Prometheus và Grafana, diễn tập trên máy trống |
| 16 | Thử tải, chống gian lận | 6, 15 | gần xong | [load-test.md](load-test.md): khoảng 1.600 người trên 2 nhân, giới hạn 1.500, 640 lệnh chịu được dữ liệu rác. Còn: kết quả chạy bền 12 giờ (bắt đầu 2026-12-23 14:10) |
| 17 | Triển khai | 4, 15, 16 | chưa | |
| 18 | Quyết định mở | tất cả | chưa | |

## Amounts sent by the client (checked 2026-12-25)

- Read by hand: trade, shop, VIP shop, mail, guild donation, blood bag, stack split, repeated use, stars, magic crystal, melting, wish draws, pet handbook, offline experience, treasure resolve. Negative, zero and far too large numbers are refused in all of them; only the guild donation had let a negative one through (395dd967).
- Repeated at once: the calls of one connection come one after another, but an account could open a second scene connection with the same character, and handlers read a balance and write it back later. The dispatcher now runs one call at a time for each character (`internal/infrastructure/rtmp/character_turns.go`). This holds within one process; split into several line servers it would need a lock in Redis or the database.

## Dựng bản khi có người thử bên ngoài (dự kiến đến 5/1/2027)

Người thử vào game qua đường hầm trên máy này. Trong thời gian đó:

- `mcgame-tester-web` và `mcgame-tester-tunnel` phải luôn chạy: không `docker compose down`, không `--remove-orphans`, không `make game down/up/reset`. Chỉ dựng và khởi động lại đúng dịch vụ đã đổi, thêm `--no-deps`.
- `make client-build` đổi ngay trang người thử đang mở. Server tương ứng phải chạy trước, rồi mới dựng client.
- Khởi động lại `mcgame-server` làm người thử bị ngắt một lúc. Gom nhiều thay đổi vào một lần, sao lưu trước.
- Sửa database cũng chạm vào dữ liệu người thử đang chơi.
