# Mounts and magic crystals

- Mount state: `player.character_stat_features`, key `mount`. Stats: `statfeature/mount_bonus.go`. The old code read `player.character_mounts`, which nothing writes, so mounts gave nothing before 2026-12-24.
- Mount stats = (level row type 1 + every owned form that has not run out) × (1 + rank % + form %). The percentage is taken from the mount, not the whole character (reading of the panel text). Riding or the shown form makes no difference.
- Luck (`addRate`) is cleared each day, as the panel says. Renewing a form adds 30 days to what is left; forms without a price cannot be renewed.
- Debuff resist from mounts is added to the stat but battles do not use it.
- Magic crystals: the client has one callback, `onInitMagicCrystalData`, and ignores the reply of the four actions. The whole panel is pushed after each action.
- Riders: `onMountOn` only reaches those who are on the map at that moment. Players who come later get `mountResCode` (and an empty hand, `wp` 0, as in `onMountOn`) with the look of the rider (`mount/ride_look.go`, `scene/service.go`). A form that ran out is not shown. A rider who signs in again stays on the mount: `onMountOff` is only sent to those on foot.
