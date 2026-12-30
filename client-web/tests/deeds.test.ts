import { expect, test } from "vitest";
import { Deeds, typesOf, type Achievement } from "../src/game/achievements.ts";
import { Diary, stateOf, type Task } from "../src/game/daily.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

const deed = (id: number, points: number, pays = 0): Achievement => ({ id, name: `${id}`, info: "", detail: "", prize: "", kind: 1, type: 101, color: 0, points, pays, show: 2, needs: [[id, "", 10]] });
function fake(answers: Record<string, Value> = {}) {
  const heard = new Map<string, (...parts: Value[]) => void>();
  const session = { listen: (call: string, act: (...parts: Value[]) => void) => heard.set(call, act), ask: async (call: string) => answers[call] ?? {} } as unknown as Session;
  return { session, say: (call: string, ...parts: Value[]) => heard.get(call)!(...parts) };
}
test("keeps finished achievements, their steps and their prizes", async () => {
  const { session, say } = fake({ getAchieveAward: { flag: true } });
  const deeds = new Deeds(session);
  say("onChooseCharactor", { achieveLog: { 1: 1_700_000_000_000, 2: 5 }, achieveReqLog: { 2: { done: 0, progress: 4 } }, takeAchieveAwardLog: {}, cData: { achPnt: 30 } });
  const all = [deed(3, 5), deed(2, 10), deed(1, 50, 1)];
  expect(deeds.list(all, () => true).map(({ id }) => id)).toEqual([1, 3, 2]);
  expect(deeds.reached(all[1]!, all[1]!.needs[0]!)).toBe(4);
  expect(deeds.mayTake(all[2]!)).toBe(true);
  await deeds.take(all[2]!);
  expect(deeds.mayTake(all[2]!)).toBe(false);
  say("onUpdateAchieve", 1, 3, { done: 1_800_000_000_000, achPnt: 35 });
  expect([deeds.points, deeds.latest(all, 1)[0]!.id]).toEqual([35, 3]);
});
test("finds the types of a kind", () => { expect(typesOf(4)).toEqual([401, 402, 403, 404]); });
test("tells whether something of today is on", () => {
  const friday = (hours: number, minutes = 0): Date => new Date(2026, 11, 25, hours, minutes);
  expect(stateOf("5|19:00-20:10", friday(18))).toBe("Chưa mở");
  expect(stateOf("5|19:00-20:10", friday(20))).toBe("Đã mở");
  expect(stateOf("5|19:00-20:10", friday(20, 10))).toBe("Đã kết thúc");
  expect(stateOf("4|19:00-20:10", friday(19))).toBeUndefined();
  expect(stateOf("-1|00:00-23:59", friday(23, 59))).toBe("Đã mở");
});
test("puts finished tasks last and hears new points", async () => {
  const task = (id: number, most: number): Task => ({ id, name: "", info: "", points: 1, most, place: id });
  const { session, say } = fake({ getCharDiaryData: { 1: 1, 2: 1, act: 12, ad: false }, getTodayOnlineTime: { t: 65 } });
  const diary = new Diary(session);
  await diary.load();
  expect(diary.list([task(1, 1), task(2, 3)]).map(({ id }) => id)).toEqual([2, 1]);
  say("updateDiaryData", { id: "2", val: 3, act: 14, num: 2 });
  expect([diary.points, diary.isDone(task(2, 3)), diary.online]).toEqual([14, true, 65]);
});
