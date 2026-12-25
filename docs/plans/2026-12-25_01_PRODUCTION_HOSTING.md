# Chạy game cho người chơi thật: máy chủ, tên miền, chống DDoS

Ngày 25/12/2026. Đây là nghiên cứu và đề xuất. Chưa thuê, chưa mua, chưa đăng ký gì. Phần pháp lý và giấy phép không nằm trong tài liệu này.

Giá lấy từ trang của chính nhà cung cấp ngày 25/12/2026, chưa gồm thuế. Quy đổi theo giá bán của Vietcombank cùng ngày: 1 USD = 26.080 đ, 1 SGD = 20.270 đ. Chỗ nào ghi "ước tính" là chưa đo.

## GHIM: dùng lại khi chuẩn bị lên online

Phan quyết định ngày 25/12/2026: chưa cần thử thêm bây giờ, giữ phần này để dùng lại khi chuẩn bị mở. Mục tiêu: 3.000 người mỗi ngày, tối đa 1.000 người cùng lúc, kể cả khi tất cả dồn vào một bản đồ sự kiện.

**Đã xong**

- [x] Mỗi người chỉ nhận tối đa 60 người khác trên bản đồ đông (`rtmp.max_visible_players`, mã `cb754c35`).
- [x] Đo 1.000 và 1.200 bot đứng chung một bản đồ, đi lại và chat: vào đủ, không ai rớt. Số đo và cách chạy lại ở `docs/memory/load-test.md`.

**Còn phải làm trước khi mở, theo thứ tự**

- [ ] Viết phần nối client mới vào server (mục 3), có chuyển địa chỉ thật của người chơi.
- [ ] Phan chốt nơi thuê và tên miền. Cỡ máy cho mục tiêu trên là VPS-4, khoảng 634.000 đ mỗi tháng (mục 2). Xem lại giá vì giá lấy ngày 25/12/2026.
- [ ] Nâng các giới hạn kết nối và CPU ghi ở mục 2, rồi làm các việc bảo mật và sao lưu ở mục 8.
- [ ] Thử tải trên máy thuê thật, báo Phan lộ trình trước: 1.000 người chung một bản đồ; 1.000 người cùng đánh trùm sự kiện (chưa thử bao giờ); chạy bền 12 giờ.
- [ ] Thử bằng điện thoại thật khi bản đồ đông.
- [ ] Xem lại tốc độ đăng nhập: hiện khoảng 16 lượt mỗi giây, 1.000 người vào cùng lúc mất hơn một phút và một số người phải bấm lại.
- [ ] Chỉ khi thử thấy cần: gộp bước đi, hàng chờ vào bản đồ sự kiện.

## 1. Đề xuất

Bắt đầu bằng một máy ảo ở Singapore, đứng sau Cloudflare, chỉ phục vụ client mới (`client-web`).

| Khoản | Chọn | Mỗi tháng |
| --- | --- | --- |
| Máy chủ | OVHcloud VPS-2, Singapore: 4 nhân, 8 GB, 75 GB NVMe, 1 TB lưu lượng | S$10,88, khoảng 221.000 đ |
| Tên miền | `.com`, khoảng 11,81 USD một năm | khoảng 26.000 đ |
| DNS, HTTPS, chống DDoS | Cloudflare gói miễn phí | 0 đ |
| Kho hình và bản sao lưu | Cloudflare R2, dưới 10 GB | 0 đ |
| Báo khi máy chết | UptimeRobot gói miễn phí | 0 đ |
| **Tổng** | | **khoảng 247.000 đ (9,5 USD)**, cộng thuế nếu có |

Vì sao chọn cách này:

- Client mới dùng WebSocket trên cổng web. Cloudflare cho WebSocket ở mọi gói và chống DDoS không giới hạn dung lượng, kể cả gói miễn phí.
- Địa chỉ thật của máy chủ không lộ ra, vì máy chủ tự nối ra Cloudflare và không mở cổng nào cho người chơi.
- Từ máy này, Cloudflare nhận kết nối ở Singapore. Đặt máy chủ cũng ở Singapore thì đường đi ngắn nhất.
- Game đánh theo lượt nên độ trễ khoảng 60 ms chấp nhận được (nhận định, chưa cho người chơi thử).

