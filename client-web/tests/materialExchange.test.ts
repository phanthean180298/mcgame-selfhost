/** The merchant guild in four cities: what each exchange asks and pays, as packed for the quest window. */
import { expect, test } from "vitest";
import { exchanged, questFacts } from "../tools/pack/quests.ts";
import { rowsOf } from "../tools/pack/names.ts";
import { exchangesOf } from "../tools/pack/auto.ts";

const pays: Readonly<Record<string, readonly [city: string, first: number, original: number, points: number]>> = {
  "411": ["Đông Huyền Thành", 2769, 6, 6], "463": ["Tiên Lạp Thành", 2774, 8, 6], "425": ["Tinh Linh Thành", 3155, 30, 30], "457": ["Bàng Bối Thành", 3160, 40, 30],
};
const rows = rowsOf("TBL_QUEST");

test("twenty exchanges pay ten times the original and still ask their points", () => {
  const [change, facts] = [exchanged(), questFacts()];
  const changed = rows.filter((row) => change(row).moneyNum !== row.moneyNum);
  expect(changed).toHaveLength(20);
  for (const row of changed) {
    const [city, first, original, points] = pays[row.startNpc!]!;
    expect(Number(row.id) - first).toBeLessThan(5);
    expect(Number(row.moneyNum)).toBe(original);
    const now = change(row);
    expect(now.moneyNum).toBe(String(original * 10));
    expect(now.startText).toContain(`đổi lấy ${original * 10} kim phiếu`);
    expect(facts(now)).toMatchObject({ pays: 3, price: ["Điểm Năng Nổ", points] });
    expect(facts(now).to?.[1]).toBe(city);
  }
});

test("the automatic player knows the material, its colour and the points of all twenty", () => {
  const needs = new Map(rowsOf("TBL_QUEST_REQUIRE").map((row) => [row.qid!, [row]]));
  const all = exchangesOf(rows, needs);
  expect(Object.keys(all)).toHaveLength(20);
  expect([all[2769], all[2774], all[3155], all[3160]]).toEqual([[22, 3, 6], [23, 3, 6], [22, 4, 30], [23, 4, 30]]);
});
