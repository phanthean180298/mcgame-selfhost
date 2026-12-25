# Trang quản trị: hiện trạng và 7 prompt

Ngày 25/12/2026. Bản nghiên cứu, Phan đã duyệt cùng ngày. Tiến độ từng prompt ghi ở mục 6.

Cách kiểm tra: đọc mã nhánh `dev`, đọc database đang chạy, đo dung lượng thật. Chưa bấm thử từng trang trên trình duyệt. Chỗ ghi "ước tính" là chưa đo.

## 1. Phan đã chốt (25/12/2026)

| # | Việc | Quyết định |
| --- | --- | --- |
| 1 | Quà mốc | Tính theo **số coin đã đổi ra vàng**. Nạp mà chưa đổi thì chưa tính mốc |
| 2 | Donate | Là điểm riêng, tiêu ở **trang riêng trong shop**, giống điểm thưởng ngày xưa. Không đổi ra coin hay vàng |
| 3 | Treo máy | Là dùng công cụ ngoài hoặc chạy nhiều acc cùng lúc. Nút Auto của game được phép. Phát hiện được auto click hay AI thì càng tốt, nhưng không được tốn nhiều tài nguyên |
| 4 | Bản sao lưu 2 giờ | Xóa khi hết ngày hôm sau |
| 5 | Tỉ lệ | 1 triệu đồng = 1.000 donate và 10.000 coin; 10.000 coin = 100.000 vàng |

Ba loại tiền: **donate** mua ở shop donate; **coin** chỉ để đổi ra vàng và quyết định quà mốc; **vàng** là tiền trong game.

Phan cần tự điền sau, vì không có số gốc: các mốc và quà của từng mốc, hàng và giá shop donate, ruột và tỉ lệ của các túi quà.

## 2. Hiện trạng

| Mục Phan muốn | Hiện có | Còn thiếu hoặc sai |
| --- | --- | --- |
| Sao lưu 2 giờ | Sao lưu liên tục cả server, về được từng phút trong 14 ngày | Không cứu được riêng một người; chỉ chạy bằng lệnh, không có trên trang |
| Sự kiện, lịch | Trang Activities bật tắt được 84 biểu tượng | Tắt chỉ **ẩn nút**, server không chặn. Giờ mở nằm cứng trong mã. Trang Events là **trang giả**: bấm lưu báo thành công nhưng không lưu gì |
| Túi quà | Có trang Box Items | Trang chỉ đọc bảng `data_tbl_item_award`, bảng này có **0 dòng**. Ruột túi đang chạy thật nằm trong mã server (`stated_bags_data.go`, `stated_gift_bags_data.go` và các file `effect_*`), nên trang không thấy. Túi thiếu ruột: `docs/memory/bags-without-contents.md` |
| Item | Tìm, xem, gửi cho người chơi | Không sửa được thông tin item |
| Shop | 2.543 món trong database | Không có trang nào |
| Tỉ lệ | Sửa được đồ rơi của quái (1.669 dòng) và của boss; có hệ số kinh nghiệm, đồ rơi, vàng | Bảng đồ rơi của boss có 0 dòng |
| Người chơi | Đầy đủ nhất: xem, sửa, khóa, cấm chat, lịch sử, khôi phục một món đã mất | Chưa xem theo tài khoản, chưa thấy IP |
| IP | Có lưu IP mỗi lần đăng nhập | **IP lưu sai**: cả 12 tài khoản từng đăng nhập đều mang địa chỉ nội bộ `172.18.0.1` |
| Treo máy | Không có | Làm mới |
| Thư tự động | Có gửi thư hệ thống bằng tay, mỗi người đúng một lần | Chưa tự gửi theo cảnh báo |
| Thông báo | Có thông báo lúc đăng nhập | Phát thông báo toàn server **không chạy**: trang gọi `/api/admin/chat`, server không có đường này. Chưa hẹn giờ được |
| Bảng xếp hạng | Game có 4 bảng, làm mới 10 phút một lần | Không có trang quản lý |
| Donate, coin, mốc, shop donate | Không có. Nút "Nạp" trong game chưa làm gì | Làm mới |
| Nội dung trang chủ | Không có | Làm chỗ nhập sẵn |

