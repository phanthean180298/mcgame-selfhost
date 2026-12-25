# Bàn giao: sức mạnh, trận đấu, boss và dựng máy chủ (25/12/2026, 21:05)

Đọc trước: `docs/memory/battle-audit.md`, `boss-skills.md`, `schedule-boss.md`, skill `asset-safety`.

## Đang chạy

- `mcgame-server` chạy bản **636a4aaf-no13** từ 17:27 (mã nguồn tới commit 636a4aaf, trừ 13 boss của 04e8228e).
- Migration mới nhất trong cơ sở dữ liệu: `20261225101500_pet_buffs`.
- Sao lưu: `docker/backups/mcgame_20261225_172709_pre.dump`. Ảnh cũ: `mcgame-mcgame-server:before-636a4aaf-no13`.
- Chưa thử bản này: lưu nhân vật sau khi đăng nhập, và đánh thử với peak4 đến peak6, client3.

## Xong, đã commit, chưa lên máy chủ

Bản kế tiếp dựng từ HEAD, vẫn bỏ 13 boss:

| Commit | Nội dung | Migration |
| --- | --- | --- |
| e24860ce | máu quái thường ở map, xem dưới | |
| 15216c0b | nhiệm vụ chọn 1 phần thưởng | |
| d9fcdb16 | ma pháp không bị né, chỉ liên kích khi chữ kỹ năng ghi | |
| f82942e4 | bạo kích gấp 2 | |
| 66db5324 | người vào map sau thấy ai đang cưỡi | |
| bffd7de2 | mua gói quà: đủ chỗ, trả tiền rồi mới nhận, giới hạn lưu lại | |
| ee57c4b7, 2562e36a | tách đồ, đồ của pet, khóa tinh linh. Của luồng khác, tôi chưa soát | |
| b9b2e8b9 | thành tựu, 57 file. Của luồng khác, tôi chưa soát | `20261225101911_achievement_counts`, chạy TRƯỚC khi khởi động lại |

Ngoài ra còn các thay đổi máy chủ mà luồng khác gửi: túi 20, túi pet 40, kho 20, sắp xếp không chờ, túi quà, chỉ số pet. Danh sách trên có thể thiếu: xem `git log 636a4aaf..HEAD -- internal cmd supabase`.

## Lỗi Phan báo tối 25/12

### 1. "máu các quái vật ở các map cao quá cao, check source gốc": đã sửa mã, chưa lên máy chủ

- Bản gốc chỉ cho thể chất và `life` (3500 = 35%, gần như mọi quái). Không bảng nào có máu theo cấp; tìm trên web cũng không ra số.
- Máu cao là do luật cấp x cấp x cấp / 1000, có từ commit đầu của máy chủ Go, không phải từ dữ liệu gốc.
- Luật mới (`internal/application/combat/wild_stats.go`): quái lớn theo cấp như pet cùng loại (mỗi cấp +1 thể chất), rồi nhân `life`. Đây là **suy luận**, chưa có nguồn gốc xác nhận. Không quái nào nhiều máu hơn trước.

| Cấp | Máu giữa, trước | Máu giữa, luật mới |
| --- | --- | --- |
| 30 | 1.181 | 297 |
| 60 | 21.593 | 641 |
| 90 | 202.525 | 1.205 |
| 120 | 3.095.107 | 8.729 |
| 150 | 6.322.219 | 10.169 |

- Chỉ đổi quái thường gặp ngẫu nhiên và quái thường bấm vào ở map. Giữ nguyên: sát thương của quái, boss, trận nhiệm vụ, tháp, mê cung, săn kho báu. Mê cung và săn kho báu dùng cùng loại quái nên có thể cũng quá nhiều máu.
- Test `wild_stats_test.go` và test của hai gói combat đạt. Chưa đánh thử trong game; nên cho Phan biết mức giảm rất lớn.

### 2. "dame các hiệu ứng debuff gây dame cần đảm bảo": mới đọc mã, chưa sửa

