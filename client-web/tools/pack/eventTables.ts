/** Tables, words and pictures of the event windows, cut out of the settings of the original program. One window is one entry. */
import { packCourse } from "./courseTable.ts";
import { packDecorations } from "./decoTable.ts";
import { packWardrobe } from "./wardrobeTable.ts";
import { packFair } from "./fairTable.ts";
import { packGuildLand } from "./guildTable.ts";
import { packSmallGames } from "./smallGamesTable.ts";
import { packTrueSoul } from "./trueSoulTable.ts";
import { packPointShops } from "./pointShops.ts";
import { packGameRules } from "./gameRules.ts";
import { packSeals } from "./sealTable.ts";
import { packRealm } from "./realmTable.ts";
import { packPrayers } from "./prayerTable.ts";
import { packFields } from "./fieldTable.ts";
import { packCarvings } from "./carvingTable.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CrystalData } from "../../src/game/crystals.ts";
import { SHAPE_KINDS, type FigureData, type ObsidianData, type Stroke } from "../../src/game/obsidian.ts";
import found from "./obsidianPlaces.json";
import type { ComboData, HeartData, HeartFamily } from "../../src/game/hearts.ts";
import type { StoneData } from "../../src/game/petStones.ts";
import { language, literal, picture, predef, wordsIn, type Save, type Share } from "./eventParts.ts";
import { ROOT, rowsOf } from "./names.ts";
import { packCards, packFurnace, packTrials } from "./trialTables.ts";
import { packExplorer, packKyLinh, packSpirits } from "./spiritTables.ts";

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
/** The places in the window of the original, which keeps them in its program. */
interface Places { readonly corners: readonly (readonly [number, number])[]; readonly lines: readonly Stroke[]; readonly areas: readonly (readonly [number, number])[]; readonly sign: readonly [number, number] }
const places = found as unknown as readonly Places[];
/** The first of the dark triangles that point up, and of those that point down. */
const [UP, DOWN] = [2080130103003, 2080130105003];
const shapeOf = (picture: number): number => (picture < DOWN ? picture - UP : SHAPE_KINDS + picture - DOWN);
type Bonuses = Readonly<Record<string, number>>;
interface Corner { readonly price: number; readonly gold: number; readonly area: readonly number[]; readonly aroundLine: readonly number[] }
function packObsidian(save: Save): void {
  const config = readFileSync(join(ROOT, "docs/client/view/view/compDragable/HeiYaoShiConfig.as"), "utf8");
  const corners = literal<Record<string, Record<string, Corner>>>(config, "POINT_FIGURE");
  const areas = literal<Record<string, Record<string, { readonly attribute: Bonuses; readonly AResNum: number }>>>(config, "TRIANGLE_FIGURE");
  const whole = literal<Record<string, Bonuses>>(config, "ALL_HEIYAOSHI");
  const listed = (bonuses: Bonuses): FigureData["whole"] => Object.entries(bonuses).map(([prop, amount]) => [Number(prop), amount] as const);
  const figures = Object.keys(corners).map((figure): FigureData => {
    const base = (Number(figure) - 1) % STAGE;
    const all = Object.entries(corners[figure]!);
    const having = (key: "area" | "aroundLine", id: number): readonly number[] => all.filter(([, corner]) => corner[key].includes(id)).map(([at]) => Number(at));
    const here = places[base]!;
    return {
      corners: all.map(([, { price, gold }], at) => [...here.corners[at]!, price, gold] as const),
      lines: here.lines.map((_, at) => having("aroundLine", at + 1)), strokes: here.lines, sign: here.sign,
      areas: Object.entries(areas[base + 1]!).map(([id, { attribute, AResNum }]) => ({ corners: having("area", Number(id)), gives: listed(attribute), shape: shapeOf(AResNum), at: here.areas[Number(id) - 1]! })), whole: listed(whole[figure]!),
    };
  });
  const [rules] = [...language().matchAll(/HEIYAOSHI_PANEL\[1\] = "([^"]*)"/g)].slice(-1);
  save("data/obsidian.json", JSON.stringify({ figures, rules: rules![1]!.replace(/<[^>]*>/g, "").replace(/\\n/g, "\n") } satisfies ObsidianData));
}

