/** The tips under the mouse: the numbers of the original, and where they stand on a screen. */
import { expect, test } from "vitest";
import { ownedOf, type Owned } from "../src/game/items.ts";
import { backLine, basics, costWords, gemLines, holeLine, locked, materialLine, skillLines, soulAwake, type NameTables, type SkillFacts, type ThingFacts } from "../src/game/tips.ts";
import { spotFor } from "../src/ui/hoverSpot.ts";

const names: NameTables = {
  types: {}, positions: {}, props: { 1: "Giới hạn HP", 4: "Công vật lý", 8: "Chính xác" }, gems: { 1: "Lực" }, suits: {}, souls: {}, elements: {}, elementColors: {}, petClasses: {}, petQualities: [],
  skillKinds: ["", "Chủ động", "Bị động", "Trạng thái"], skillTypes: { 3: "Ma pháp" }, areas: { 1: "Hàng ngang" }, growth: { 1: [1, 1.4] },
};
const facts: ThingFacts = { kind: 1, place: 3, words: "", info: "", price: 103, gold: 0, sold: true, endure: 100 };
const gear = (news: Partial<Owned>): Owned => ({ id: 1, equipment: true, template: 1, place: 3, count: 1, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [], ...news });

test("only the main numbers grow with the stars", () => {
  const thing = gear({ stars: 1, mains: 1, bonuses: [[4, 100], [8, 50]] });
  expect(basics(thing, facts, names).map(({ words, value }) => `${words}${value}`)).toEqual(["Công vật lý: 110", "Chính xác: 50"]);
  expect(basics(gear({ stars: 1, mains: 1, bonuses: [[1, 100]] }), { ...facts, place: 15 }, names)[0]).toMatchObject({ value: "140", after: " (100)" });
});
test("the share of a locked thing is grey until it is locked", () => {
  expect(locked(gear({ fixed: [[4, 7]] }), names)[1]).toEqual({ words: "Trang bị này có Công vật lý: ", value: "7%", tone: "off" });
  expect(locked(gear({ fixed: [[4, 7]], bound: true }), names)[1]!.tone).toBeUndefined();
});
test("gems of one kind are added up, and holes tell what may be done", () => {
  expect(gemLines([[1, 10], [1, 15]], names)[1]!.value).toBe("25");
  expect(holeLine(gear({ gems: [5, 0] }), facts)!.words).toBe("Có thể khảm nạm bảo thạch, Có thể dùng kim cương để đục lỗ");
  expect(holeLine(gear({ gems: Array.from({ length: 10 }, () => 5) }), facts)).toBeUndefined();
});
test("only a gem adds its number to a fighter, a material of pets and a bag tell their own", () => {
  const line = (type: number, prop: number, amount: number): string | undefined => { const one = materialLine(type, [prop, amount], names); return one && one.words + (one.value ?? ""); };
  expect([line(503, 1, 12), line(507, 3, 5), line(507, 2, 2), line(507, 1, 1), line(517, 601, 30), line(521, 1, 1)]).toEqual(["Lực: 12", "Tăng hệ số: 0.05", "Tẩy tủy đan: Xảo", undefined, "Số ô: 30", undefined]);
});
test("a soul wakes with its worn partner of the same element", () => {
  const one = gear({ element: 2 });
  const partner = gear({ id: 2, template: 9, place: 4, element: 2 });
  const about: ThingFacts = { ...facts, partner: [9, "Ngoa"] };
  expect(soulAwake(one, about, new Map([[1, one], [2, partner]]))).toBe(true);
  expect(soulAwake(one, about, new Map([[1, one], [2, { ...partner, place: 2101 }]]))).toBe(false);
});
test("shops pay a quarter, and 1 for what costs gold", () => {
  expect(backLine(facts, false).value).toBe("25 Bạc");
  expect(backLine({ ...facts, gold: 5 }, true).value).toBe("1 N.phiếu");
  expect(backLine({ ...facts, sold: false }, true).words).toBe("Không thể bán");
});
test("a skill tells its cost, and a need that is not met is red", () => {
  expect([costWords(0.29, 0), costWords(40, 0), costWords(0, 100)]).toEqual(["MP cần: 29%", "MP cần: 40", "Tiêu hao SP: 100"]);
  const skill: SkillFacts = { level: 2, type: 3, guild: false, targets: 3, area: 1, need: 30, state: 1, rounds: 2, rate: 60, words: "", info: "" };
  const lines = skillLines(skill, [1, 40, 0], names, { name: "Choáng", level: 1, words: "Không hành động", good: false, code: "" }, { level: 10, hero: 1, mana: 20, things: new Map() });
  expect(lines.slice(0, 5)).toEqual([{ words: "Cấp: 2" }, { words: "Loại: Chủ động-Ma pháp" }, { words: "Mục tiêu: 3 [Hàng ngang]" }, { words: "MP cần: 40", tone: "bad" }, { words: "Cấp độ cần: 30", tone: "bad" }]);
  expect(lines.map(({ words }) => words)).toContain("Tỷ lệ: 60%");
});
test("holes without a gem are kept, closed ones are not", () => {
  expect(ownedOf({ id: 1, type: 18, tid: 5, t1: 77, t2: 0, t3: -1, mainProp1: 4, mainPropNum1: 9, endureLeft: "3", endureMax: "5" })).toMatchObject({ gems: [77, 0], mains: 1, endure: [3, 5] });
});
test("a tip stays on the screen and changes sides at its edge", () => {
  const [tip, screen] = [{ width: 200, height: 300 }, { width: 1000, height: 600 }];
  expect(spotFor({ x: 100, y: 100 }, tip, screen, false)).toEqual({ left: 130, top: 110 });
  expect(spotFor({ x: 900, y: 500 }, tip, screen, false)).toEqual({ left: 690, top: 296 });
  expect(spotFor({ x: 100, y: 500 }, tip, screen, true)).toEqual({ left: 4, top: 172 });
});