**Chưa mở được ngay.** Client mới hiện nối với server qua một cầu nối chỉ chạy trên máy phát triển (mục 3). Phải viết phần này vào server trước, nên thuê máy lúc này là sớm.

## 2. Ba cỡ

| | Chơi thử | Mở lần đầu | Đông người |
| --- | --- | --- | --- |
| Cùng lúc, lúc đông nhất (ước tính) | tới 200 | 200 đến 700 | 700 đến 1.500 |
| Máy | OVH VPS-2 | OVH VPS-4 | Máy riêng OVH Advance-1, cộng VPS-2 dự phòng |
| Nhân / RAM / ổ đĩa | 4 / 8 GB / 75 GB | 8 / 24 GB / 200 GB | 6 nhân thật (12 luồng) / 32 GB / NVMe |
| Lưu lượng kèm theo | 1 TB | 3 TB | hỏi OVH: trang ghi vùng châu Á không thuộc diện miễn phí không giới hạn |
| Tiền máy | S$10,88 (221.000 đ) | S$30 (608.000 đ) | S$172,49 + S$10,88 (3.717.000 đ), thêm phí lắp đặt S$172,49 một lần |
| Cloudflare | miễn phí | miễn phí, hoặc Pro 25 USD (652.000 đ) | Pro 25 USD (652.000 đ) |
| Tên miền | 26.000 đ | 26.000 đ | 26.000 đ |
| **Tổng mỗi tháng** | **247.000 đ (9,5 USD)** | **634.000 đ (24 USD)**, có Pro 1.286.000 đ (49 USD) | **khoảng 4,4 triệu đ (169 USD)** |

Các số này từ đâu ra:

- **Đã có thử tải** ngày 23/12 ([load-test.md](../memory/load-test.md)): khoảng 1.600 người trên 2 nhân, server dùng 350 MB. Nhưng đó là nhân của máy Mac, bot chạy cùng máy, và đi qua cổng `/play`. Client mới đi đường khác, chưa đo. Nhân của máy ảo thuê thường yếu hơn và dùng chung với người khác.
- **RAM:** cả cụm lúc không có người dùng khoảng 1,1 GB. Database hiện 53 MB. Thử nghiệm trên 8 GB là đủ rộng.
- **Lưu lượng:** ước tính 3 KB mỗi giây cho mỗi người. Một người trực tuyến suốt tháng tốn khoảng 7,9 GB. Vậy 1 TB đủ cho trung bình 125 người, 3 TB cho trung bình 380 người. Tôi giả định trung bình bằng nửa lúc đông nhất.
- OVH hạ xuống 10 Mbps khi hết lưu lượng tháng. Theo ước tính trên, mức đó vẫn chở được khoảng 400 người.

Khi nào lên cỡ tiếp theo (một dấu hiệu là đủ):

- CPU trên 60% trong 30 phút giờ đông.
- RAM trên 75%.
- Dùng 70% lưu lượng khi chưa hết nửa tháng.
- 99% lệnh không còn dưới 200 ms (số có sẵn ở trang số đo của server).

Giới hạn người chơi `global_max_players` đang là 1.500. Khi mở lần đầu nên đặt 200, rồi tăng sau khi đo trên máy thật.

### Mục tiêu của Phan: 3.000 người mỗi ngày, tối đa 1.000 người cùng lúc

Phan chốt ngày 25/12/2026.