**Đăng nhập trang quản trị:** kết luận ngày 23/12 (không kiểm tra đăng nhập) không còn đúng. Hiện mọi API của trang đều kiểm tra phiên, vai trò và ghi nhật ký; API của server đòi mã bí mật. Còn một lỗ: xác thực 2 lớp đang **tắt** trên máy này (`ADMIN_TWO_STEP=off`). Chấp nhận được khi thử, nhưng phải bật trước khi cộng donate thật.

**Trang giả khác:** `/dashboard/server` và `/dashboard/actions` không nằm trong menu, nhưng gõ địa chỉ vẫn vào được. Các nút khóa, đền bù, khởi động lại dùng ở đó chỉ hiện chữ "thành công".

## 3. Sao lưu 2 giờ: chọn cách nào

| | Cả server mỗi 2 giờ | Từng nhân vật mỗi 2 giờ (đề xuất) |
| --- | --- | --- |
| Dùng khi | Hỏng cả database | Một người mất đồ, bị hack, lỗi |
| Khi khôi phục | **Mọi người** mất tiến độ | Chỉ một người thay đổi |
| Tình trạng | Bản liên tục đã có làm tốt hơn: từng phút, giữ 14 ngày | Chưa có |

Đề xuất: giữ bản liên tục cho cả server, làm thêm bản 2 giờ cho từng nhân vật.

**Dung lượng.** Đã đo 3 nhân vật có nhiều đồ và pet: khoảng 110 đến 145 KB, nén còn 15 đến 18 KB. Lấy 18 KB:

| Trường hợp | Mỗi ngày |
| --- | --- |
| Ước tính thực tế: 3.000 người, mỗi người có thay đổi ở 2 lượt chụp | khoảng 110 MB |
| Nặng nhất: 5.000 người đều có thay đổi ở cả 12 lượt | khoảng 1,1 GB |

Giữ tối đa 2 ngày nên nặng nhất khoảng 2,2 GB. Máy thuê đề xuất trong [kế hoạch máy chủ](2026-12-25_01_PRODUCTION_HOSTING.md) có ổ 200 GB, nên **không phát sinh tiền thuê**. Chi phí thật là tải của database lúc chụp, sẽ đo trong prompt 2.

Hai điều cần biết:

- **Sao lưu liên tục từng ngắt quãng:** nhật ký có 255 lượt lỗi đêm 24 rạng sáng 25/12, sau đó tự chạy lại. Prompt 2 tìm nguyên nhân.
- **Ổ đĩa máy Mac còn 11 GB (đầy 98%).** Thư mục sao lưu chỉ chiếm 527 MB.

## 4. Donate: cách tính

| Nạp | Donate | Coin | Đổi hết ra vàng |
| --- | --- | --- | --- |
| 1.000 đ | 1 | 10 | 100 |
| 100.000 đ | 100 | 1.000 | 10.000 |
| 1.000.000 đ | 1.000 | 10.000 | 100.000 |

- Tỉ lệ 1 coin = 10 vàng đúng với bản gốc (`Language.as`, `EXCHANGEPANEL_S[0]`: "1:10").
- Bản gốc còn tặng điểm thưởng khi đổi, điểm đó đổi ra kim phiếu. Phan không nhắc nên prompt **không làm**, chỉ ghi lại.
- **So với giá trong game** (Phan đã xem và giữ tỉ lệ): thẻ VIP 30 ngày giá 688 vàng, tức khoảng 6.900 đ; thẻ 180 ngày giá 2.888 vàng, khoảng 28.900 đ.
- Client đang ghi chữ "Vcoin" cho vàng ở shop lớn. Khi có coin, hai tên này dễ lẫn, nên prompt 3 đổi nhãn đó thành "Vàng".
- Quyền thương mại và giấy phép vẫn chưa xác nhận. Phần này làm và thử với tài khoản thử, có công tắc, mặc định tắt. Đặt tên "donate" không chắc tránh được quy định về nạp tiền; cần hỏi luật sư.

