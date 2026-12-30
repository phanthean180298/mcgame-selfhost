# Event hours, switches, timed multipliers

Built on 25 Dec 2026 from prompt 4 of `docs/plans/2026-12-25_02_ADMIN_DASHBOARD_PROMPTS.md`. Admin page: `/dashboard/events` ("Lịch sự kiện").

## Where the hours live

- `internal/domain/eventplan` holds the hours of every timed event: days, opening minutes, length, every N weeks, dates, stop time. The events ask it for their session; their own phases (entry, fight, end) are offsets from the opening.
- `public.event_schedule` holds the same values, first filled from `supabase/seeds/event_schedule.sql`. The config store reads it at the start and again after each change (notify trigger), so nothing needs a restart. An event without a row keeps the hours of the code.
- `eventplan` tests compare the defaults minute by minute over five weeks with the hours that were in the code before, and the seed with the defaults.
- Texts with hours use marks (`{open}`, `{close}`, `{days}`, `{+30}`, `{opens+5}`) filled by `eventplan.Fill`. While an event is off, a text with `{days}` becomes "Sự kiện này đang tạm dừng".

## The events

| Code | Name | Hours at the start | Inside the hours |
| --- | --- | --- | --- |
| `world_boss` | Boss Thế Giới | Mon, Wed, Fri 14:30-15:00 | |
| `arena` | Võ Đài Đông Huyền | Sun 18:50-20:00 | sign-up 10 min, then the fight |
| `tula` | Chiến Trường Tula | Sat 15:30-18:00 | entry 30 min |
| `mirage` | Ảo Cảnh Tầm Bảo | Sun 14:00-15:30, every 2 weeks from 20 Dec 2026 | waiting room 30 min |
| `gem_plaza` | Quảng Trường Kỳ Thạch | Sun 14:00-15:30, every 2 weeks from 27 Dec 2026 | hall 20 min, entry 10 min |
| `triple_town` | Tiêu Trừ Khoái Lạc | Sat 12:30-14:00 | entry 30 min |
| `demon_hall` | Chu Ma Điện | daily 13:00-14:00 | entry 5 min, monsters at minute 7 |
| `pirates` | Bảo Vệ Vô Ưu | Sun to Thu 19:00-20:00 | |
| `spirits` | Ác Linh Hiện Thế | Sat 19:00-20:00 | |
| `guild_bandits` | Cường Đạo Bang Hội (quái công thành) | daily 12, 14, 16, 18, 20 h, 60 min | a guild is picked in the first 5 min |
| `quiz` | Đố Vui | daily 12:25 and 19:55, 15 min | sign-up 5 min, then 20 questions |
| `mushrooms` | Hái Nấm Và Trái Cây | Sun, Tue, Thu, Sat 15:00-15:30 | |
| `secret_passage` | Mật Đạo Phản Kích Chiến | daily 21:00-22:00 | see `secret-passage.md` |
| `treasure_arena` | Đoạt Bảo Kỳ Binh | Sat 19:00-20:10 | doors 15 min, chests in the last 10 min, see `treasure-arena.md` |

Not built, shown as such, cannot be switched on (`is_built` = false, checked by the table too): Tranh Bá PK (32), Viễn Chinh Vô Ưu (34), Tranh Bá Liên Server (31), Huyết Chiến Cổ Bích (60), PK 5v5 (76), Cuộc Thi Câu Cá (only the text of npc 1572).

Not timed, so not in the table: buttons that are always there (`data.tbl_activity` type 3, page "Nút sự kiện"). Hiding such a button does not close the feature.

## Rules

- **Off** sets `stopped_at`. The running session ends at that moment the way it ends when its hour is over: prizes and rankings are paid, players go home, the button disappears. Guild bandits: the guild loses no money. Quiz: points so far are paid; in the sign-up nothing is paid. Arena stopped before the fight: the fee of 300,000 silver returns by mail, once (`arena-fee:<day>:<character>`).
- **On** sets `live_from`: a session whose opening time has already passed does not start in the middle.
- Hours cannot change while the event runs. Events that keep scores or prizes until midnight (`keeps_day`) cannot change or come back on a day they have already opened.
- A plan ends before midnight; several openings a day only for the quiz and the bandits; overlaps are shown, not refused.
- Changes go through `public.save_event_schedule` and `public.switch_event`. The game server can only read.

## Schedule bosses

`game_tuning.schedule_boss_enabled` was read only at the start of the server. Now it is read at every tick (30 s) and every check: off hides living bosses and refuses fights, on shows them again. Kill times are kept.

## Timed multipliers

`public.timed_multipliers`: experience, drop rate, silver of fights, 1 to 10, at most 31 days, never two at once. While one runs it **replaces** the standing values of `game_tuning`; afterwards those return by themselves, because each reading looks at the clock. Only the owner can add or cancel. The client's "double experience" sign now shows this; before, it appeared every day from 18 to 22 h without any extra experience behind it.

## Not tried yet

The events were tested with a false clock, not by playing. The page was not opened behind the sign-in.
