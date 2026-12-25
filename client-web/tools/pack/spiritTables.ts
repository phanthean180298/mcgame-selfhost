/** Tables of the medals of the explorer and of the spirits of war. */
import type { ExplorerData } from "../../src/game/explorer.ts";
import { KINDS, SPIRITS, type SpiritData } from "../../src/game/warSpirits.ts";
import type { Bonus } from "../../src/game/items.ts";
import { language, picture, wordsIn, type Save, type Share } from "./eventParts.ts";
import type { KyLinhData } from "../../src/game/kyLinh.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, rowsOf } from "./names.ts";

type Row = Readonly<Record<string, string | undefined>>;
const PROPS = 8;
const bonuses = (row: Row, prop: string, amount: string): readonly Bonus[] =>
  Array.from({ length: PROPS }, (_, at) => [Number(row[`${prop}${at + 1}`]) || 0, Number(row[`${amount}${at + 1}`]) || 0] as const).filter(([kind]) => kind > 0);

const FIRST_DARK = 4130220001051;
const FIRST_LIT = 4130220001061;
export function packExplorer(save: Save, share: Share): void {
  const all = language();
  const [panel, tips] = [wordsIn(all, "EXPLORER_MEDAL_PANEL"), wordsIn(all, "EXPLORER_MEDAL_TIPS")];
  const steps = rowsOf("TBL_EXPLORER_MEDAL").toSorted((one, other) => Number(one.id) - Number(other.id)).map((row) => ({ name: row.name!, cost: Number(row.cost), gives: bonuses(row, "propType", "propNum") }));
  const medals = Array.from({ length: 10 }, (_, at) => ({ name: panel[12 + at]!, dark: picture(FIRST_DARK + at, share), lit: picture(FIRST_LIT + at, share), words: tips[at]! }));
  const names = Object.fromEntries(wordsIn(all, "EXPLORER_MEDAL_PROP").flatMap((name, prop) => (name ? [[prop, name.replace(/\s*\+\s*$/, "")]] : [])));
  save("data/explorer.json", JSON.stringify({ steps, medals, names, tips: tips.slice(11, 14), rules: panel[10]! } satisfies ExplorerData));
}

const SHOWN = [4130220000674, 4130220000675, 4130220000676, 4130220000677, 4130220000678, 4130220000679, 4130220000693, 4130220000694];
const TITLES = 200;
const EMBLEMS = 100;
const ICONS: Readonly<Record<number, number>> = { 1: 4130220000680, 4: 4130220000681, 6: 4130220000682, 11: 4130220000683, 13: 4130220000684, 14: 4130220000690, 31: 4130220000685, 61: 4130220000691, 59: 4130220000688, 60: 4130220000689, 62: 4130220000686, 63: 4130220000687 };
export function packSpirits(save: Save, share: Share): void {
  const rows = new Map(rowsOf("TBL_WAR_SPRITE").map((row) => [Number(row.id), row]));
  const spirits = Array.from({ length: SPIRITS }, (_, at) => ({
    name: rows.get(1000 + (at + 1) * 100)!.name!, picture: picture(SHOWN[at]!, share), title: picture(SHOWN[at]! + TITLES, share), emblem: picture(SHOWN[at]! + EMBLEMS, share),
    steps: KINDS.map((_, kind) => Array.from({ length: 11 }, (_, level) => {
      const row = rows.get((kind + 1) * 1000 + (at + 1) * 100 + level)!;
      if (Number(row.level) !== level) throw new Error(`${row.id} is not step ${level}`);
      return { stones: Number(row.costNum), gold: Number(row.costGold), gives: bonuses(row, "pT", "pN") };
    })),
  }));
  const all = language();
  const names = Object.fromEntries(wordsIn(all, "WAR_SPRITE_PROP").flatMap((name, prop) => (name ? [[prop, name.replace(/:.*$/, "")]] : [])));
  save("data/warSpirits.json", JSON.stringify({ spirits, names, icons: Object.fromEntries(Object.entries(ICONS).map(([prop, code]) => [prop, picture(code, share)])), sources: wordsIn(all, "PRS_PANEL").slice(45, 47) } satisfies SpiritData));
}

/** Which lines each kind of gear can get stands in the window itself. */
export function packKyLinh(save: Save): void {
  const source = readFileSync(join(ROOT, "docs/client/view/view/compDragable/QiLingPanel.as"), "utf8");
  const found = /qiLingPlan:Object = (\{[\s\S]*?\});/.exec(source)?.[1];
  if (!found) throw new Error("qiLingPlan is not in QiLingPanel.as");
  const plans = Object.values(JSON.parse(found) as Record<string, Record<string, { readonly t: number }>>).map((plan) => Object.values(plan).map(({ t }) => t));
  const words = wordsIn(language(), "QILING_PANEL");
  save("data/kyLinh.json", JSON.stringify({ plans, rules: words[22]!, gains: words.slice(15, 21) } satisfies KyLinhData));
}
