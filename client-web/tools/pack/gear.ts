/** What the workshop needs: recipes, the next gem of every gem, what may be changed on gear, and the guides of the original. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Craft, GearRow, Recipe } from "../../src/game/workshop.ts";
import type { PetRow } from "../../src/game/workshopPet.ts";
import { ROOT, rowsOf, type Row } from "./names.ts";

const MAKABLE = "1";
const GEM = "503";
/** Weapons, second hands, clothes, jewels and talismans: the kinds the server lets into the workshop. */
const GEAR_KINDS = new Set(["1", "2", "3", "4", "12"]);
const PET_KIND = "9";
const TREASURES = new Set(["56", "57"]);
const GUIDES = { star: 36, gem: 39, mix: 42, grow: 44, hole: 46, soul: 72, petStar: 87, petLevel: 88, petColor: 89, petBind: 98 } as const;
const count = (value: string | undefined): number => Number(value) || 0;

function recipeOf(row: Row): Recipe {
  const needs = [1, 2, 3].map((place) => [count(row[`requireItem${place}`]), count(row[`requireNum${place}`])] as const);
  return [count(row.id), (row.name ?? "").trim(), count(row.type), count(row.reqLevel) || count(row.itemLevel), (row.reqClass ?? "").split("|").filter(Boolean).map(Number), needs];
}
const rowOf = (row: Row): GearRow => [Math.min(10, count(row.holeNum) || 10), count(row.activePropType) > 0 ? 1 : 0];

const petOf = (row: Row): PetRow => [count(row.reqLevel), Math.max(0, count(row.nextEquTid)), !TREASURES.has(row.position!) ? 0 : /^\|.*\|$/.test(row.reqClassId ?? "") ? 2 : 1];

function guidesOf(): Craft["guides"] {
  const words = readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
  const read = (at: number): string => {
    const line = new RegExp(`EQUIPTFUNCPANEL_S\\[${at}\\] = "((?:[^"\\\\]|\\\\.)*)"`).exec(words)?.[1] ?? "";
    return line.replace(/<[^>]*>/g, "").replace(/\\n/g, "\n").replace(/^Hướng dẫn:\s*/, "").trim();
  };
  return Object.fromEntries(Object.entries(GUIDES).map(([name, at]) => [name, read(at)])) as Craft["guides"];
}

export function packGear(save: (name: string, words: string) => void): void {
  const gear = rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ kind }) => GEAR_KINDS.has(kind!));
  const recipes = gear.filter(({ makable }) => makable === MAKABLE).map(recipeOf).filter(([, , , , , needs]) => needs.some(([, wanted]) => wanted > 0));
  const gems = rowsOf("TBL_ITEM_TEMPLATE").filter(({ type }) => type === GEM).map((row) => [row.id!, [count(row.nextJewelTid), count(row.gold)]] as const);
  const all: Craft = { recipes: recipes.sort((one, two) => one[3] - two[3]), gems: Object.fromEntries(gems), gear: Object.fromEntries(gear.map((row) => [row.id!, rowOf(row)])), pet: Object.fromEntries(rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ kind }) => kind === PET_KIND).map((row) => [row.id!, petOf(row)])), guides: guidesOf() };
  save("data/workshop.json", JSON.stringify(all));
}
