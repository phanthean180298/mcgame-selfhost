# Group / Party System

Callbacks: onGroupInviteSent, onGroupInvited, onGroupJoined, onGroupDismiss, onGroupDeny, onGroupAfk, onGroupCantJoin. Join failure codes: 0=too far, 1=already in team, 2=other team, 3=full, 4=not same league, 5=league conflict, 10=GC state, 20=GC full.

**Group dismiss/leave contract**: Disband the group once only one member would remain. `onGroupDismiss` should carry the top-level linked-list payload (`{head: {...}}`), not `{mList: {...}}`. Continuing groups should refresh remaining members with updated joined-state, while full collapse still needs the extra solo reset and badge-clear callbacks.

**GROUPPANEL data contract**: `groupCharactorList` should reuse the same scene-display data shape as map-player payloads so the client has the expected `iconCode`, `resCode`, title, class, gender, and level inputs for member rows. Group callbacks then layer `cid`, `isLeader`, `afk`, `mapId`, and movement `mList` on top.

**Group invite timing**: `groupInvite` is only the invite step. Do not append the target to server-side group membership until `groupJoin` / `groupAdd`, or the group panel will operate on unconfirmed membership and drift from the Flash client flow.

**GROUPPANEL callback sync**: The client AFK wrappers are `setCharactorAfk` / `unSetCharactorAfk`, and they also update the panel AFK button label. Continuing leave/kick/group-leader changes are safest when the remaining members receive a fresh full joined-state payload so `_core.player.groupAC` and leader markers are rebuilt from current server state.

**Group disband reset**: When leave/kick collapses the group entirely, `onGroupDismiss` alone is not enough for the Flash client. Send the solo reset callback (`onGroupLeave`) to affected members and clear the overhead team badge with `onSetTeamLeague(cid, 0)`.

**Leader/AFK ordering**: Manual leader transfer sends `onGroupJoined` first (to refresh member data), then `onGroupGiveLeader` (to show the transfer message and rebuild via `setGroupState`), then `onCR` (to sync follow-chain to new leader position). AFK wrapper callbacks should still include `mList`, because the wrapper forwards that object into `_core.group.onGroupAfk`.

**Disconnect-driven group cleanup**: Character disconnects should reuse the same server leave flow as manual `groupLeave`: remove the member from the authoritative group, disband at one remaining member, broadcast `onGroupLeave` to remaining members, and when the disconnecting member was leader follow with `onGroupGiveLeader` and `onCR` so the live client updates panel order, leader flags, and follow-chain immediately.

**mList linked list leader-first rule**: The client determines the group leader from `mList.head.obj`. `formatGroupForClient` must always place the leader character at the head of the linked list, regardless of the order in `g.Members`. The `groupList` setter traverses head→next→... and populates `groupAC` in traversal order, so the leader appears first in the panel.

**onGroupLeave field names**: The client `onGroupLeave` handler reads `obj.sid` and `obj.name` (not `oName`). Use `"name"` in the leave payload. The `onGroupGiveLeader` handler reads `obj.oName` and `obj.nName` for the transfer message.

**groupGiveLeader return value**: The client `giveLeaderResult` responder expects a Boolean (`true`/`false`), not a map. Return `true` on success, `false` on failure.

**Group movement refresh**: AFK return and leader promotion also need an immediate synthetic `onCR` using the current leader position plus `mList`, or the Flash client can keep the old follow chain until someone moves again.

**Leader movement persistence**: When the group leader moves, same-map non-AFK followers should have their saved server position updated to the leader's current coordinates even though the actual follow playback is still driven by `mList` on the client.

Leader-started PVE battles and random encounters now gather same-map, online, non-AFK living group members into one shared battle. AFK members stay out of the roster. Full-group join failures now actively send `onGroupCantJoin(..., 3)`.

