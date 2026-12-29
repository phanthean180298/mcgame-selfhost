import { expect, test } from "vitest";
import { foreignWords } from "../tools/pack/letters.ts";
import { rowsOf } from "../tools/pack/names.ts";

test("finds words in Chinese and leaves Vietnamese and the brackets of names alone", () => {
  expect(foreignWords("Danh Hiệu Đức 6 【Tiến Hóa】 ღ★")).toEqual([]);
  expect(foreignWords("tên: 德国称号6")).toEqual(["tên: 德国称号"]);
  expect(foreignWords("ダブル")).toHaveLength(1);
});

test("the texts the player reads are packed in Vietnamese", () => {
  const read = { TBL_BUFF: ["name", "description"], TBL_SKILL: ["name", "description", "info"], TBL_ITEM_TEMPLATE: ["name", "description", "info"], TBL_QUEST: ["name", "info", "startText", "completeText"], TBL_PET_SOUL: ["name", "desc"], TBL_NPC: ["name", "onServiceText"], TBL_CREATURE: ["name", "msg"] };
  for (const [table, columns] of Object.entries(read))
    for (const row of rowsOf(table)) for (const column of columns) expect(foreignWords(row[column] ?? ""), `${table} ${row.id} ${column}`).toEqual([]);
});