- **Máy:** OVH VPS-4 (8 nhân, 24 GB), cả gói khoảng 634.000 đ mỗi tháng. Lần đo 1.000 người dùng 0,59 nhân của máy Mac và 259 MB, nên 8 nhân ảo còn dư nhiều, kể cả khi mỗi nhân yếu hơn vài lần. Vẫn phải đo lại trên máy thuê.
- **Lưu lượng là chỗ sát nhất.** 3.000 người, mỗi người 2 giờ một ngày: khoảng 2 TB mỗi tháng. Mỗi người 3 giờ: khoảng 3 TB, vừa hết hạn mức. Hết hạn mức thì còn 10 Mbps, chỉ đủ cho khoảng 400 người cùng lúc theo mức 3 KB mỗi giây.
- **Nếu vượt 3 TB:** nén dữ liệu WebSocket trước, hoặc chuyển sang DigitalOcean 8 nhân, 16 GB: 96 USD (2.504.000 đ), kèm 6.000 GiB.
- Máy riêng khoảng 4,4 triệu đ chưa cần ở mức này.

**Nhiều kênh không làm tăng tiền máy.** Các kênh chạy chung một server và một database; thêm kênh là thêm một dòng cấu hình. Người khác kênh không thấy nhau, nên server gửi ít bước đi hơn và nhẹ hơn khi đông. Ví dụ 300 người đứng ở một bản đồ: mỗi bước gửi cho 299 người; chia 3 kênh còn 99. Chat thế giới vẫn gửi cho mọi kênh.

- Hiện có 3 kênh, mỗi kênh ghi tối đa 1.000 người. Con số này đang chỉ gửi cho client xem, chưa thấy chỗ nào trong server chặn khi đầy.
- Tiền chỉ tăng nếu mỗi kênh chạy thành một server riêng. Không nên làm lúc này: phần liên lạc giữa các server đã bị gỡ khỏi mã, nên chat, bang hội và chống đăng nhập trùng giữa các kênh sẽ phải viết lại.
- Trước khi nhận 1.000 người cùng lúc: đặt `global_max_players` 1.000, nâng `GAME_RTMP_MAX_CONNECTIONS` lên trên 1.000 (đang đúng 1.000, không còn chỗ dư), nâng mức CPU của container server (đang 2 nhân) lên 4, và thử tải tới 1.200 bot chia 3 kênh.

### Khi cả 1.000 người dồn vào một kênh sự kiện

Yêu cầu của Phan ngày 25/12/2026. Có hai trường hợp khác nhau:

- **Một kênh, nhiều bản đồ: đã đo, ổn.** Lần thử tải 1.600 người chạy trong đúng một kênh, trải trên 15 bản đồ, đông nhất khoảng 160 người một bản đồ.
- **Một kênh, một bản đồ: đã đo và đã sửa ngày 25/12/2026.** Mã cũ chỉ cho 356 trong 1.000 bot vào được. Mã mới chạy đủ 1.000 và 1.200 bot, không ai rớt, dùng 1,21 và 1,47 trong 2 nhân CPU. Số đo ở `docs/memory/load-test.md`. Bước 1 bên dưới đã xong; bước 2 đến 4 chưa làm vì chưa cần. Phần còn lại của mục này là phân tích trước khi sửa. Mỗi bước đi được gửi cho tất cả người cùng bản đồ và kênh (`SceneManager.BroadcastToScene`), không giới hạn số người nhận.

Ước tính khi 1.000 người cùng đi trên một bản đồ, mỗi giây một bước, khoảng 100 byte mỗi tin: 1 triệu tin mỗi giây, khoảng 800 Mbps, mỗi người nhận 100 KB mỗi giây. Lần đo 1.600 người chỉ khoảng 170.000 tin mỗi giây. Ngoài ra:

- Người vào bản đồ nhận danh sách đủ 1.000 người, kèm hình nhân vật và pet. Cả nghìn người vào cùng phút thì phần này rất nặng.
- Ai có mạng chậm sẽ bị server ngắt khi hàng đợi đầy (1.024 tin), rồi vào lại và làm nặng thêm.
- Điện thoại khó vẽ 1.000 nhân vật.

Máy lớn hơn không giải quyết được, vì điện thoại và mạng của người chơi cũng quá tải. Cần sửa server, theo thứ tự:

