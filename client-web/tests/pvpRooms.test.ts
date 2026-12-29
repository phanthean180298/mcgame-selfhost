import { expect, test } from "vitest";
import { crowdOf, PvpRooms, ranksOf, roomOf } from "../src/game/pvpRooms.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

const seat = (cid: number, state = false): Value => ({ cid, name: `P${cid}`, level: 60, state });
const room = (id: number, memberList: Record<string, Value>): Value => ({ id, leaderId: 1, pass: "", memberList, limit: { lev: { min: 50, max: 180 } } });
function lobby(me: string): { rooms: PvpRooms; hear: (call: string, ...parts: Value[]) => void; sent: string[]; told: string[] } {
  const heard = new Map<string, (...parts: Value[]) => void>();
  const [sent, told]: [string[], string[]] = [[], []];
  const session = { me, listen: (call: string, act: (...parts: Value[]) => void) => heard.set(call, act), sendOnly: (call: string) => sent.push(call) } as unknown as Session;
  return { rooms: new PvpRooms(session, { tell: (words) => told.push(words), ask: (_title, _words, _yes, done) => done() }), hear: (call, ...parts) => heard.get(call)!(...parts), sent, told };
}
test("reads a room with its free places", () => {
  const one = roomOf(room(4, { "1": seat(1), "3": seat(3, true) }))!;
  expect([crowdOf(one), one.guests[1], one.guests[2]!.ready, one.min, one.max]).toEqual([2, undefined, true, 50, 180]);
  expect(roomOf(null)).toBeUndefined();
});
test("follows the rooms and starts only when everybody is ready", () => {
  const { rooms, hear, sent, told } = lobby("1");
  hear("onCreatePVPRoom", room(4, { "1": seat(1) }));
  hear("onAddRoomMember", room(4, { "1": seat(1), "2": seat(2) }));
  expect([rooms.leads, rooms.own!.id]).toEqual([true, 4]);
  rooms.ready();
  expect([sent, told.length]).toEqual([[], 1]);
  hear("onReadyOrCancel", { cid: 2, index: 2, state: true });
  rooms.ready();
  expect(sent).toEqual(["readyOrStartPVP"]);
  hear("onPushPVPQueue", 2);
  expect(rooms.waitsSince).toBeDefined();
  hear("onDelGroupMember", null, 4);
  expect(rooms.all.size).toBe(0);
});
test("answers an invitation and counts what a fight brought", () => {
  const { rooms, hear, sent } = lobby("2");
  hear("inviteByLeader", { cid: 1, index: 4, name: "P1" });
  expect(sent).toEqual(["sureInvite"]);
  hear("onRefreshPVPPoint", { score: 4, oldScore: 1, isWinner: true });
  hear("onRefreshPVPListRank", 0);
  expect([rooms.points, rooms.rank, rooms.reports[0]!.points, rooms.reports[0]!.won]).toEqual([4, 1, 3, true]);
});
test("puts last week's ranks in order and leaves out empty places", () => {
  expect(ranksOf({ "1": { name: "Tuấn", rank: "2", pnt: 80 }, "2": null, "3": { name: "Mai Anh", rank: 1, pnt: 120 } } as Value)).toEqual([{ name: "Mai Anh", points: 120 }, { name: "Tuấn", points: 80 }]);
  expect(ranksOf(null)).toEqual([]);
});
