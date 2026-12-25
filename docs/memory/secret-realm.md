# Mạo Hiểm Bí Cảnh (event 59)

Server: `internal/presentation/rtmp/handlers/activity/treasure_hunt*.go`. Client: `client-web/src/game/secretRealm.ts`, `src/ui/realmPanel.ts`, `src/ui/realmAuto.ts`, data from `node tools/pack/run.mjs events` (`secretRealm.json`).

- The board has 103 places (`TBL_MEVENT_MAP`), what stands on them is `TBL_MEVENT_TYPE`. Places 14, 34, 49, 57, 64 and 90 are never used up.
- Prices from the client: plain die 20 gold, lucky die 50 gold, 50 dice a day.
- Chests follow the words of the board: small gives 100 Kết Tinh Thần Dụ or a material of level 4; middle gives 100, a material of level 5 or Tinh Hồn Linh Giáp; large gives 300 or a Tẩy Tủy Đan of the high kind. With a full bag the chest gives 100 Kết Tinh Thần Dụ.
- After the large chest at the end the walk starts again. A lost fight holds the walker for 2 minutes, a trap for 5.
- The automatic walk throws every 2 minutes, 7 after a trap. The client asks for each throw.

Guesses, no number in the original: the chance of each line of a chest (all the same), 300 for "lượng lớn", 10 points a stop, 2,000 ngân phiếu, the share of experience, the monsters, 10 plain and 2 lucky dice a day, rescue at 5 gold a minute, 5 gold to hurry the automatic walk. "Bảo thạch thượng hạng" of the large chest is not named in the original, so it is left out.