## 5. Quy tắc chung cho cả 7 prompt

```text
Đọc CLAUDE.md, docs/memory/dashboard.md và phần liên quan trong docs/plans/2026-12-25_02_ADMIN_DASHBOARD_PROMPTS.md.
- Trả lời Phan bằng tiếng Việt. Chữ trên trang quản trị cũng bằng tiếng Việt.
- Mã đúng hơn tài liệu: xác nhận từng lỗi ở file:dòng trước khi sửa.
- Nhánh dev, không push. Commit theo từng file cụ thể, không ghi Claude.
- Server game do luồng "Hoàn thiện game và sửa lỗi" build và khởi động lại. Báo luồng đó trước khi sửa mã server.
- Sao lưu database trước mọi thay đổi. Migration theo quy trình trong CLAUDE.md. Không bao giờ chạy make game reset.
- Không pnpm install hay tạo node_modules trong thư mục dự án.
- Mọi API mới đi qua withAdmin, đúng vai trò, có nhật ký. Việc cho tiền hoặc đồ phải có lý do.
- Không có nút nào báo thành công khi server chưa xác nhận.
- Không tự bịa số. Thiếu số gốc thì để trống và ghi vào danh sách chờ Phan.
- Viết test trước. Trước khi thử trong game, báo Phan các bước; chỉ dùng nhân vật thử, không dùng admin1, peak1.
- Xong thì cập nhật docs/memory và báo: kết quả, đã kiểm chứng bằng gì, còn lại gì.
```

## 6. Bảy prompt

**Tiến độ:** prompt 1 và 2 xong ngày 25/12/2026 (phần server của prompt 2 chạy từ lần build kế tiếp; xem `docs/memory/character-snapshots.md`). Prompt 3 xong phần database, server và trang quản trị ngày 25/12/2026, công tắc tắt; cửa sổ trong game do luồng game làm (`docs/memory/donate.md`). Prompt 4 xong ngày 25/12/2026, chạy trong game từ lần build server kế tiếp (`docs/memory/events-schedule.md`). Prompt 6 mục 0 đến 3 và phần hoàn lại của mục 6 xong ngày 26/12/2026, làm trước prompt 5 theo yêu cầu của Phan (Phan cho chuyển ruột túi từ mã vào database; `docs/memory/bags-without-contents.md`). Phần shop và tỉ lệ của prompt 6 xong ngày 26/12/2026, chạy trong game từ lần build server kế tiếp (`docs/memory/shop-system.md`, `docs/memory/dashboard.md`); chờ Phan chọn tỉ lệ nào trong mã cần sửa được. Còn prompt 5 và 7. Prompt 5 xong phần mã, database và trang quản trị ngày 26/12/2026 (`docs/memory/watch.md`); chạy từ lần build server kế tiếp; chưa đo với 1.000 bot, chưa thử nút Auto trong game, đường `/remote` chưa có trong server Go. Prompt 7 xong phần mã, database và trang quản trị ngày 26/12/2026 (`docs/memory/news-accounts-site.md`); chạy từ lần build server kế tiếp.

Chạy theo thứ tự. Prompt 1 làm trước vì các trang giả dễ gây hiểu nhầm; prompt 2 trước prompt 3 để có đường lùi khi đụng tới tiền.

### Prompt 1. Dọn nền trang quản trị

```text
Làm cho trang quản trị chỉ còn những thứ chạy thật.
1. Gỡ /dashboard/events, /dashboard/server, /dashboard/actions và các hook giả trong use-actions.ts. Giữ lại phần nào đang được trang khác dùng.
2. Dò mọi địa chỉ trong endpoints.ts, đối chiếu với route của dashboard và của server Go. Gỡ địa chỉ chết. Prompt 7 làm lại phần phát thông báo.
3. Sắp lại menu theo nhóm: Người chơi, An ninh, Donate, Sự kiện, Vật phẩm, Nội dung, Hệ thống. Chỉ hiện mục đã có trang.
4. Thêm trang Nhật ký quản trị, đọc player.gm_action_log: lọc theo người làm, hành động, người chơi, ngày. Không có nút sửa hay xóa.
Xong khi: có test báo lỗi nếu một địa chỉ trong endpoints.ts không có route thật; mọi trang trong menu mở được.
```

