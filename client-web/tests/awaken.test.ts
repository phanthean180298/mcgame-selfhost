import { expect, test } from "vitest";
import * as game from "../src/game/awaken.ts";
import type { Session } from "../src/game/session.ts";

const step = (points: number, gives: game.Step["gives"]): game.Step => ({ name: "", level: 80, items: 10, money: 1, points, rate: 50, gives });
const talent: game.Talent = { id: 1001, hero: 4, place: 2, name: "", words: ["a", "b"], icon: "", cost: 1, most: 2, need: 3, codes: ["S1", "S2"] };
const data: game.AwakenData = { steps: [step(0, [[1, 100]]), step(1, [[4, 1.255], [62, 0.01]]), step(2, [[1, 50]])], talents: [talent], rules: "", ground: "", medals: [] };

test("the steps so far are summed up, percentages apart", () => {
  expect(game.sumOf(3, data)).toEqual({ plain: [[1, 150], [4, 1.255]], parts: [[62, 0.01]] });
  expect([game.gainWords([1, 150]), game.gainWords([34, 2.46]), game.gainWords([62, 0.0125])]).toEqual(["HP+150", "Miễn Tử+2.46", "Tăng STVL Cuối+1.25%"]);
  expect(game.pointsOf(1, data)).toBe(3);
});
test("one more star shines with every step, and a finished sense opens the next figure", () => {
  expect([0, 1, 10, 11, 12, 76, 77].map(game.figureOf)).toEqual([[1, 1], [1, 2], [1, 11], [2, 1], [2, 2], [7, 11], [7, 11]]);
});
test("a talent stands in its place and says why it cannot change", () => {
  expect(game.talentsOf(4, data).map((one) => one?.id)).toEqual([undefined, 1001, undefined, undefined, undefined, undefined]);
  expect(game.whyNotLower({}, talent)).toBe("Chưa học được thiên phú này");
  expect(game.whyNotRaise({ awakenPoint: 0 }, talent)).toBe("Điểm giác ngộ không đủ, không thể học");
  expect(game.whyNotRaise({ awakenPoint: 1, awakenPointUsed: 2 }, talent)).toBe("Để học cần có 3 điểm giác ngộ");
  expect(game.whyNotRaise({ awakenPoint: 1, awakenPointUsed: 3, awakenPointDict: { S1: 2 } }, talent)).toBe("Thiên phú này đã đạt cấp cao nhất");
  expect(game.whyNotRaise({ awakenPoint: 1, awakenPointUsed: 3 }, talent)).toBe("");
});
test("missing gold is asked for, a lost try only keeps the better chance", async () => {
  const learned: unknown[] = [];
  const answers = [{ needGold: 50 }, { success: false, itemNum: 10, awakenAdd: 2 }, { success: true, awakenLevel: 5, awakenPoint: 1, awakenAdd: 0 }, null];
  const session = { askPlain: () => Promise.resolve(answers.shift()), learnSouls: (news: unknown) => learned.push(news) } as unknown as Session;
  expect(await game.awake(session, true)).toBe(50);
  for (let tries = 0; tries < 3; tries += 1) expect(await game.awakeBought(session)).toBeUndefined();
  expect(learned).toEqual([{ awakenAdd: 2 }, { awakenAdd: 0, awakenLevel: 5, awakenPoint: 1 }]);
});
