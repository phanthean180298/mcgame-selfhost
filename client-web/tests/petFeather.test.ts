import { expect, test } from "vitest";
import * as game from "../src/game/petFeather.ts";
import type { Session } from "../src/game/session.ts";

const KIND = 1407;
const rows = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], [20, 21, 22, 23, 24, 25, 26, 27, 28, 30]];
const data: game.FeatherData = { steps: { [KIND]: [rows, rows, rows, rows, rows] }, contract: [{ exp: 100, stones: 1, gives: [0.27, 0.13, 0.13, 0.13], extra: [0.13, 0.07, 0.07, 0.07] }], guides: [], ring: "", lock: "", eggs: [], seal: "" };
const pet = { id: 5, tid: KIND, envoInfo: { envo: 1, round: 0, stage: 4 } };

test("prices, odds and the safe stage belong to the stage of the pet, and the last stage asks for nothing", () => {
  const now = { round: 1, stage: 5 };
  expect([game.pointsFor(now), game.goldFor(now), game.prayersFor(now), game.oddsOf(now), game.nextSafe(now)]).toEqual([150, 2800, 8, 18, 6]);
  const last = { round: 2, stage: 9 };
  expect([game.isDone(last), game.pointsFor(last), game.oddsOf(last)]).toEqual([true, 0, undefined]);
});
test("the ninth stage of a round leads into the next round, only the last round keeps it", () => {
  expect(game.nextStage({ round: 0, stage: 8 })).toEqual({ round: 1, stage: 0 });
  expect(game.nextStage({ round: 2, stage: 8 })).toEqual({ round: 2, stage: 9 });
  expect(game.gainOf(KIND, 0, { round: 0, stage: 8 }, data)).toEqual([8, 2]);
  expect(game.gainOf(KIND, 0, { round: 2, stage: 9 }, data)).toEqual([30, 0]);
});
test("eggs change their colour with the round", () => {
  expect([game.eggAt(0, { round: 0, stage: 1 }), game.eggAt(1, { round: 0, stage: 1 }), game.eggAt(1, { round: 1, stage: 1 }), game.eggAt(0, { round: 2, stage: 1 })]).toEqual([0, undefined, 0, 2]);
});
test("a lost try is an answer: the pet falls back and the words say so", async () => {
  const kept: unknown[] = [];
  const answer = { num: 1, pid: 5, success: false, round: 0, stage: 3 };
  const session = { askPlain: (...asked: unknown[]) => { kept.push(asked); return Promise.resolve(answer); }, keepPet: (...news: unknown[]) => kept.push(news) } as unknown as Session;
  expect(await game.raise(session, pet, true)).toBe("Vũ Hóa thất bại, giảm xuống Cảnh Giới 1 cấp 3");
  expect(kept).toEqual([["toPetFeather", 5, true], [5, { envoInfo: { envo: 1, round: 0, stage: 3 } }]]);
  expect(game.resultWords({ round: 0, stage: 8 }, { success: true, round: 1, stage: 0 })).toBe("Vũ Hóa thành công, tăng 1 Cảnh Giới!");
});
test("a refusal changes nothing", async () => {
  const session = { askPlain: () => Promise.resolve(null), keepPet: () => { throw new Error("kept"); } } as unknown as Session;
  expect(await game.raiseByGold(session, pet)).toBeUndefined();
});
test("a hunter gets more from a contract, and level 0 gives nothing", () => {
  const [hp] = game.CONTRACTS;
  expect([game.percentOf(hp!, 0, 5, data), game.percentOf(hp!, 1, 4, data), game.percentOf(hp!, 1, 5, data)]).toEqual([0, 0.27, 0.4]);
});
test("a stronger contract is kept beside the others", async () => {
  let news: unknown;
  const session = { self: { contractPet: { speed: 3 } }, ask: () => Promise.resolve({ type: 1, newLvl: 2, newExp: 40 }), learnSouls: (one: unknown) => { news = one; } } as unknown as Session;
  await game.strengthen(session, game.CONTRACTS[0]!, false);
  expect(news).toEqual({ contractPet: { speed: 3, hp: 2, hpExp: 40 } });
});