1. **Mỗi người chỉ nhận khoảng 60 người khác:** cùng nhóm trước, rồi bạn bè và bang hội, rồi người đứng gần nhất. Danh sách lúc vào bản đồ cũng theo mức này. Mọi người vẫn ở chung bản đồ, chat và sự kiện vẫn chung. Số tin còn khoảng 60.000 mỗi giây, thấp hơn mức đã đo. Con số 60 nằm trong cấu hình để chỉnh.
2. **Gộp bước đi khi đông:** bản đồ trên 150 người thì gửi vị trí mỗi 0,5 giây, chỉ lấy vị trí cuối.
3. **Hàng chờ vào bản đồ sự kiện:** cho vào khoảng 50 người mỗi giây.
4. **Dự phòng:** tách bản đồ sự kiện thành nhiều bản sao khi quá đông. Chỉ dùng nếu ba bước trên chưa đủ, vì bạn bè có thể rơi vào hai bản khác nhau.

Sau khi sửa, tiền máy giữ ở khoảng 634.000 đ (ước tính, chờ đo). Thử tải phải thêm bài: 1.000 rồi 1.200 bot trong một kênh, một bản đồ, vào trong vòng một phút, cùng đi, chat và đánh trùm.

## 3. Cổng và giao thức (đọc từ mã hôm nay)

| Cổng | Dùng cho | Ra internet? |
| --- | --- | --- |
| 80 của nginx (8888 trên máy) | Trang web, hình, WebSocket `/play`, trang tài khoản `/account/` | Có, nhưng chỉ qua Cloudflare |
| 1935 | Client Flash cũ (RTMPE, TCP thô) | Không |
| 3000 | Dashboard | Không |
| 8000 | Cổng API của Supabase | Không |
| 54323 | Supabase Studio, không có lớp đăng nhập riêng ở cổng này | Không |
| 54322, 5432, 6543 | Postgres | Không |
| 56379 | Redis | Không |
| 2112 | Số đo của server | Không |
| 8080, 8081, 8082 | API admin, tài khoản, cổng trình duyệt. Chỉ trong mạng Docker | Không |

Hiện mọi cổng chỉ mở ở `127.0.0.1`. Giữ nguyên `GAME_BIND_ADDR` và `ADMIN_BIND_ADDR`.

**Kiểm tra đăng nhập admin (kết luận cũ ngày 23/12 đã thay đổi):**

- API admin của server Go: mọi đường dẫn trừ `/health` đều đòi mã bí mật từ 16 ký tự trở lên. Thiếu mã thì không khởi động.
- Dashboard: mọi API có kiểm tra phiên, vai trò, nguồn gọi và nhịp gọi.
- Nhưng trên máy này xác thực 2 lớp đang tắt (`ADMIN_TWO_STEP=off`). Chế độ đang là `development`. Hai mục này phải đổi khi chạy thật.

**Phần còn thiếu của client mới:**

- `client-web` gọi `/remote`. Đường này chỉ có trong công cụ phát triển (`client-demo/tools/bridge`), chỉ nhận trang từ `localhost`. Server Go không có `/remote`; cổng `/play` của server dùng bộ lệnh khác.
- Khi viết cầu nối vào server, phải chuyển đúng địa chỉ mạng của từng người chơi. Nếu không, mọi người mang chung một địa chỉ: server chỉ nhận 100 kết nối mỗi địa chỉ, và một người thử sai mật khẩu có thể khóa đăng nhập của tất cả.
- nginx cũng cần đọc địa chỉ thật từ Cloudflare (`docker/nginx/rtmp.conf` đã ghi chú, chưa cấu hình).
- Mất kết nối: Cloudflare có thể ngắt WebSocket khi họ cập nhật hệ thống. Client nên tự nối lại; phần này cần kiểm tra khi làm cầu nối.
- App điện thoại (Capacitor): địa chỉ server đang lấy theo trang đang mở, nên cần thêm cấu hình địa chỉ và cho phép nguồn của app.

## 4. Chống DDoS