### Prompt 2. Bản lưu 2 giờ cho từng nhân vật

```text
Skill: asset-safety.
1. Tìm nguyên nhân 255 lỗi "backup round failed" đêm 24/12 trong mcgame-db-backup. Sửa, hoặc ghi rõ vì sao không cần.
2. Mỗi 2 giờ chụp các nhân vật có thay đổi từ lần chụp trước. Lưu dữ liệu đang nằm trong bộ nhớ xuống trước khi chụp. Một bản gồm nhân vật, túi, trang bị, pet, tiền, kỹ năng, nhiệm vụ và các hệ thống khác, chụp trong một giao dịch, có nén. Chia đợt để game không khựng.
3. Liệt kê bảng nào có và không có trong bản chụp. Không gồm donate, coin, bang hội, hôn nhân, bạn bè, thư, đấu giá. Có test báo lỗi khi thêm bảng nhân vật mới mà chưa xếp loại.
4. Xóa khi hết ngày hôm sau, theo giờ Việt Nam. Số ngày giữ nằm trong cấu hình. Cân nhắc bảng UNLOGGED để không làm phình bản sao lưu liên tục; ghi rõ được và mất gì.
5. Trang người chơi: danh sách bản lưu, so sánh với hiện tại (mất gì, thêm gì), khôi phục một món hoặc cả nhân vật.
6. Khôi phục cả nhân vật: chỉ owner, có lý do, nhân vật phải thoát game, tự chụp bản hiện tại trước. Đọc sổ vật phẩm để cảnh báo món đã chuyển cho người khác, và mặc định không trả lại món đó, tránh nhân đôi đồ.
7. Trang Hệ thống: lần sao lưu liên tục gần nhất, dung lượng, lỗi. Khôi phục cả server vẫn chỉ chạy bằng lệnh.
Xong khi: khôi phục đúng từng món trên nhân vật thử; ngắt giữa chừng thì không đổi gì; đo thời gian chụp và dung lượng với 5.000 nhân vật giả trong một database tạm.
```

### Prompt 3. Donate, coin, quà mốc, shop donate

```text
Skill: asset-safety. Đọc mục 4 của kế hoạch và câu trả lời của Phan ở mục 1.
Không nối cổng thanh toán. Công tắc donate_enabled mặc định tắt. Bật ở môi trường thật phải có ADMIN_TWO_STEP=on.
1. Ba số nằm ở tài khoản, không ở nhân vật: donate (để tiêu ở shop donate), coin (để đổi ra vàng), tổng coin đã đổi (để tính mốc). Có sổ chỉ ghi thêm, không sửa, không xóa.
2. Trang Thêm donate, chỉ owner: chọn tài khoản, số tiền là bội số của 1.000 đ, kênh nhận, mã giao dịch không được trùng, ghi chú. Hiện trước số donate và coin sẽ cộng, xác nhận lần hai rồi mới cộng.
3. Nhập sai thì tạo phiếu đảo có lý do, không sửa phiếu cũ. Nếu người chơi đã tiêu thì ghi phần còn thiếu, không để số âm.
4. Đổi coin ra vàng trong game, 1 coin = 10 vàng, theo bố cục ExchangePanel.as; tra tên lệnh gốc trong client. Trừ coin và cộng vàng trong cùng một giao dịch. Nút "Nạp" của client-web mở cửa sổ này. Hỏi luồng game trước khi sửa client-web.
5. Trang Quà mốc: mức tính theo tổng coin đã đổi ra vàng, quà, bật tắt. Mỗi tài khoản nhận mỗi mốc đúng một lần, quà gửi qua thư tới nhân vật người chơi chọn. Chưa có quà thì để trống, không tự nghĩ ra.
6. Trang Shop donate: món, giá, giới hạn mua, thời gian bán, bật tắt. Trong game là một trang riêng của shop lớn, theo cách trang điểm thưởng cũ hoạt động (xem commit 8c5c6ee1, đã tắt trang đó). Không bật lại điểm thưởng cũ.
7. Trang Báo cáo: tổng theo ngày, theo tài khoản, coin chưa đổi, đối chiếu sổ với số dư. Lệch thì cảnh báo.
8. Người chơi xem được lịch sử donate và đổi của chính mình.
Xong khi: 50 lệnh giống nhau cùng lúc chỉ cộng một lần, cho cả thêm donate, đổi, nhận mốc và mua; tổng trước và sau khớp khi cố tình gây lỗi ở từng bước; đổi vàng đúng cả khi đang online lẫn vừa thoát.
```

