import { expect, test } from "vitest";
import type { Value } from "../src/net/channel.ts";
import { addedBy, Fairies, lentBy, levelFor, orderValue, ownGrowth, pointsOf, qualityOf, sharesOf, stepOf, withSkill } from "../src/game/fairies.ts";
import type { Session } from "../src/game/session.ts";

const TABLE = [1, 50, 250, 700];
const raw = { id: 5, tid: 2, name: "", exp: 300, gexp: 700, doh: 6000, state: 0, binded: 0, ste: 12, steG: 1.4, sta: 10, staG: 1.1, agi: 9, agiG: 0.8, inte: 14, inteG: 1.9, ener: 8, enerG: 0.7, flag: { gnum: 17, en: 4 }, skillFlag: { s1: 40 }, skillConfig: { 0: { c0: 40 }, select: 0 } };
function house(answers: Readonly<Record<string, unknown>>) {
  const [heard, asked]: [Record<string, (...args: readonly Value[]) => void>, unknown[][]] = [{}, []];
  const session = { listen: (call: string, told: (...args: readonly Value[]) => void) => { heard[call] = told; }, ask: async (call: string, ...args: unknown[]) => { asked.push([call, ...args]); return answers[call] ?? {}; }, askQuiet: async (...call: unknown[]) => void asked.push(call as [string, ...unknown[]]) };
  return { fairies: new Fairies(session as unknown as Session), heard, asked };
}

test("levels, qualities and steps are those of the original", () => {
  expect([levelFor(0, TABLE), levelFor(49, TABLE), levelFor(250, TABLE), levelFor(9999, TABLE)]).toEqual([1, 1, 3, 4]);
  expect([stepOf(300, TABLE), stepOf(9999, TABLE)]).toEqual([{ now: 50, most: 450 }, undefined]);
  expect([0, 10, 11, 50].map(qualityOf)).toEqual([0, 0, 1, 4]);
});
test("a hungry fairy lends less, its own points stay", async () => {
  const { fairies } = house({ initCharFairy: [raw] });
  await fairies.read();
  const fairy = fairies.all.get(5)!;
  expect([ownGrowth(fairy, "ste"), addedBy(11), pointsOf(fairy, "ste", 3, 11)]).toEqual([1.4, 2.2, 19]);
  expect([sharesOf(11, 6000), sharesOf(11, 9000)]).toEqual([[25, 80], [25, 100]]);
  expect(lentBy(fairy, "ste", 3, 11)).toBe(4);
});
test("guarding binds, care counts down, and news of the server is taken over", async () => {
  const { fairies, heard, asked } = house({ initCharFairy: [raw], fairyGrowUp: { f: true, cri: 1, gnum: 16 } });
  await fairies.read();
  await fairies.guard(5, true);
  expect(await fairies.care(5, 1)).toBe(1);
  heard.onUpdateFairy!(5, "state", 1);
  expect(fairies.all.get(5)).toMatchObject({ bound: true, cares: 16, guards: true });
  expect(asked.slice(1)).toEqual([["changeFairyState", 5, 1], ["fairyGrowUp", 5, 1]]);
});
test("a raised skill takes the place of the old one in the lists", async () => {
  const { fairies, asked } = house({ initCharFairy: [raw], upFairySkill: { flag: true, sindex: "s1", skill: 41 } });
  await fairies.read();
  await fairies.raiseSkill(5, 1);
  const { skills, order } = fairies.all.get(5)!;
  expect([skills[0], order.lists[0]![0]]).toEqual([41, 41]);
  expect(asked.at(-1)![0]).toBe("fairySkillConfigChange");
  expect(orderValue(withSkill(order, 0, 0, 0))[0]).toMatchObject({ c0: -1 });
});