| Lớp | Ai lo | Che được gì |
| --- | --- | --- |
| Trang web và hình | Cloudflare, R2 | Lũ gói tin và lũ yêu cầu web. Hình không đi qua máy chủ |
| WebSocket của game | Cloudflare | Lũ kết nối và bước bắt tay. Sau khi đã kết nối, Cloudflare không xem nội dung bên trong nữa |
| Lệnh trong game | Server của mình | Đã có: 20 lệnh mỗi giây một kết nối, tin tối đa 16 KB, 100 kết nối mỗi địa chỉ, 60 giây để đăng nhập (ở cổng `/play`) |
| Dò mật khẩu | Server của mình | Đã có: khóa theo tài khoản, và theo địa chỉ với mức cao gấp 5 |
| Lỡ lộ địa chỉ máy | OVH | Chống DDoS có sẵn trong giá VPS |
| Client Flash cũ, cổng 1935 | Không có ở gói rẻ | Cloudflare chỉ nhận TCP thô về máy chủ riêng ở gói Enterprise |

Giữ kín địa chỉ máy chủ:

1. Dùng Cloudflare Tunnel: máy chủ tự nối ra, không cần mở cổng web.
2. Tường lửa chặn mọi kết nối vào, trừ SSH bằng khóa.
3. Không trỏ tên miền nào thẳng vào máy chủ, kể cả tên phụ cho email hay quản trị.
4. Đã lỡ lộ thì đổi địa chỉ mới. Bản ghi DNS cũ vẫn bị người khác lưu lại.

Nên thêm: một luật giới hạn nhịp của Cloudflare cho đăng ký và đăng nhập (gói miễn phí có đúng 1 luật, tính theo 10 giây), và Turnstile ở trang đăng ký.

**Hình phải để ở R2, không để trên máy chủ.** Điều khoản Cloudflare cho phép họ hạn chế tài khoản không phải Enterprise nếu dùng CDN để phát phần lớn là hình hoặc file lớn mà không qua dịch vụ trả tiền như R2.

- Bộ hình hiện 1,1 GB, 6700 file. R2 miễn phí 10 GB, 10 triệu lượt đọc mỗi tháng, và không tính tiền tải ra.
- Hình tăng lên 30 GB vẫn chỉ khoảng 0,37 USD mỗi tháng (giá mới từ 1/1/2027: 0,0185 USD một GB).

## 5. Việt Nam hay Singapore

Đo từ máy này ngày 25/12, một đường mạng, 4 lần mỗi nơi. Nhà mạng khác có thể khác.

| Nơi | Độ trễ trung bình |
| --- | --- |
| Vietnix (Việt Nam) | 28 ms |
| BizFly (Việt Nam) | 37 ms (dao động 6 đến 92) |
| Singapore (hai trung tâm khác nhau) | 56 và 57 ms |
| Cloudflare, vào ở Singapore | 66 ms (dao động 41 đến 112) |
| Tokyo | 92 ms |

| Lựa chọn, cỡ 4 nhân 8 GB | Mỗi tháng | Chống DDoS | Trả tiền |
| --- | --- | --- | --- |
| **OVH VPS-2, Singapore** | S$10,88 (221.000 đ), 1 TB | Có sẵn | Thẻ quốc tế hoặc PayPal |
| DigitalOcean | 48 USD (1.252.000 đ), 5.000 GiB | Không thấy ghi ở trang giá | Chưa kiểm tra |
| Vietnix NVMe 4 | 920.000 đ, thêm tường lửa chống DDoS từ 700.000 đ, tổng 1.620.000 đ | Mua thêm, 300 Mbps ở gói đầu | Chưa kiểm tra |
| BizFly VPS gói 8 | 460.000 đ, không tính lưu lượng | Không thấy ghi ở trang giá | Chưa kiểm tra |
| GreenNode 4x8 | 953.568 đ, chưa thấy giá ổ đĩa và mạng | Không thấy ghi ở trang giá | Chưa kiểm tra |

