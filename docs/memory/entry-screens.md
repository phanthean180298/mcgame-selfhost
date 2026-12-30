# Màn vào game: đăng nhập, chọn nhân vật, tải bản đồ

Ghi lại những gì client mới (`client-web/`) nên dùng lại từ bản thử ngày 25/12/2026. Phan duyệt logo và theme lúc 14:08 cùng ngày.

## Trong `client-web/`

- Hình, CSS và màn chuyển nằm ở `src/ui/entry/`. Màu và cách đặt hình: [ENTRY_THEME_VALUES](../art-direction/ENTRY_THEME_VALUES.md).
- Máy mới phải chạy `node tools/pack/entry.mjs` một lần để có tranh nền đăng nhập.
- `splash.ts`: `showSplash` khi bấm một nhân vật, `endSplash(true)` khi bản đồ hiện, `endSplash(false)` khi lỗi. Màn này không thêm thời gian chờ, và tự mở sau tối đa 25 giây.
- Thanh tải đi theo ba file thật của bản đồ (`/art/maps/`). PixiJS có thể tải hình trong luồng riêng, khi đó file hình không được đếm, và thanh đầy khi bản đồ hiện.
- "Lưu tài khoản" chỉ nhớ tên tài khoản trên máy, không nhớ mật khẩu.
- Đã xem ở 1440x900, 390x844 và 844x390 bằng nhân vật giả. Chưa thử đăng nhập thật và chưa đo lại thời gian vào game.
- Chưa có: đăng ký, nhãn 16+. Màn loading giữa hai bản đồ: `mapCover.ts`, xem "Chuyển bản đồ" trong [client-web](client-web.md).

- Màn chọn nhân vật (25/12, bố cục theo ảnh Phan gửi): `heroes.ts`, `newHero.ts` (tạo nhân vật), `entry/stage.ts` và `entry/choice.css` (cảnh hồ sen, chuyển động chỉ bằng CSS). Nền tự vẽ bằng ChatGPT, bản ngang và bản dọc, nguồn ở `~/Documents/mcgame-art/chon-nhan-vat/`. Nhân vật lớn là hình gốc `icon/creature/PC_*_20000n.png` đã làm nét, nằm ngoài git, lấy ra bằng `node tools/pack/entry.mjs`.
- `newChar` trả lời từ chối như một giá trị thường (`Success: false`), không phải lỗi: xem `refusalIn` trong `src/game/classes.ts`. Mỗi tài khoản có tối đa 4 nhân vật.
- Chưa có trong màn này: xóa nhân vật, đặt lại mật khẩu cấp hai.
- Mã nguồn bản thử: `client-demo/proposals/vao-game-nguon.tgz` (chỉ các file đã đổi, không nằm trong git). Giải nén ra ngoài thư mục dự án.
- Bản thử là một lớp HTML đặt trên chương trình gốc và bấm hộ các nút của nó. Client mới nên lấy thứ tự tải và bố cục, không lấy lớp bấm hộ này.

## Số đo

| Mốc | Bản cũ | Bản thử |
|---|---|---|
| Mở trang đến khi thấy bản đồ | khoảng 14,5 giây | khoảng 10 giây |
| Nút Vào game đến bản đồ | khoảng 3 giây | khoảng 1 giây |

Cách đo: Chrome chạy tự động, cửa sổ 1280x800, trang và server cùng một máy, tài khoản do máy tự điền. Lần đo riêng của bản thử dao động từ 9 đến 12 giây. Chưa đo qua mạng thật và chưa đo trên điện thoại thật.

Mốc "thấy bản đồ" tính khi khung vẽ đã có điểm ảnh sáng. Chương trình có thể báo đã vào bản đồ trong khi màn hình còn đen.

## Thứ tự tải nên giữ

