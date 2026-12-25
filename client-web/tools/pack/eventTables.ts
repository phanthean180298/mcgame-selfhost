/** Tables, words and pictures of the event windows, cut out of the settings of the original program. One window is one entry. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CrystalData } from "../../src/game/crystals.ts";
import type { FigureData, ObsidianData } from "../../src/game/obsidian.ts";
import places from "./obsidianPlaces.json";
import { fileOf, pathOf, ROOT } from "./names.ts";

type Save = (name: string, words: string) => void;
type Share = (path: string, file: string) => void;

const predef = (): string => readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8");
const language = (): string => readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
/** A table that the program writes as one literal. */
export function literal<Shape>(source: string, name: string): Shape {
  const found = new RegExp(`const ${name}:(?:Object|Array) = ([\\[{][\\s\\S]*?[\\]}]);`).exec(source)?.[1];
  if (!found) throw new Error(`${name} is not in GamePredef.as`);
  return JSON.parse(found.replace(/\b0x[0-9A-F]+\b/gi, (hex) => String(Number(hex)))) as Shape;
}
/** The words of a list of the program. The last one written counts. */
export function wordsIn(source: string, name: string): readonly string[] {
  const all: string[] = [];
  for (const [, at, words] of source.matchAll(new RegExp(`\\b${name}\\[(\\d+)\\] = "((?:[^"\\\\]|\\\\.)*)"`, "g"))) all[Number(at)] = words!.replace(/<[^>]*>/g, "").replace(/\\n|\\r/g, "\n").replace(/\\(.)/g, "$1").trim();
  if (all.length === 0) throw new Error(`${name} is not in Language.as`);
  return Array.from(all, (words) => words ?? "");
}
function picture(code: number | string, share: Share): string {
  const path = pathOf(String(code));
  const file = path && fileOf(`icon/${path}`);
  if (!file) throw new Error(`${code} has no picture`);
  share(`icons/${path}`, file);
  return path;
}

const CRYSTAL_SKY = "4130220000897";
interface CrystalStep { readonly max: number; readonly num: number; readonly t: number; readonly v: number }
function packCrystals(save: Save, share: Share): void {
  const [settings, words] = [predef(), language()];
  const steps = literal<Record<string, Record<string, CrystalStep>>>(settings, "MAGIC_CRYSTAL_UP");
  const costs = literal<Record<string, { num: number }>>(settings, "MAGIC_CRYSTAL_ACTIVE");
  const icons = literal<Record<string, number>>(settings, "MAGIC_CRYSTAL_PROP_ICON");
  const names = wordsIn(words, "TIP_MONSTER_H");
  const pools = Object.keys(steps).map((at) => ({ name: names[steps[at]!["0"]!.t]!.replace(/\s*\+$/, ""), picture: picture(icons[at]!, share), cost: costs[at]!.num, steps: Object.values(steps[at]!).map(({ max, num, v }) => [max, num, v] as const) }));
  save("data/crystals.json", JSON.stringify({ sky: picture(CRYSTAL_SKY, share), pools, rules: wordsIn(words, "MAGIC_CRYSTAL_PANEL")[19]! } satisfies CrystalData));
}

/** The places of the corners were read from the running original: ten figures, and the second stage uses them again. */
const STAGE = 10;
type Bonuses = Readonly<Record<string, number>>;
interface Corner { readonly price: number; readonly gold: number; readonly area: readonly number[]; readonly aroundLine: readonly number[] }
function packObsidian(save: Save): void {
  const config = readFileSync(join(ROOT, "docs/client/view/view/compDragable/HeiYaoShiConfig.as"), "utf8");
  const corners = literal<Record<string, Record<string, Corner>>>(config, "POINT_FIGURE");
  const areas = literal<Record<string, Record<string, { readonly attribute: Bonuses }>>>(config, "TRIANGLE_FIGURE");
  const whole = literal<Record<string, Bonuses>>(config, "ALL_HEIYAOSHI");
  const listed = (bonuses: Bonuses): FigureData["whole"] => Object.entries(bonuses).map(([prop, amount]) => [Number(prop), amount] as const);
  const figures = Object.keys(corners).map((figure): FigureData => {
    const base = (Number(figure) - 1) % STAGE;
    const all = Object.entries(corners[figure]!);
    const having = (key: "area" | "aroundLine", id: number): readonly number[] => all.filter(([, corner]) => corner[key].includes(id)).map(([at]) => Number(at));
    const lines = Math.max(...all.flatMap(([, corner]) => corner.aroundLine));
    return {
      corners: all.map(([, { price, gold }], at) => [places[base]![at]![0]!, places[base]![at]![1]!, price, gold] as const),
      lines: Array.from({ length: lines }, (_, at) => having("aroundLine", at + 1)),
      areas: Object.entries(areas[base + 1]!).map(([id, { attribute }]) => ({ corners: having("area", Number(id)), gives: listed(attribute) })), whole: listed(whole[figure]!),
    };
  });
  const [rules] = [...language().matchAll(/HEIYAOSHI_PANEL\[1\] = "([^"]*)"/g)].slice(-1);
  save("data/obsidian.json", JSON.stringify({ figures, rules: rules![1]!.replace(/<[^>]*>/g, "").replace(/\\n/g, "\n") } satisfies ObsidianData));
}

export function packEventTables(save: Save, share: Share): void {
  packObsidian(save);
  packCrystals(save, share);
}