- **Đặt ở Việt Nam sau Cloudflare thì không lợi:** nếu Cloudflare nhận khách ở Singapore, dữ liệu đi Việt Nam, Singapore, rồi quay về Việt Nam. Chiều ra quốc tế của Vietnix cũng chỉ 50 Mbps ở cỡ này.
- **Đặt ở Việt Nam không qua Cloudflare** cho độ trễ thấp nhất. Khi đó cần tường lửa của nhà cung cấp, và cách này bảo vệ được cả cổng 1935. Đây là phương án dự phòng nếu người chơi than lag.
- **Hong Kong:** chưa đo và chưa lấy giá. Tôi không chọn vì điểm vào Cloudflare đo được là Singapore.
- Vultr chặn đọc tự động nên không có giá từ trang gốc.

## 6. Tên miền

| | `.com` | `.vn` |
| --- | --- | --- |
| Năm đầu | 11,81 USD (308.000 đ) ở Porkbun | 558.000 đ ở Mắt Bão (đang giảm) |
| Các năm sau | 11,81 USD (308.000 đ) | 458.000 đ |

- Chọn `.com` để bắt đầu: rẻ hơn. Mua thêm `.vn` cùng tên khi đã chốt tên game.
- Giá khuyến mãi năm đầu ở các nhà bán trong nước thấp hơn nhiều. Hãy nhìn giá gia hạn.
- Mua ở đâu cũng được, rồi chuyển DNS về Cloudflare (miễn phí).
- Bật khóa chuyển nhượng, tự gia hạn và xác thực 2 lớp. Mất tên miền là mất cả game và app.
- Tên miền phải do tài khoản của Phan đứng tên.

## 7. Sao lưu, theo dõi, cập nhật, quyền

**Sao lưu.** Đã có sao lưu liên tục, mã hóa, chậm khoảng 2 phút, giữ 14 ngày, đã diễn tập khôi phục. Còn thiếu:

- Bản sao vẫn nằm cùng máy. Cần chép sang R2 mỗi 5 phút bằng khóa chỉ dùng cho kho đó, và mỗi tuần kéo một bản về máy của Phan.
- Cất `docker/backup-private.key`, `GAME_IDENTITY_KEY` và `docker/.env` ở hai nơi ngoài máy chủ. Mất khóa sao lưu thì bản sao vô dụng.
- Chưa từng khôi phục trên một máy trống. Phải làm một lần trước khi mở.

**Theo dõi.** Bộ cảnh báo có sẵn, chưa có địa chỉ nhận tin (`ALERT_WEBHOOK_URL`). Nó chạy cùng máy nên không báo được khi cả máy chết; UptimeRobot lo phần đó.

**Cập nhật không mất dữ liệu.**

1. Thử trên máy phát triển, chạy `make check`.
2. Báo trước trong game, tắt đăng nhập.
3. Sao lưu, rồi thử bản sao bằng `make game verify`.
4. `make game up`: áp migration, dựng lại phần thay đổi. Server có 45 giây để lưu mọi người trước khi tắt.
5. Xem `/health`, đăng nhập thử, mở lại.

Người chơi bị ngắt trong lúc khởi động lại. Không bao giờ chạy `make game reset` hoặc chạy lại `make game setup` khi máy thật đã có dữ liệu, vì chúng xóa database. Khi việc lưu đang lỗi thì không khởi động lại.

**Quyền.** Phan giữ tài khoản chủ ở OVH, Cloudflare và nơi bán tên miền, đều bật 2 lớp. Người khác dùng tài khoản riêng, SSH bằng khóa riêng, và vai trò thấp nhất đủ dùng trong dashboard. Dashboard và Studio chỉ mở qua đường hầm SSH.

## 8. Thứ tự việc trước khi mở

Làm trước, chưa tốn tiền:

1. Viết cầu nối `/remote` vào server Go, có địa chỉ thật của người chơi, giới hạn kết nối và kiểm tra nguồn.
2. Đóng gói bản chạy thật của `client-web`: nginx phát trang, hình lấy từ địa chỉ R2, địa chỉ server đặt được trong cấu hình.
3. Cấu hình nginx đọc địa chỉ thật từ Cloudflare.
4. Thêm bước chép bản sao lưu ra ngoài.
   Cùng đợt này: giới hạn số người mỗi người chơi nhận được trên một bản đồ đông (mục 2).