1. Ô đăng nhập là HTML nằm sẵn trong trang. Nó hiện và gõ được ngay, không chờ chương trình game. Không có màn splash riêng.
2. Trong lúc người chơi gõ, tải song song chương trình, danh sách hình và font. Font phải xong trước khi đo chữ.
3. Nếu bấm Đăng nhập trước khi game sẵn sàng, giữ lại yêu cầu rồi tự gửi khi sẵn sàng. Dòng trạng thái báo "Đang chuẩn bị game, sẽ tự đăng nhập…".
4. Sau khi đăng nhập, tự vào kênh thường vắng nhất. Bỏ qua kênh bang hội, kênh đấu giá và kênh đầy. Chỉ hiện danh sách kênh khi không còn kênh phù hợp.
5. Màn chọn nhân vật cũng là HTML, dựng lại thẻ chỉ khi dữ liệu đổi.
6. Khi bấm Vào game, giữ màn chờ đến khi bản đồ thật sự hiện. Màn chờ tự bỏ sau tối đa 25 giây để không kẹt.

## Bốn thay đổi giúp nhanh hơn

| Thay đổi | File trong bản thử | Client mới |
|---|---|---|
| Khi các màn đầu còn che, chạy các bước dựng liền nhau thay vì chờ 24 khung mỗi giây. Mỗi loạt tối đa 8 ms rồi nhường cho việc gõ phím và nhận file | `src/player/pace.ts`, `src/player/flash/stage.ts` | không gắn việc tải và dựng vào nhịp khung hình; chia việc nặng thành đoạn ngắn |
| Không vẽ khung game khi nó đang bị che. Lúc bỏ lớp che phải vẽ lại một lần, nếu không bản đồ đen | như trên | tạm dừng vẽ khi HTML che kín, vẽ lại khi mở |
| Hoạt hình chỉ chờ hình đầu tiên, các hình sau tải tiếp phía sau. Hình chưa về thì dùng hình gần nhất đã có | `src/player/flash/movie.ts` | giữ cách này cả khi hình đã đóng gói: bản đồ và nhân vật mình trước, phần còn lại sau |
| Nhật ký pet lọc trước các món của tiệm pet, thay vì duyệt cả bảng shop cho từng pet | `src/player/shortcuts.ts` | lập sẵn bảng tra theo tiệm, và chỉ dựng bảng khi người chơi mở |

Ngoài ra `src/player/avm/runtime.ts` nhớ tên ô nhớ của mỗi hàm. Việc này chỉ có ích khi còn chạy chương trình gốc.

## Bố cục

- Máy tính: logo trên, ô đăng nhập ở giữa. Nhân vật đang chọn đứng giữa, ba ô ở dưới, hàng nút dưới cùng.
- Điện thoại nằm ngang: logo bên trái, ô đăng nhập bên phải.
- Ô trống là nút tạo nhân vật. Lời chào nằm trong nút Tin tức.
- Màn tạo nhân vật, mật khẩu cấp hai và danh sách kênh vẫn là màn gốc.
- Nút chính và nút phụ trong hai màn này cao ít nhất 44 px.

## Cần sửa khi làm ở client mới

Theo [NOSTALGIA_DNA](../art-direction/NOSTALGIA_DNA.md) (Phan chưa duyệt):

- Bỏ lớp phủ làm tối tranh nền.
- Trả lại thẻ nhân vật xanh ngọc có đinh ở góc, và độ sáng của các nút phụ.
- Logo hiện chỉ là chữ nháp, chờ duyệt hướng mỹ thuật.
- Đặt lại nhãn 16+ đầy đủ. Quyết định có giữ ô "Sử dụng proxy" không, bản thử chưa có.

## Lỗi đã gặp, cần tránh

- Khi sai mật khẩu, lý do từ chối phải còn lại đến lúc kết nối đóng, vì chương trình đọc nó ở thời điểm đó (`src/player/flash/net.ts`).
- Tự chọn kênh từng chọn nhầm kênh bang hội hoặc đấu giá. Phải lọc hai loại này.
