/** What the workshop needs: recipes, the next gem of every gem, what may be changed on gear, and the guides of the original. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Craft, GearRow, Recipe } from "../../src/game/workshop.ts";
import type { Charge, MagicRow } from "../../src/game/workshopMagic.ts";
import type { PetRow } from "../../src/game/workshopPet.ts";
import { TOP_LEVEL, type Dish } from "../../src/game/lifeSkill.ts";
import type { RefitRow, SublimeRow } from "../../src/game/workshopRefit.ts";
import type { FeatherRow, FormulaRow, WingRow } from "../../src/game/workshopWing.ts";
import { ROOT, rowsOf, type Row } from "./names.ts";

const MAKABLE = "1";
const GEM = "503";
/** Weapons, second hands, clothes, jewels and talismans: the kinds the server lets into the workshop. */
const GEAR_KINDS = new Set(["1", "2", "3", "4", "12"]);
const MAGIC_KIND = "8";
const MAIN_WEAPON = "800";
const [WING_KIND, FEATHER_KIND, FORMULA] = ["13", "14", "1400"];
const PET_KIND = "9";
const TREASURES = new Set(["56", "57"]);
const GUIDES = { star: 36, gem: 39, mix: 42, grow: 44, hole: 46, soul: 72, petStar: 87, petLevel: 88, petColor: 89, petBind: 98, petReset: 142, magicLevel: 90, magicApart: 91, magicRepair: 92, magicRefine: 143, magicSkill: 93, magicMove: 96, magicReset: 112, magicRank: 144,
  level: 48, quality: 73, name: 50, element: 51, bind: 57, apart: 63, sublime: 161, sublimeElement: 171, petSublime: 175, petElement: 176 } as const;
const WING_GUIDES = { wingJoin: 20, wingRoll: 45, wingBind: 46, wingHole: 47, wingStar: 82, featherUp: 80, featherSet: 81, featherMix: 99 } as const;
const count = (value: string | undefined): number => Number(value) || 0;

function recipeOf(row: Row): Recipe {
  const needs = [1, 2, 3].map((place) => [count(row[`requireItem${place}`]), count(row[`requireNum${place}`])] as const);
  return [count(row.id), (row.name ?? "").trim(), count(row.type), count(row.reqLevel) || count(row.itemLevel), (row.reqClass ?? "").split("|").filter(Boolean).map(Number), needs];
}
const rowOf = (row: Row): GearRow => [Math.min(10, count(row.holeNum) || 10), count(row.activePropType) > 0 ? 1 : 0];

const petOf = (row: Row): PetRow => [count(row.reqLevel), Math.max(0, count(row.nextEquTid)), !TREASURES.has(row.position!) ? 0 : /^\|.*\|$/.test(row.reqClassId ?? "") ? 2 : 1];
const magicOf = (row: Row): MagicRow => [row.type === MAIN_WEAPON ? 1 : 0, Number(row.color), count(row.mainPropNum1), count(row.mainPropNum2)];
function chargesOf(): Craft["charges"] {
  const all = new Map<string, (readonly [level: number, charge: Charge])[]>();
  for (const row of rowsOf("TBL_ARTIFACT")) all.set(row.tid!, [...(all.get(row.tid!) ?? []), [count(row.level), [count(row.propNum1), count(row.propNum2), count(row.itemNum), count(row.spiritNum), count(row.rate)]]]);
  return Object.fromEntries([...all].map(([weapon, rows]) => [weapon, rows.sort(([one], [two]) => one - two).map(([, charge]) => charge)]));
}
const wingOf = (row: Row): WingRow => [count(row.mainPropNum1), count(row.mainPropNum2), count(row.propNum1), count(row.propNum2), count(row.bindPropNum)];
const featherOf = (row: Row): FeatherRow => [count(row.type), count(row.color), Math.max(0, count(row.nextJewelTid)), [row.i1, row.i2, row.i3].map(count).filter((prop) => prop > 0)];
const formulaOf = (row: Row): FormulaRow => [count(row.nextJewelTid), count(row.i1), count(row.i2)];
/** The places whose sublimation raises the attack; the others raise life and speed. */
const ATTACKS = new Set(["3", "6", "7", "8", "9", "11", "50", "51", "52", "56"]);
const refitOf = (row: Row): RefitRow => [count(row.reqLevel) || count(row.itemLevel), Math.max(0, count(row.nextEquTid)), ATTACKS.has(row.position!) ? 1 : 0, recipeOf(row)[5]];
const sublimeOf = (table: string): readonly SublimeRow[] => [...rowsOf(table)].sort((one, two) => count(one.id) - count(two.id))
  .map((row) => [count(row.itemNum1), count(row.itemNum2), count(row.rate), count(row.propNum1), count(row.propNum2), count(row.propNum3), count(row.propNum4), Math.round(count(row.elementNum) * 1e4) / 100]);

