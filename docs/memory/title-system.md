# Title System

## Overview

Two RPC handlers (`SetTitle`, `SetActTitle`) live in `internal/presentation/rtmp/handlers/title/activation.go`. They route to `application/title.Service.SetActiveTitle` / `SetActiveSpecialTitle`. Persistence is via `player.character_titles` (ownership + `is_active` flag); the catalog is `data.data_tbl_title`.

## Title→buff plumbing (2026-05-05)

- `data.data_tbl_title` now has a nullable `buff_id INTEGER` column. Migration: `supabase/migrations/20260505071402_add_title_buff_id.sql`. Seed re-exported to `supabase/seeds/data_tbl_title.sql`; existing rows are all `NULL`.
- `models.TitleTemplate.BuffID *int64` (json `buff_id,omitempty`, db `buff_id`).
- `application/title.Service` gained a `GameDataProvider` dependency, wired via `SetGameDataProvider(gameDataManager)` in `cmd/gameserver/main.go`. The provider exposes `GetTitle(id)` and `GetBuff(id)`, both already on `gamedata.Manager`.
- `Service.buildTitleBuffPayload(titleID)` looks up the title catalog row; if `BuffID != nil`, resolves the matching `BuffTemplate` and returns a map with `id`, `bid`, `type`, `kind`, `icon_code`, `effect_num`, `percent_flag`, and `prop1..6` / `prop_num1..6`. Both `SetActiveTitle` and `SetActiveSpecialTitle` now emit this in their `bd` field.

## What is NOT yet wired

- Setting a title does **not** insert a row into `player.character_buffs`. Its numbers are added by `internal/application/title/bonuses.go` instead: the worn lasting title (one) counts while it is worn, every timed title (kind 2) that has not ended counts while it is owned, shown or not.
- Catalog rows still need real `buff_id` values populated. Backfill is out-of-scope here — a separate ticket should pick titles and assign buffs.

## File pointers

- `internal/application/title/service.go` — `SetActiveTitle`, `SetActiveSpecialTitle`, `buildTitleBuffPayload`.
- `internal/gamedata/models/title.go` — `TitleTemplate.BuffID`.
- `internal/presentation/rtmp/handlers/title/{handler.go,list.go,activation.go}` — RPC dispatch.
- `cmd/gameserver/main.go` — `titleService.SetGameDataProvider(gameDataManager)` (two call sites: dev path ~L201, prod path ~L741).
- `supabase/migrations/20260505071402_add_title_buff_id.sql`.
- `supabase/seeds/data_tbl_title.sql`.

## Buff của danh hiệu trên thanh buff

- Theo `LongBuffCanvas.as`: danh hiệu đang đeo là một biểu tượng mang số 0 ("Duy trì: Vĩnh viễn"); mỗi danh hiệu có hạn là một biểu tượng riêng kèm thời gian còn lại. Bản gốc không gộp thành một danh sách.
- Máy chủ (`internal/application/title/icons.go`) dựng từ danh hiệu đang có, không lưu trong `player.character_buffs`. Biểu tượng có hạn mang số 2 100 000 000 + số danh hiệu. Gửi lúc vào game (`initLongBuff`), khi đeo hoặc tháo (`upLongBuff`, `delBuff` 0) và khi vừa nhận danh hiệu có hạn.
- Khác bản gốc: hàng buff hiện tối đa hai dòng (yêu cầu của Phan 29/12), còn lại xem bằng mũi tên hoặc lăn chuột; thuốc, sách và biến hình đứng trước buff danh hiệu, và bấm vào buff danh hiệu không xóa được, vì buff đi theo danh hiệu.

## Where titles come from and what counts together (29 Dec 2026)

- Column `t` is the family and `l` the level inside it: Bất Khuất 19, 20, 21, 48; Vô Uý 22 to 24; Bá Thể 25 to 27; Khí Phách 28 to 30; Trừ Tà 154 to 156; Giác Đấu 94, 93, 92; Dũng Sĩ 223 to 229. The client refuses a lower level of a family that is owned (`TITLESELECTPANEL_S[7]`), so give only the top one. Families of their own (Kỳ Thạch 325 to 330) add up. `bonuses.go` does not check this: two levels of one family both count if both are owned.
- Kind 1 counts only while worn, kind 2 always.
- Sources to check for a title: quest awards (`data_tbl_quest_award`), shops, bags, achievements, then the event itself. Medals mostly say level 1, so the limit is that of the event (`CHARACTORPANEL_U[40..69]` and the panel of the event in `Language.as`): Giác Đấu 30, Đấu Pet 35, Chiến Trường Dũng Sĩ, Kỳ Thạch and Ảo Cảnh 50, Tranh Bá and Tula 80, Ma Binh 120, Rèn Luyện 130.