**Leader transport follow-through**: Every leader-triggered map change pulls the non-AFK, non-battling group members with the leader. `sceneChange` (gate portal), `toMovable` (room-change teleport), `useItemGold` (map-transport item), and NPC `teleportToMap` / `teleportToPosition` all call `rtmputils.GroupTransportDeps.FollowLeaderToMap`, which runs the same leave-scene → move-scene → update-position → scene-enter sequence per member that the leader itself performs. The earlier `disbandPlainGroupForPersonalTeleport` behavior that dissolved plain groups on leader teleport has been removed — plain-group members are expected to ride along with the leader, and room groups are still never touched by teleport flows.

## Since 30 Dec 2026

- **Another channel ends the membership** (decision of Phan: "chuyển kênh phải bỏ hẳn PT"). `changeLine` calls `LeaveGroupForChannelChange` before the move, for plain groups and recruiting rooms. A leader who changes the channel leaves like any other leader: the next member leads, and a group of one ends.
- **Every way of leaving is one function**, `leavePlainGroup` in `leaving.go` (button, own teleport, lost connection, channel). When the leader goes, the others get `onGroupLeave`, then `onGroupJoined` with the full state, then `onGroupGiveLeader`.
- **Nobody is left standing.** A member on another map or channel than the leader steps aside by himself (`partStrays` in `strays.go`), whenever the group state goes out. The state also goes out after every map change of the leader. A member who taps to walk while the leader is elsewhere is freed the same way (`partFromFarLeader` in the scene handler).
- The leader cannot step aside. `reqAddGroup` only asks the leader, as `groupRequest` does.
- Coming back with a Sách Hồi Nhóm also changes the channel, puts the player in the right scene and sends the people there. Channel 0 is a real channel.
- **Flying**: whether a player is in the air is asked in `GetCharacterForClient` of the scene service. Before, only the scene handler added it, so a teleport by an item or an NPC drew the members on the ground. A member who follows a flying leader to another map flies too.
- **Heads of the members** (`ui/groupHeads.ts`, after `GroupInfoCanvas` and `GroupMemberCanvas`): below the effects at the top left, the leader first, grey with "Tạm rời" when away, hidden in fights, in a row on a low screen. A press opens the menu of `choicesOn` in `game/group.ts`: the leader gets "Thăng làm nhóm trưởng" and "Trục xuất" on others (only "Trục xuất" on who is away) and "Rời nhóm" on himself; a member gets "Tạm rời" or "Về nhóm", and "Rời nhóm". The tip asks `getGroupMemberPosistion` for map and place.
- **Flag of the leader** (`world/leaderFlag.ts`, picture `UI_LEADER_FLAG` = `ui/original/roomleader.webp`): the own group tells the scene through `PartyEvents.company`. Leaders of other groups are known from `isLeader` when they come into sight and from `mList` when they walk; bystanders hear of a change only at the next walk.
- **The leader leads the group into places** (`handlers/activity/followers.go`). The original client refuses a member's press on a person ("Nhóm trưởng, hãy nhấn vào {NPCName} đi", `NPCVIEW_S`), so the leader presses for all; the server side of the original is not in the source. Hành Lang Vô Tận (gate and every room), Mật Đạo, the waiting rooms of Ảo Cảnh, Kỳ Thạch (hall and square), Triple Town and the gates inside dungeons take along every member who stands on the map of the leader, is free and meets the same terms. The others stay, are told why, and the leader reads their names.
- **Not entered by the leader for others**: Ma Điện, Đoạt Bảo, the world boss, Đông Huyền arena and the race of Ảo Cảnh, because they use up a chance or a ticket of the player or are played alone. The members step aside and press for themselves.
- **Safety net** (`utils/group_settle.go`): 1.5 seconds after anybody of a group was moved by an event, a friend item or alone, whoever follows and stands on another map than the leader steps aside.
- **A member in a fight comes after the leader** (31 Dec, `utils/group_catch_up.go`). Phan walked through a gate at 23:13 while the invited member still fought another player: the member was left on the old map and set to "Tạm rời". Now the member stays in the group and is brought to the leader one second after `battlePlayEnd`. This also covers a member whose fight picture ends later than that of the leader. When the leader went on into an event meanwhile, the member steps aside, because events have terms of their own. Tried on the live server on 31 Dec with peak6 (leader) and peak4: with a fight the member came one second after its end, without a fight both went through at once, nobody was set to "Tạm rời".
