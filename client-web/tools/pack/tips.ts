/** What the explanations under the mouse say beyond names: the name tables of the original, the rules and prices of things, sets, skills and states. Run alone with "pnpm pictures tips". */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NameTables, SkillFacts, StateFacts, SuitFacts, ThingFacts } from "../../src/game/tips.ts";
import type { Title } from "../../src/game/titles.ts";
import { extraTables } from "./gearExtras.ts";
import { ROOT, rowsOf, type Row } from "./names.ts";
import { forOwnPet } from "./ownPet.ts";
import { salesOf } from "./shops.ts";

export const IN_FILE = 200;
const PET_GEAR = "9";
const MOST_CLASSES = 6;
const read = (name: string): string => readFileSync(join(ROOT, "docs/client", name), "utf8");
const count = (value: string | undefined): number => Number(value) || 0;
/** The texts are cut into lines for the narrow boxes of the original; only ends of sentences keep theirs. */
const flat = (words: string | undefined): string => (words ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/\\?\\r|\\n|\r/g, "\n").replace(/([.!?:;]?)[ \t]*\n\s*/g, (_, end: string) => (end ? `${end}\n` : " ")).trim();

function tables(): NameTables {
  const [predef, language] = [read("predef/GamePredef.as"), read("config/Language.as")];
  const words = new Map([...language.matchAll(/GAMEPREDEF_S\[(\w+)\] = "((?:[^"\\]|\\.)*)";/g)].map(([, at, text]) => [Number(at), text!]));
  const numbers = new Map([...predef.matchAll(/static (?:var|const) (\w+):u?int = (\w+);/g)].map(([, name, value]) => [name!, Number(value)]));
  const names = (table: string): Readonly<Record<string, string>> =>
    Object.fromEntries([...predef.matchAll(new RegExp(`\\b${table}\\[(\\w+)\\] = (?:Language\\.GAMEPREDEF_S\\[(\\w+)\\]|\\(Language\\.GAMEPREDEF_S\\[(\\w+)\\] \\+ "(\\w+)"\\)|"([^"]*)");`, "g"))]
      .map(([, key, plain, joined, end, own]) => [numbers.get(key!) ?? Number(key), own ?? `${words.get(Number(plain ?? joined)) ?? ""}${end ?? ""}`] as const));
  const list = (table: string): readonly string[] =>
    [...(new RegExp(`static var ${table}:Array = \\[([^\\]]*(?:\\[\\w+\\][^\\]]*)*)\\];`).exec(predef)?.[1] ?? "").matchAll(/GAMEPREDEF_S\[(\w+)\]|""/g)].map(([, at]) => (at ? words.get(Number(at)) ?? "" : ""));
  const grow = (table: string): readonly number[] => [...(new RegExp(`static var ${table}:\\* = \\{([^}]*)\\}`).exec(predef)?.[1] ?? "").matchAll(/"\d+":([\d.]+)/g)].map(([, value]) => Number(value));
  return {
    types: names("ITEM_TYPE_NAME"), positions: names("EQUIP_POSITION"), props: names("EQUIPT_PROP_NAME"), gems: names("JEWEL_PROP_NAME"), suits: names("EQUSUIT_PROP_NAME"), souls: names("EQUIPT_ACTIVE_NAME"),
    elements: names("ELEMENT_NAME"), elementColors: names("ELEMENT_COLOR"), petClasses: names("CREATURE_CLASS_NAME"), petQualities: list("CREATURE_QLEVEL"),
    skillKinds: list("SKILL_KIND_NAME"), skillTypes: names("SKILL_TYPE_NAME"), areas: names("SKILL_AREA_TYPE"), growth: { 1: grow("MW_HP_GROW_MAP"), 11: grow("MW_SPEED_GROW_MAP") },
  };
}
const inFiles = <Facts>(rows: readonly Row[], factsOf: (row: Row) => Facts): ReadonlyMap<number, Readonly<Record<string, Facts>>> => {
  const files = new Map<number, Record<string, Facts>>();
  for (const row of rows) {
    const file = Math.floor(count(row.id) / IN_FILE);
    files.set(file, { ...files.get(file), [row.id!]: factsOf(row) });
  }
  return files;
};
/** What the server takes away after its time. Everything else with a time in the table lasts for ever here. */
const TIMED: ReadonlySet<string> = new Set([...readFileSync(join(ROOT, "internal/domain/item/timed.go"), "utf8").matchAll(/(\d+): \d+/g)].map(([, id]) => id!));
const listed = (words: string | undefined): readonly string[] => (words ?? "").split("|").filter(Boolean);

