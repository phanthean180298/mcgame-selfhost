/** What the windows of feathers, contracts and awakening need from the original: their tables, words and pictures. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Animation } from "../../../client-demo/tools/original/movies.ts";
import { NODE, SENSES, type AwakenData, type Step, type Talent } from "../../src/game/awaken.ts";
import type { FeatherData } from "../../src/game/petFeather.ts";
import { keepColours } from "./eventParts.ts";
import { fileOf, original, pathOf, ROOT, rowsOf, type Row } from "./names.ts";

type Save = (name: string, words: string) => void;
type Share = (path: string, file: string) => void;
const count = (value: string | undefined): number => Number(value) || 0;
const plain = (words: string): string => keepColours(words).replace(/<[^>]*>/g, "").replace(/\\n/g, "\n").replace(/ {2,}/g, " ").trim();
const language = (): string => readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
const TALENTS = 5;
const [RING, LOCK, SEAL] = ["4130220000212", "4130220000218", "4130220002073"] as const;
const EGGS = ["4130220000209", "4130220000210", "4130220000211"] as const;
/** One of the vessels of a contract. All of them are made of the same three pictures. */
const VESSEL = "2080130102010";
const VESSEL_PARTS = ["liquid", "wave", "glass"] as const;
const [SKY, FIGURES] = [4130220002000, 2080130102000] as const;

function shared(code: string, share: Share): string {
  const path = pathOf(code);
  const file = path && fileOf(`icon/${path}`);
  if (!file) throw new Error(`${code} has no picture`);
  share(`icons/${path}`, file);
  return `icons/${path}`;
}
function film(code: string): Animation {
  const path = pathOf(code);
  const file = path && (original(path) ?? original(`resource/${path}`));
  if (!file) throw new Error(`${code} has no film`);
  return new Animation(file);
}
/** The original is drawn dot by dot; larger windows look better with smooth pictures. */
const smooth = (drawn: string): string => drawn.replaceAll("image-rendering:pixelated", "");

/** Every picture a drawing paints with, as a drawing of its own together with the mask that cuts it out. */
function partsIn(drawn: string): readonly string[] {
  return [...drawn.matchAll(/<pattern [^>]*width="([\d.]+)" height="([\d.]+)"[^>]*>(.*?)<\/pattern>/gs)].map(([, width, height, inside]) => {
    const mask = /mask="url\(#(\w+)\)"/.exec(inside!)?.[1];
    const cut = mask ? new RegExp(`<mask id="${mask}".*?</mask>`, "s").exec(drawn)![0] : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${cut}</defs>${inside}</svg>`;
  });
}

export function packFeathers(save: Save, share: Share): void {
  const predef = readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8");
  /** Some numbers of the decompiled file are written in hexadecimal. */
  const rows = [...predef.matchAll(/PET_ENVOLUTION_FEATHER_STEP\[(\d+)\]\[(\d)\] = (\[\[.*\]\]);/g)].map(([, id, talent, all]) => [id!, Number(talent), JSON.parse(all!.replace(/0x[0-9A-Fa-f]+/g, (hex) => String(Number(hex)))) as readonly (readonly number[])[]] as const);
  const steps = Object.fromEntries([...new Set(rows.map(([id]) => id))].map((id) => [id, Array.from({ length: TALENTS }, (_, talent) => rows.find(([one, other]) => one === id && other === talent)![2])]));
  const four = (row: Row, name: string): readonly number[] => [1, 2, 3, 4].map((type) => count(row[`${name}${type}`]));
  const contract = [...rowsOf("TBL_PET_CONTRACT")].sort((one, two) => count(one.id) - count(two.id)).map((row) => ({ exp: count(row.reqExp), stones: count(row.reqNum), gives: four(row, "propNum"), extra: four(row, "extraNum") }));
  const guides = (JSON.parse(/PET_EVOLUTION_PANEL_U\[4\] = (\["1\.Pet.*?"\]);/s.exec(language())![1]!) as readonly string[]).map(plain);
  const drawn = smooth(film(VESSEL).frame(1)!.toString());
  partsIn(drawn).forEach((part, index) => save(`contract/${VESSEL_PARTS[index]}.svg`, part));
  save("data/petFeathers.json", JSON.stringify({ steps, contract, guides, ring: shared(RING, share), lock: shared(LOCK, share), eggs: EGGS.map((code) => shared(code, share)), seal: shared(SEAL, share) } satisfies FeatherData));
}

export function packAwaken(save: Save, share: Share): void {
  const steps = [...rowsOf("TBL_AWAKENING")].sort((one, two) => count(one.id) - count(two.id)).map((row): Step => ({
    name: row.name ?? "", level: count(row.reqLevel), items: count(row.itemNum), money: count(row.money), points: count(row.points), rate: count(row.rate),
    gives: [1, 2].map((place) => [count(row[`prop${place}`]), count(row[`propNum${place}`])] as const).filter(([prop]) => prop > 0),
  }));
  const talents = rowsOf("TBL_AWAKENING_SKILL").map((row): Talent => ({
    id: count(row.id), hero: count(row.reqClass), place: count(row.position), name: (row.name ?? "").trim(), words: (row.description ?? "").split("|").map(plain), icon: shared(row.iconCode ?? "", share),
    cost: count(row.costPoints), most: count(row.maxLevel), need: count(row.reqPoints), codes: (row.skillCodeName ?? "").split("|"),
  }));
  const medals = SENSES.map((_, index) => [1, 2].map((kind) => shared(String(SKY + (index + 1) * 10 + kind), share)) as [string, string]);
  SENSES.forEach((_, sense) => {
    const figure = film(String(FIGURES + sense + 1));
    for (let picture = 1; picture <= NODE; picture += 1) save(`awaken/${sense + 1}-${picture}.svg`, smooth(figure.frame(picture)!.toString()));
  });
  const rules = plain(/AWAKEN_PANEL\[12\] = "((?:[^"\\]|\\.)*)"/.exec(language())![1]!);
  save("data/awaken.json", JSON.stringify({ steps, talents, rules, ground: shared(String(SKY), share), medals } satisfies AwakenData));
}