Phan cần làm:

5. Chốt tên, mua tên miền, mở tài khoản Cloudflare và OVH, thuê VPS-2.
6. Tạo nơi nhận cảnh báo (nhóm Telegram hoặc Discord).

Dựng máy:

7. Cài Docker, tường lửa, Tunnel. Dùng khóa bí mật mới, không chép `docker/.env` từ máy này.
8. Đặt `GAME_SERVER_ENVIRONMENT=production`, `GAME_LOG_LEVEL=info`, `ADMIN_TWO_STEP=on`, `global_max_players` 200.
9. Xem lại mật khẩu cấp 2 mặc định 123456, và chọn nhà cung cấp SMS nếu mở trang đăng ký. Bộ gửi SMS giả bị từ chối ở chế độ production.
10. Quét cổng từ bên ngoài: chỉ SSH được trả lời.
11. Khôi phục một bản sao lưu trên máy trống.
12. Chạy thử tải (dưới đây), rồi mời 20 đến 50 người chơi thử một tuần.

## 9. Kế hoạch thử tải (chưa chạy, chờ Phan đồng ý)

Mục đích: biết máy thuê chịu bao nhiêu người và mỗi người tốn bao nhiêu lưu lượng. Hai số này đang là ước tính.

- **Khi nào:** sau bước 7, trên chính VPS-2, trước khi có người chơi thật.
- **Cách làm:** dùng bộ `docker/loadtest` có sẵn, chạy tách khỏi game thật. Bot chỉ chịu nối vào chính máy đó, nên chạy ngay trên VPS. Bot tranh CPU với server, nên kết quả thấp hơn thực tế một chút.
- **Bài đông nhất:** toàn bộ bot trong một kênh, một bản đồ (mục 2).
- **Các mức:** 100, 200, 400, 800, 1.200 bot, mỗi mức 3 phút (từ 800 trở lên chạy trên VPS-4). Dừng khi 99% lệnh vượt 200 ms hoặc có người bị rớt.
- **Ghi lại:** CPU, RAM, độ trễ, số byte mỗi bot.
- **Cần sửa trước:** bot phải đi được qua `/remote`, vì hiện chỉ đo `/play`.
- **Còn nợ:** lần chạy bền 12 giờ ngày 23/12 dừng sau 2 giờ.

## Nguồn (đọc ngày 25/12/2026)

- OVH: [VPS](https://www.ovhcloud.com/en-sg/vps/) (hạn mức lưu lượng châu Á ở chú thích cuối trang), [máy riêng Singapore](https://www.ovhcloud.com/en-sg/bare-metal/dedicated-server-singapore/), [cách trả tiền](https://docs.ovhcloud.com/en/guides/account-and-service-management/managing-billing-payments-and-services/manage-payment-methods)
- Cloudflare: [các gói](https://www.cloudflare.com/plans/), [WebSocket](https://developers.cloudflare.com/network/websockets/), [chống DDoS](https://developers.cloudflare.com/ddos-protection/), [TCP thô theo gói](https://developers.cloudflare.com/spectrum/protocols-per-plan/), [giới hạn nhịp](https://developers.cloudflare.com/waf/rate-limiting-rules/), [Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/), [Turnstile](https://www.cloudflare.com/products/turnstile/), [giá R2](https://developers.cloudflare.com/r2/pricing/), [điều khoản CDN](https://www.cloudflare.com/service-specific-terms-application-services/)
- [DigitalOcean](https://www.digitalocean.com/pricing/droplets), [Vietnix VPS](https://vietnix.vn/vps/), [Vietnix chống DDoS](https://vietnix.vn/firewall-anti-ddos/), [BizFly VPS](https://bizflycloud.vn/cloud-vps), [GreenNode](https://greennode.ai/pricing)
- Tên miền: [Porkbun](https://porkbun.com/products/domains), [Mắt Bão](https://www.matbao.net/ten-mien/bang-gia-ten-mien)
- [UptimeRobot](https://uptimerobot.com/pricing/), [tỷ giá Vietcombank](https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx)