- Đường đi: chữ buff trong `data.data_tbl_buff` được đọc ở `internal/application/combat/buff_rounds.go` (`readDamagePerRound`), tính ở `statusOf` trong `internal/domain/combat/timed_buff.go`, trừ máu ở `status_effect.go` (`damageFor`).
- Với boss, phần trăm máu tính trên số nhỏ hơn giữa máu boss và máu người đánh (`statusOf`). Độc không có số thì lấy 5% máu tối đa (`GetDamageOverTime`). Tôi chưa đối chiếu nguồn của hai luật này trong lượt này.
- Chưa làm: chạy hết các chữ buff có sát thương mỗi lượt, liệt kê dòng nào không đọc được số.

### 3. "check lại hệ thống combo của xạ thủ, đẩy lại về như source gốc": chưa bắt đầu

- Chỗ xem: `magic_blow.go`, `turn_executor.go`, `damage.go` trong `internal/domain/combat`. Đòn liên kích thứ hai trở đi 60% là số tự đặt.
- Sáng 25/12 đã bỏ mức chặn liên kích theo lời Phan ("bỏ mức chặn").

### 4. Pet luôn trung thành 100, thọ mệnh luôn tối đa: chưa bắt đầu

Lời Phan: "bỏ hệ thống trung thành của pet, tức là trung thành luôn 100", "bỏ các item tăng điểm trung thành của pet và hiện tượng pet không nghe lời", "thọ mệnh cũng vậy luôn tối đa".

- Cần tìm chỗ trừ và chỗ cộng, cả trong hàm SQL. Tìm chữ `loyalty` trong Go chỉ ra `internal/application/item/effect_medicine.go`; tên khác có thể đang được dùng.

### 5. "Bỏ hệ thống tiền tệ (điểm thưởng)": chưa bắt đầu

Người điều phối hiểu là ngừng nhận, tiêu và hiện điểm thưởng, tắt đi chứ không xóa dữ liệu người chơi. Phan chưa xác nhận cách hiểu này. Cần liệt kê cửa sổ client còn hiện nó.

## Còn lại từ trước

- Tìm lỗi "cho đồ trước khi trả tiền, không hoàn lại, giới hạn chỉ nằm trong bộ nhớ" ở các chỗ mua khác. Chưa soát: `BuyItem` trong `internal/application/shop/service.go` (trừ tiền trước `AddBoughtItem`, chưa kiểm tra có hoàn không), và trong `handlers/`: `item/tempbag.go`, `item/handler.go`, `npc/npc_func_other.go`, `mysterytreasure/make_actions.go`, `tower_rooms.go`, `world_boss.go`, `maze.go`, `farm.go`, `dress/extract.go`, cùng `soul/service.go`, `awaken/gacha.go`. Tìm bằng `grep -rn "Gold -=" internal`.
- Gói quà (`sendcombine`) có ngày kết thúc gốc 8/4/2026 đã qua, máy chủ không kiểm tra.
- Cửa sổ chưa có máy chủ: Sự kiện mới (`getActAwardInfo`, `takeActRankAward`, `takeSectionAward`), Lợi tức mua sắm (`getMonthWelfareZK`, `playMonthWelfareTurnTableOne`, `playMonthWelfareTurnTableAll`), Phúc lợi (`getMonthlyWelfare`, `gainMonthlyWelfare`, `buyManagePlan`, `takeManagePlanAward`), giới hạn sổ tay.
- Thăng cấp cánh: client gọi `newWingAdvanced`, `changeWingRes`, `buyCritItem`, chờ `updateNewWingPro`. Biết: cánh đã khóa từ tím trở lên, tối đa cấp 10, 1 Linh Vũ (3627) = 10 kinh nghiệm, bùa 3628 cho x2, x5, x10, đổi hình ở cấp 5 và 10. Thiếu: kinh nghiệm mỗi cấp, chỉ số mỗi cấp, tỉ lệ bạo kích, giá. Để tắt. Ảnh trong http://mc.lezi.com/special/2013/03_wing/cont.html?action=7 chưa xem.

## Câu hỏi còn chờ Phan

1. Đưa 13 boss (04e8228e) lên map ở mọi kênh, hồi sinh 1 giờ? Hỏi từ 16:17. Một lần khởi động lại với bản có 13 boss đã bị chặn quyền.
2. Bỏ mức giảm sát thương khi đánh vào hàng sau (cận chiến x0,7, tầm xa x0,9)?
3. Các số tự đặt trong bảng của `battle-audit.md`.