### Prompt 4. Sự kiện và lịch

```text
1. Lập bảng mọi sự kiện: mã, tên tiếng Việt, giờ đang nằm trong mã, có chạy thật hay chỉ là khung. Gồm Boss Thế Giới, Đông Huyền, Tula, Ảo cảnh, Quảng trường kỳ thạch, Tiêu trừ, Đố vui, quái công thành, boss theo lịch.
2. Đưa lịch vào database: ngày trong tuần, giờ mở, giờ đóng, chu kỳ tuần, ngày bắt đầu và kết thúc, bật tắt. Dữ liệu ban đầu đúng bằng giờ hiện tại trong mã; có test chứng minh không đổi.
3. Tắt là server từ chối thật: không vào được, không nhận thưởng, và ẩn nút. Đang diễn ra mà bị tắt thì kết thúc gọn, trả người chơi về bản đồ, không mất phần thưởng đã có.
4. Đổi lịch có hiệu lực không cần khởi động lại. Công tắc boss theo lịch hiện chỉ được đọc lúc server khởi động, sửa luôn.
5. Trang Sự kiện: lịch tuần, sự kiện sắp tới, bật tắt, sửa giờ, cảnh báo trùng giờ. Sự kiện chưa làm xong thì ghi rõ và không cho bật.
6. Hệ số kinh nghiệm, đồ rơi, vàng hẹn giờ được, tự về mức cũ khi hết giờ.
Xong khi: test với đồng hồ giả cho từng sự kiện: trước giờ, trong giờ, sau giờ, tắt giữa chừng.
```

### Prompt 5. IP, treo máy, thư cảnh báo tự động

```text
1. Sửa IP trước. Địa chỉ thật phải đi qua nginx và đường /remote của client mới tới login_history. Chỉ tin header từ proxy của mình. Docker trên máy Mac có thể che IP, nên kiểm chứng bằng test có header giả lập và ghi lại việc phải thử trên máy thuê.
2. Trang IP: IP, số tài khoản trong 24 giờ và 7 ngày, danh sách tài khoản. Báo khi trên 5 tài khoản cùng IP; con số chỉnh được. Có danh sách bỏ qua cho quán net và người nhà.
3. Không tự khóa theo IP: nhiều người dùng chung một địa chỉ, nhất là mạng di động và quán net. Khóa IP chỉ làm bằng tay, có thời hạn và lý do.
4. Treo máy: chấm điểm từ nhiều dấu hiệu, ví dụ online liên tục quá lâu, nhịp lệnh đều bất thường, nhiều tài khoản cùng IP làm cùng việc cùng lúc. Bắt auto click và AI bằng độ đều của nhịp lệnh. Chỉ giữ vài con số cộng dồn cho mỗi người trong bộ nhớ, tính vài phút một lần, không lưu từng lệnh; đo CPU với 1.000 bot trước và sau. Nút Auto của client-web là hợp lệ: đo nhịp lệnh của Auto trước để không báo nhầm.
5. Trang Cảnh báo: người chơi, dấu hiệu, bằng chứng, trạng thái (mới, bỏ qua, đã xử lý). Tuần đầu chỉ ghi, chưa gửi thư.
6. Thư tự động qua hệ thống thư có sẵn: mẫu thư sửa được, công tắc riêng từng loại, mỗi loại tối đa một thư trong 24 giờ cho một người. Thư không ghi IP hay tên tài khoản khác.
7. Dữ liệu IP có hạn xóa và nằm trong phần xóa dữ liệu khi đóng tài khoản.
Xong khi: 6 tài khoản thử cùng IP giả lập tạo đúng một cảnh báo; một người chỉ dùng Auto không bị báo.
```