/** Hearts of one kind stand one after the other in the table, from the plainest colour to the best. */
function packHearts(save: Save, share: Share): void {
  const numbers = (words: string): readonly number[] => words.split("|").map(Number).filter((one) => one > 0);
  const families: HeartFamily[] = [];
  let last = -1;
  for (const row of rowsOf("TBL_CREATUREH_HEART").toSorted((one, two) => Number(one.id) - Number(two.id))) {
    const [id, color, amount, exp] = [row.id, row.color, row.propnum, row.exp].map(Number) as [number, number, number, number];
    const family = families.at(-1);
    if (family && id === last + 1 && family.first + color - family.color === id && family.name === row.name) families[families.length - 1] = { ...family, amounts: [...family.amounts, amount], melts: [...family.melts, exp] };
    else families.push({ first: id, color, name: row.name!, picture: picture(row.iconCode!, share), kind: Number(row.type), prop: Number(row.propType), words: (row.desc ?? "").replace(/<[^>]*>/g, "").replace(/\\n/g, "\n").replace(/\\"/g, '"'), amounts: [amount], melts: [exp] });
    last = id;
  }
  const combos: Record<string, ComboData> = {};
  for (const row of rowsOf("TBL_CREATUREH_COMBINE").toSorted((one, two) => Number(one.id) - Number(two.id))) {
    const [family, color] = [Math.floor(Number(row.id) / 10), Number(row.id) % 10];
    const before = combos[family];
    const amounts = [...(before?.amounts ?? [])];
    amounts[color - 1] = Number(row.pNum1);
    combos[family] = { name: row.name!, kinds: numbers(row.typeCombine!), lines: numbers(row.lineCombine!), prop: Number(row.propType1), amounts, most: Math.max(before?.most ?? 0, Number(row.maxNum)) };
  }
  const vessels = Object.fromEntries(rowsOf("TBL_CREATUREH_CONTAIN").map((row) => [row.id!, { name: row.name!, dust: Number(row.exp), gold: Number(row.goldNum), rate: Number(row.num) / 10_000, lines: numbers(row.line!) }]));
  const holes = Object.fromEntries(rowsOf("TBL_CREATUREH_POINT").map((row) => [row.id!, { diamonds: Number(row.num), level: DIAMOND_LEVELS.indexOf(Number(row.quality)) + 1, gold: Number(row.goldnum), kind: Number(row.type) }]));
  save("data/hearts.json", JSON.stringify({ families, combos, vessels, holes } satisfies HeartData));
  console.log(families.length, "kinds of hearts,", Object.keys(combos).length, "combinations");
}
/** The colour numbers of diamonds from level 1 to 5. */
const DIAMOND_LEVELS = [0, 1, 6, 11, 16];

/** The skills a stone can get: some make a skill of the pet stronger, the others always work. */
const ALWAYS = { first: 60_901, last: 60_938 };
function packPetStones(save: Save, share: Share): void {
  const stones = Object.fromEntries(rowsOf("TBL_PET_STONE").map((row) => [row.id!, { name: row.name!, picture: picture(row.iconCode!, share), level: Number(row.level), next: Number(row.nextId), prop: Number(row.propType), amount: Number(row.propNum), silver: Number(row.costSil), melts: Number(row.resolveNum), isEnergy: Number(row.energyFlag) === 1 }]));
  const all = new Map(rowsOf("TBL_SKILL").map((row) => [Number(row.id), row]));
  const skills = Object.fromEntries([...all].flatMap(([id, row]) => {
    const better = Number(row.exStoneSid) || 0;
    if (better <= 0 && (id < ALWAYS.first || id > ALWAYS.last)) return [];
    return [[id, { name: row.name!, words: (all.get(better)?.description ?? row.description ?? "").replace(/<[^>]*>/g, "").replace(/\\n/g, "\n"), isActive: better > 0 }]];
  }));
  const words = (at: number): string => { const [found] = [...language().matchAll(new RegExp(`PET_STONE_PANEL\\[${at}\\] = (.*);`, "g"))].slice(-1); return [...found![1]!.matchAll(/"([^"]*)"/g)].map(([, part]) => part).join("").replaceAll("\\n", "\n"); };
  save("data/petStones.json", JSON.stringify({ stones, skills, rules: [38, 39, 40, 41, 42].map(words), guide: words(44) } satisfies StoneData));
  console.log(Object.keys(stones).length, "pet stones,", Object.keys(skills).length, "skills of stones");
}

export function packEventTables(save: Save, share: Share): void {
  packExplorer(save, share);
  packSpirits(save, share);
  packKyLinh(save);
  packFurnace(save);
  packTrials(save, share);
  packCards(save, share);
  packCarvings(save, share);
  packRealm(save, share);
  packSeals(save, share);
  packPrayers(save);
  packFields(save, share);
  packGameRules(save);
  packPointShops(save);
  packTrueSoul(save, share);
  packSmallGames(save, share);
  packFair(save, share);
  packCourse(save, share);
  packWardrobe(save, share);
  packDecorations(save, share);
  packPetStones(save, share);
  packHearts(save, share);
  packObsidian(save);
  packCrystals(save, share);
  packGuildLand(save, share);
}