## Dựng, sao lưu, khởi động lại, quay về

Chạy từ thư mục dự án. `S` là một thư mục tạm ngoài dự án.

```bash
export DOCKER_HOST=unix:///Users/phanan/.colima/docker.sock
C=$(git rev-parse --short=8 HEAD); T=$C-no13; D=$S/src_$T; mkdir -p $D
git archive $C cmd internal pkg go.mod go.sum Dockerfile .dockerignore docker supabase docs/protocol docs/memory Makefile | tar x -C $D
git show 04e8228e -- cmd internal > $S/r13.patch
(cd $D && patch -R -p1 < $S/r13.patch && grep -c PlaceBosses cmd/gameserver/main.go)
(cd $D && DOCKER_BUILDKIT=0 docker build -q -t mcgame-mcgame-server:$T . && go vet ./... && go test -p 2 ./...)
F=docker/backups/mcgame_$(date +%Y%m%d_%H%M%S)_pre.dump
docker exec supabase-db pg_dump -U postgres -Fc postgres > $F
docker exec -i supabase-db pg_restore -f /dev/null < $F && ls -l $F
DB_URL="postgresql://postgres:$(grep ^POSTGRES_PASSWORD= docker/.env | cut -d= -f2-)@127.0.0.1:54322/postgres"
supabase db push --workdir $D --db-url "$DB_URL" --yes 2>&1 | sed "s#postgres:[^@]*@#postgres:***@#g"
docker tag mcgame-mcgame-server:latest mcgame-mcgame-server:before-$T
docker tag mcgame-mcgame-server:$T mcgame-mcgame-server:latest
/opt/homebrew/bin/docker-compose --env-file docker/.env -f docker/docker-compose.yml up -d --no-build --no-deps mcgame-server
```

- `grep -c PlaceBosses` phải ra 0.
- Trước khi khởi động lại: xem `docker logs --since 30m mcgame-server`, mỗi `battle started` hay `fight started` phải có `Battle ended` cùng `battle_id`. Phan cho phép khởi động lại không cần báo.
- Sau đó: trạng thái `healthy`; id ảnh của container trùng ảnh `$T`; log không có ERROR, FATAL, panic; `player.schedule_boss_state` có 360 dòng, 0 dòng của các nid 182, 183, 184, 185, 169, 170, 171, 918, 920, 923, 1132, 1151, 1163.
- Quay về: gắn lại nhãn `before-$T` thành `latest`, chạy lại lệnh `docker-compose`. Migration không tự quay về; chỉ phục hồi bản sao lưu khi thật cần, vì mất dữ liệu sau lúc sao lưu.

## Bẫy

- Không dùng `make game reset`. Không khởi động lại Colima hay container cơ sở dữ liệu.
- Nhiều luồng dùng chung git index: `git commit --only -m "..." -- <đường dẫn>`, xem `git diff` của file dùng chung trước. "cannot lock ref HEAD" là có luồng khác vừa commit, chạy lại.
- Chỉ dựng từ bản sao `git archive` ngoài dự án, mỗi lúc một bản, test với `-p 2`.
- `peakchar -build` và `-parts` ghi đè nhân vật; Phan chơi PeakChienBinh. `-fight`, `-duel`, `-bosses` chỉ đọc.
- Đăng nhập thử bằng một nhân vật sẽ đá phiên đang dùng nhân vật đó.
- Chặn liên kích ở `turn_builder.go` làm hỏng phản kích; phép kiểm tra nằm ở `turn_executor.go`.

- Commit e24860ce mang theo 3 dòng của một luồng khác trong `buildPlayerParticipant` (`encounter.go`): trận đấu dùng bản sao của nhân vật. Mã vẫn dựng được và test đạt. Test của phần đó, `internal/application/combat/fight_keeps_stats_test.go`, lúc 21:06 chưa được commit; chủ của nó cần commit nốt.

## File chưa commit của phần này

Không còn. `client-web/*`, `client-demo/` và ba file `docs/plans/2026-12-23_0[234]*` đang thay đổi là của luồng khác. Không có bản dựng hay trận thử nào của phần này đang chạy.