### Prompt 6. Túi quà, item, shop, tỉ lệ

```text
Skill: asset-safety.
0. Tìm hết nơi game đọc ruột túi: bảng item_award được đọc trước, sau đó tới dữ liệu trong internal/application/item. Hỏi luồng game nếu chưa rõ. Không chép ruột từ mã sang bảng thành bản thứ hai: trang hiện cả hai nguồn, và chỉ ghi vào bảng khi Phan sửa túi đó.
1. Túi quà: lọc túi thiếu ruột và túi người chơi đang có thể gặp (docs/memory/bags-without-contents.md, docs/memory/missing-original-numbers.md). Trang ghi rõ túi đang mở theo bảng, theo chữ mô tả hay chưa có ruột.
2. Sửa ruột túi: chọn món theo tên, số lượng, trọng số, món chắc chắn có. Hiện phần trăm tính đúng như cách server bốc, không phải trọng số chia tổng. Có nút mở thử 10.000 lần, không phát đồ thật.
3. Item: sửa được các trường an toàn (tên, mô tả, giá bán, xếp chồng, khóa, cấp dùng). Trước khi sửa, hiện nơi đang dùng món đó. Không cho xóa.
4. Shop: trang mới cho data_tbl_shop và data_tbl_shop_slot: giá, loại tiền, số lượng, giảm giá, ẩn hiện. Báo khi giá mua thấp hơn giá bán lại.
5. Tỉ lệ: gom đồ rơi của quái, boss và các hệ số vào một mục. Liệt kê tỉ lệ còn nằm trong mã (cường hóa, chế tạo, pet) thành bảng chỉ đọc; Phan chọn cái nào cần sửa được.
6. Mọi thay đổi lưu bản cũ, xem được khác biệt và hoàn lại được. Server nạp lại dữ liệu không cần khởi động lại; nếu phần nào không được thì trang phải ghi rõ.
Xong khi: sửa một túi thử, mở ra đúng ruột mới, hoàn lại được; phần trăm trên trang khớp kết quả mở thử.
```

### Prompt 7. Thông báo, bảng xếp hạng, người chơi, trang chủ

```text
1. Thông báo: thêm đường nhận ở server Go cho phần phát thông báo đang hỏng. Loại: chạy giữa màn hình, khung chat, lúc đăng nhập. Gửi ngay, hẹn giờ, lặp lại, xem trước, hủy, lịch sử. Lọc ký tự vì client đọc chữ dạng HTML.
2. Bảng xếp hạng: xem 4 bảng đang có, làm mới ngay, ẩn một nhân vật kèm lý do, chụp kết quả tại một thời điểm. Trao thưởng theo hạng qua thư, mỗi đợt đúng một lần. Không sửa điểm bằng tay.
3. Người chơi: thêm góc nhìn theo tài khoản: các nhân vật, IP gần đây, cảnh báo, donate, thư, lần bị khóa. Tìm theo tên nhân vật, tên tài khoản, mã, IP. Lọc theo online, bị khóa, có cảnh báo.
4. Trang chủ (chỗ để sẵn): bảng nội dung gồm tin tức, sự kiện, hướng dẫn, ảnh đầu trang, liên kết tải; trạng thái nháp, đăng, ẩn; thời gian đăng. Có một API chỉ đọc, chỉ trả bài đã đăng. Làm sạch HTML. Chưa làm giao diện trang chủ.
Xong khi: thông báo hẹn giờ tới đúng một lần kể cả khi server khởi động lại; bài nháp không lộ qua API.
```

## 7. Sau 7 prompt

Trước khi cho người chơi thật dùng donate: bật xác thực 2 lớp, có bản sao lưu ngoài máy, luật sư xem phần donate, và quyền thương mại đã rõ.
