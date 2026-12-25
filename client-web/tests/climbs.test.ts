import { expect, test, vi } from "vitest";
import { Climbing, type Hands } from "../src/climbing.ts";
import { beatenIn, guardOf, nextFloor, nextTrial, owedOf, roomOf, trialsOf } from "../src/game/climbs.ts";

test("the next floor waits until the player has its level", () => {
  expect([nextFloor("tower", 0, 60), nextFloor("tower", 3, 60), nextFloor("tower", 3, 61), nextFloor("tower", 400, 999)]).toEqual([1, undefined, 4, undefined]);
  expect([nextFloor("corridor", 1, 88), nextFloor("corridor", 1, 87), nextFloor("corridor", 11, 999)]).toEqual([2, undefined, undefined]);
});
test("the words of the keepers tell the beaten floors", () => {
  expect(beatenIn("Số tầng đã khiêu chiến: 12\nTầng cao nhất: 40")).toBe(12);
  expect(beatenIn("Tiến độ khiêu chiến : Tầng 3")).toBe(3);
  expect(beatenIn("Bạn nhận 5 vàng")).toBeUndefined();
});
test("the ninth floor is fought in the first room", () => { expect([roomOf(1), roomOf(8), roomOf(9), guardOf(80)]).toEqual([79, 86, 79, 2302]); });
test("trials open one after another and stop with the tries", () => {
  const trials = (n: number, kt = {}, a = {}) => trialsOf({ m: 5, n, kt, a });
  expect(nextTrial(trials(0), 170)).toBe(1);
  expect(nextTrial(trials(0, { 1: "x", 2: "x" }), 170)).toBe(3);
  expect(nextTrial(trials(0, { 1: "x", 2: "x" }), 140)).toBe(2);
  expect(nextTrial(trials(5), 170)).toBeUndefined();
  expect(owedOf(trials(0, { 1: "x", 2: "x" }, { 1: 1 }))).toEqual([2]);
});

function hands(level: number, state: { map: number; beaten: number; wins: number }) {
  const calls: string[] = [];
  const session = {
    self: { level },
    askKeeper: () => Promise.resolve(`Tiến độ khiêu chiến : Tầng ${state.beaten}`),
    choose: (func: string) => {
      calls.push(func);
      if (func === "hmt_tele_515_1135") state.map = 515;
      if (func === "hmt_exit_1136") state.map = 38;
      if (func === "hlvt_resume") state.map = roomOf(state.beaten + 1);
      if (func === "hlvt_next") state.map += 1;
      if (func === "hlvt_old_city") state.map = 30;
      return Promise.resolve(null);
    },
  };
  const all = { session, map: () => state.map, say: vi.fn(), ask: (_: string, call: () => Promise<unknown>) => call(), order: async (_: string, call: () => Promise<unknown>) => { await call(); }, walkTo: () => Promise.resolve(), arrive: () => Promise.resolve(),
    fight: () => { if (state.wins > 0) { state.wins -= 1; state.beaten += 1; } return Promise.resolve(); } } as unknown as Hands;
  return { all, calls };
}
async function climb(kind: "tower" | "corridor", all: Hands): Promise<number> {
  const climbing = new Climbing();
  let steps = 1;
  while (await climbing.step(kind, all)) { steps += 1; if (steps > 50) throw new Error("never ends"); }
  return steps;
}
test("the tower is climbed up to the player's level, then left", async () => {
  const state = { map: 38, beaten: 0, wins: 99 };
  const { all, calls } = hands(60, state);
  await climb("tower", all);
  expect([state.map, state.beaten, calls.filter((one) => one === "hmt_trans_252_1136").length]).toEqual([38, 3, 3]);
});
test("a floor that was not won ends the climb", async () => {
  const state = { map: 38, beaten: 0, wins: 1 };
  const { all, calls } = hands(100, state);
  await climb("tower", all);
  expect([state.beaten, calls.filter((one) => one === "hmt_trans_252_1136").length]).toEqual([1, 2]);
});
test("the corridor goes from room to room and ends with the bag at the gate", async () => {
  const state = { map: 30, beaten: 0, wins: 99 };
  const { all, calls } = hands(90, state);
  await climb("corridor", all);
  expect(calls).toEqual(["hlvt_resume", "hlvt_fight", "hlvt_next", "hlvt_fight", "hlvt_old_city", "hlvt_award"]);
});
