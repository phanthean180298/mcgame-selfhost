# Cross-Server Battle Flow

Original server receives `reqEnterCrossBattle`, sends `onReqEnterCrossBattle` callback with battle server info (serverId, cid, verifyKey, serverIndex, battleServerUrl). Client connects to battle server with EBS/CPK auth type, battles, then returns via `reqLeaveCrossBattle`.

## Closed for now (Phan, 25 Dec 2026)

- `CrossServerOpen = false` in `internal/application/activity/cross_server.go` hides activity icons 31, 32, 34 and 77 at login and in dashboard pushes, whatever `data.data_tbl_activity` says. All four rows were already disabled.
- The same constant leaves out the three event pet arena calls (`getPetArenaActivityInfo`, `getPetArenaDataActivity`, `petArenaFightActivity`). The normal pet arena is unchanged.
- No other cross-server call is registered, except `getRankList`, which returns nothing.
- Nothing found in the client says the event pet arena (77) is cross-server. It is closed with the rest because it is unfinished.
- To open: set the constant to true and enable the rows. The missing calls must be written first.
