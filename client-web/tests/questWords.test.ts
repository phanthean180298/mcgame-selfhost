import { expect, test } from "vitest";
import { healPrice, needColour, questColour, questLines, type Line, type Stock } from "../src/game/questWords.ts";
import { QuestState } from "../src/game/talk.ts";
import type { QuestFacts, QuestRow } from "../src/ui/data.ts";

const stock: Stock = { things: () => 3, pets: () => 0 };
const facts: QuestFacts = { type: 2, kind: "[Chính]", color: 0, pays: 2, from: ["Stoff", "Xuất Vân Thôn"], to: ["Anna", ""] };
const quest = (about: Partial<QuestFacts> = {}, needs: QuestRow[6] = []): QuestRow => ["Tên", "Việc", "", "", 0, 0, needs, [], { ...facts, ...about }];
const told = (lines: readonly Line[]): readonly string[] => lines.map((line) => line.map(({ words }) => words).join(""));

test("the needs, the giver and the taker stand in the order of the original", () => {
  const row = quest({ price: ["Bạc", 50] }, [["Thư", 1, "", 1, 9, 29], ["Sói", 5, "", 2, 7, 12], ["Mèo", 1, "", 3, 8, 12]]);
  const progress = { steps: [{ kind: 1, target: 7, done: 2, need: 5 }] } as never;
  expect(told(questLines(row, QuestState.taken, progress, stock, undefined))).toEqual([
    "Việc", "Yêu cầu nhiệm vụ: ", "　Bạc: 50", "　Thư (1/1)", "　Tiêu diệt Sói (2/5)", "　Bắt Mèo (0/1)", "NPC nhận nhiệm vụ: [Stoff][Xuất Vân Thôn]", "NPC trả nhiệm vụ: [Anna]",
  ]);
  expect(told(questLines(row, QuestState.done, undefined, stock, undefined))).toContain("　Tiêu diệt Sói (Hoàn thành)");
});
test("quests nobody gives tell where they come from", () => {
  const { from: _, ...rest } = facts;
  const alone = (about: Partial<QuestFacts>): QuestRow => ["Tên", "Việc", "", "", 0, 0, [], [], { ...rest, ...about }];
  expect(told(questLines(alone({}), QuestState.open, undefined, stock, undefined))[1]).toBe("Sử dụng vật phẩm đặc biệt để nhận");
  expect(told(questLines(alone({ type: 11 }), QuestState.open, undefined, stock, undefined))[1]).toBe("Nhiệm vụ xây bang");
  expect(told(questLines(alone({ type: 7 }), QuestState.open, undefined, stock, { name: "Trị An", done: 10, most: 10 }))[1]).toBe("Vòng: Trị An Số vòng: 10/10");
  expect(told(questLines(alone({ type: 9 }), QuestState.open, undefined, stock, undefined))).toEqual(["Việc", "NPC trả nhiệm vụ: [Anna]"]);
});
test("healing costs what is missing, less on low levels", () => {
  const whole = { level: 1, hp: 100, mostHp: 100, mp: 50, mostMp: 50 };
  expect(healPrice(whole, [1, 2380])).toBe(0);
  expect(healPrice({ ...whole, hp: 0, mp: 40 }, [1, 70000])).toBe(113);
  expect(healPrice({ ...whole, hp: 0 }, [1, 2380])).toBe(4);
});
test("a quest wears its own colour, a bounty the one that comes with it", () => {
  expect(questColour({ color: 3 }, quest({ color: 1 }))).toBe(3);
  expect(questColour({}, quest({ color: 1 }))).toBe(1);
  expect(questColour(undefined, undefined)).toBe(0);
});
test("a need wears the colour of how good it must be", () => {
  const thing = (quality: number): number => needColour(["Kiếm", 1, "", 1, 9, 19, 0, quality]);
  expect([0, 1, 6, 11, 16, 40].map(thing)).toEqual([0, 1, 2, 3, 4, 5]);
  expect([0, 12, 15, 19, 23].map((quality) => needColour(["Mèo", 1, "", 3, 8, 12, 0, quality]))).toEqual([0, 1, 2, 3, 4]);
});