const [COOK_BOOK, MEDICINE_BOOK] = ["21", "22"];
/** The names say "how to cook" and "formula of" before every dish. */
const TEACHES = /^(Sách Dạy Nấu|Công Thức) /;
function dishesOf(book: string): readonly Dish[] {
  const things = new Map(rowsOf("TBL_ITEM_TEMPLATE").map((row) => [row.id!, row]));
  return rowsOf("TBL_SKILL").filter(({ type, level }) => type === book && count(level) <= TOP_LEVEL).map((row): Dish => {
    const { i1, n1, i2, n2, i3, n3 } = things.get(row.useItemId!)!;
    return [count(row.id), row.name!.replace(TEACHES, ""), count(row.level), count(row.useItemId), Math.max(0, count(row.useItemType)), [[count(i1), count(n1)], [count(i2), count(n2)], [count(i3), count(n3)]]];
  }).sort((one, two) => one[0] - two[0]);
}

function guidesOf(): Craft["guides"] {
  const words = readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
  const read = (list: string, at: number): string => {
    const line = new RegExp(`${list}\\[${at}\\] = (["'])((?:(?!\\1)[^\\\\]|\\\\.)*)\\1`).exec(words)?.[2] ?? "";
    return line.replace(/<font[^>]*color=\\?['"]?(#\w{6})[^>]*>(.*?)<\/font>/gi, "{$1|$2}").replace(/<[^>]*>/g, "").replace(/\\n/g, "\n").replace(/^(Hướng dẫn:)\s*/, "$1\n").trim();
  };
  const all = (list: string, guides: Readonly<Record<string, number>>) => Object.entries(guides).map(([name, at]) => [name, read(list, at)] as const);
  return Object.fromEntries([...all("EQUIPTFUNCPANEL_S", GUIDES), ...all("WING_PANEL_U", WING_GUIDES)]) as Craft["guides"];
}

export function packGear(save: (name: string, words: string) => void): void {
  const gear = rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ kind }) => GEAR_KINDS.has(kind!));
  const recipes = gear.filter(({ makable }) => makable === MAKABLE).map(recipeOf).filter(([, , , , , needs]) => needs.some(([, wanted]) => wanted > 0));
  const gems = rowsOf("TBL_ITEM_TEMPLATE").filter(({ type }) => type === GEM).map((row) => [row.id!, [count(row.nextJewelTid), count(row.gold)]] as const);
  const feathers = rowsOf("TBL_ITEM_TEMPLATE").filter(({ kind }) => kind === FEATHER_KIND);
  const all: Craft = { recipes: recipes.sort((one, two) => one[3] - two[3]), gems: Object.fromEntries(gems), gear: Object.fromEntries(gear.map((row) => [row.id!, rowOf(row)])), pet: Object.fromEntries(rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ kind }) => kind === PET_KIND).map((row) => [row.id!, petOf(row)])),
    magic: Object.fromEntries(rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ kind }) => kind === MAGIC_KIND).map((row) => [row.id!, magicOf(row)])), charges: chargesOf(),
    refits: Object.fromEntries(rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ kind }) => GEAR_KINDS.has(kind!) || kind === PET_KIND).map((row) => [row.id!, refitOf(row)])), sublime: { gear: sublimeOf("TBL_SUBLIMATION"), pet: sublimeOf("TBL_SUBLIMATION_PET") },
    wings: Object.fromEntries(rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ kind }) => kind === WING_KIND).map((row) => [row.id!, wingOf(row)])),
    feathers: Object.fromEntries(feathers.filter(({ type }) => type !== FORMULA).map((row) => [row.id!, featherOf(row)])), formulas: Object.fromEntries(feathers.filter(({ type }) => type === FORMULA).map((row) => [row.id!, formulaOf(row)])), life: { cook: dishesOf(COOK_BOOK), medicine: dishesOf(MEDICINE_BOOK) }, guides: guidesOf() };
  save("data/workshop.json", JSON.stringify(all));
}
