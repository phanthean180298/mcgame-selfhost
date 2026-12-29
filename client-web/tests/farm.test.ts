import { expect, test } from "vitest";
import { farmOf, gainWords, harvest, plant, plotPrice, raidOf, raidWords, readyPlots, standingOf, stateOf, stored, take, type Mineral } from "../src/game/farm.ts";
import type { Session } from "../src/game/session.ts";

const NOW = 1_000_000;
const farm = farmOf({
  farm: { cid: "7", name: "An", exp: "60", farmNum: "3" }, lv: 40,
  mine: { 1: { id: "2", num: "90", maxNum: "100", time: 5, havestFlag: false }, 2: { id: "2", num: "100", maxNum: "100", time: NOW + 1, havestFlag: true } },
});
const answering = (news: unknown): Session => ({ askFor: () => Promise.resolve(news) }) as unknown as Session;

test("every plot is ready, resting, open, next to open or closed", () => {
  expect([1, 2, 3, 4, 5].map((place) => stateOf(farm, place, NOW))).toEqual(["ready", "rests", "open", "next", "closed"]);
  expect(stateOf(farm, 2, NOW + 1)).toBe("open");
  expect(readyPlots(farm, NOW)).toEqual([1]);
});
test("a manor rises only with full experience, and never above level 5", () => {
  expect(standingOf(59)).toEqual({ level: 1, most: 60, plots: 4, price: undefined });
  expect(standingOf(60).price).toBe(400_000);
  expect(standingOf(61)).toMatchObject({ level: 2, price: undefined });
  expect(standingOf(5000)).toMatchObject({ level: 5, plots: 16, price: undefined });
});
test("a new plot has its price until the level allows no more", () => {
  expect(plotPrice(farm)).toBe(60_000);
  expect(plotPrice({ ...farm, plots: 4 })).toBeUndefined();
});
test("planting, harvesting and taking change only their own plot", async () => {
  const mineral = { id: 5, count: 100 } as Mineral;
  const planted = await plant(answering({ f: true, exp: "61", fid: 3, mid: 5, time: 9 }), farm, 3, mineral);
  expect([planted.exp, planted.growths.get(3)?.mineral, planted.growths.size]).toEqual([61, 5, 3]);
  await expect(plant(answering({ fail: true, time: 9 }), farm, 2, mineral)).rejects.toThrow("thời gian chờ");
  const reaped = await harvest(answering({ f: true, coldTime: NOW + 60 }), farm, 1);
  expect(stateOf(reaped, 1, NOW)).toBe("rests");
  const [robbed, raid] = await take(answering({ name: "An", result: 1, id: 18, num: 9 }), farm, 1);
  expect([robbed.growths.get(1)?.count, raidWords(raid, "Gỗ")]).toEqual([81, "Khiêu chiến thành công An, nhận 9 Gỗ."]);
  expect(farm.growths.get(1)?.count).toBe(90);
});
test("a lost visit takes nothing", async () => {
  const [same, raid] = await take(answering({ name: "An", result: 2 }), farm, 1);
  expect([same, raidWords(raid, "")]).toEqual([farm, "Khiêu chiến An thất bại."]);
  expect(raidWords(raidOf({ result: 2, guest: true, name: "Bình" }), "")).toBe("Bạn đã đánh bại Bình, bảo vệ thành công tài nguyên.");
});
test("a visit keeps the number of its fight only when it can be seen again", () => {
  expect([raidOf({ result: 1, bid: "7" }).fight, raidOf({ result: 1, bid: "7", noreplay: true }).fight, raidOf({ result: 1, bid: "0" }).fight]).toEqual(["7", "", ""]);
});
test("planting tells the experience it brought", () => { expect([gainWords(60, 61), gainWords(61, 61)]).toEqual(["Tăng 1 điểm kinh nghiệm trang viên", "Đã đủ kinh nghiệm trang viên"]); });
test("the store follows the news of single places", () => {
  const store = stored(new Map(), { 0: { tid: "7", num: "100", c: 0 }, 1: { tid: "18", num: "5", c: 0 } });
  expect([...stored(store, { 0: null, 2: { tid: "22", num: "3" } }).keys()]).toEqual([1, 2]);
  expect(store.size).toBe(2);
});