export function packTips(save: (name: string, words: string) => void): void {
  const [gear, creatures] = [new Map(rowsOf("TBL_EQUIPT_TEMPLATE").map((row) => [row.id!, row])), new Map(rowsOf("TBL_CREATURE").map((row) => [row.id!, (row.name ?? "").trim()]))];
  const names = tables();
  /** For whom gear of pets is made: single pets by name, or whole classes. */
  const petsOf = (row: Row): string => {
    const single = listed(row.reqClassId).map((id) => creatures.get(id) ?? "").filter(Boolean);
    const classes = listed(row.reqClass);
    return single.length > 0 ? single.join(", ") : classes.length === MOST_CLASSES ? "Tất cả hệ" : classes.map((id) => names.petClasses[id] ?? "").filter(Boolean).join(", ");
  };
  const sales = salesOf(new Map(rowsOf("TBL_ITEM_TEMPLATE").map((row) => [row.id!, row])), rowsOf("TBL_SHOP_SLOT"), false);
  /** Some shops sell a thing for less than a quarter of its price, and then they buy it back for that. */
  const priceOf = (row: Row, gearRow: boolean): number => (gearRow || !sales[row.id!] || count(row.gold) > 0 ? count(row.price) : Math.min(count(row.price), sales[row.id!]! * 4 + 3));
  const thingOf = (row: Row, gearRow = false): ThingFacts => ({
    kind: count(row.kind), place: count(row.position), words: flat(row.description), info: flat(row.info), price: priceOf(row, gearRow), gold: count(row.gold), sold: count(row.tradable) > 0, endure: count(row.endureMax),
    ...(count(row.propType) > 0 && count(row.proplNum) > 0 ? { gem: [count(row.propType), count(row.proplNum)] as const } : {}),
    ...(count(row.activeEquipId) > 0 ? { partner: [count(row.activeEquipId), (gear.get(row.activeEquipId!)?.name ?? "").trim()] as const } : {}),
    ...(count(row.suitId) > 0 ? { suit: count(row.suitId) } : {}), ...(row.kind === PET_GEAR ? { pets: petsOf(row) } : {}), ...(!gearRow && TIMED.has(row.id!) ? { minutes: count(row.t) } : {}),
  });
  const suitOf = (row: Row): SuitFacts => ({ name: (row.name ?? "").trim(), words: flat(row.skillDescription), bonuses: [1, 2, 3, 4, 5].map((at) => [count(row[`suitProp${at}`]), count(row[`suitPropNum${at}`])] as const) });
  const skillOf = (row: Row): SkillFacts => ({
    level: count(row.level), type: count(row.type), guild: row.useEnv === "4", targets: count(row.targetNum), area: count(row.areaAttack), need: count(row.reqLevel), state: count(row.buffId), rounds: count(row.buffRound), rate: count(row.buffRate),
    words: flat(row.description), info: flat(row.info),
  });
  const stateOf = (row: Row): StateFacts => ({ level: count(row.level), words: flat(row.description), good: count(row.buff) > 0, code: row.codeName ?? "" });
  save("data/titles.json", JSON.stringify(Object.fromEntries(rowsOf("TBL_TITLE").map((row) => {
    const [color = "", before = "", after = ""] = (row.a ?? "").split("|");
    return [row.id!, { name: (row.n ?? "").trim(), words: flat(row.i), state: count(row.b), kind: count(row.k), color: `#${color.replace(/^0x/i, "").padStart(6, "0")}`, before, after } satisfies Title] as const;
  }))));
  save("data/tips/names.json", JSON.stringify(names));
  save("data/tips/extras.json", JSON.stringify(extraTables()));
  save("data/tips/suits.json", JSON.stringify(Object.fromEntries(rowsOf("TBL_EQUIPT_SUIT").map((row) => [row.id!, suitOf(row)]))));
  for (const [letter, files] of [["i", inFiles(rowsOf("TBL_ITEM_TEMPLATE"), (row) => thingOf(row))], ["e", inFiles([...gear.values()], (row) => thingOf(row, true))], ["s", inFiles(rowsOf("TBL_SKILL").map(forOwnPet), skillOf)], ["b", inFiles(rowsOf("TBL_BUFF"), stateOf)]] as const)
    for (const [file, rows] of files) save(`data/tips/${letter}${file}.json`, JSON.stringify(rows));
}
