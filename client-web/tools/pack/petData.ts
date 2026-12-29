/** What the pet windows need from the original's tables: the war beasts of the guard, their pictures and the guide texts. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Evolution, EvolutionData } from "../../src/game/petEvolution.ts";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMainMovie, readMovie } from "../../../client-demo/tools/original/swf.ts";
import type { SoulData, SoulRow } from "../../src/game/petSoul.ts";
import type { GuardData, GuardRow } from "../../src/game/petGuard.ts";
import { packAwaken, packFeathers } from "./growth.ts";
import { fileOf, original, pathOf, ROOT, rowsOf } from "./names.ts";

/** The board behind the beasts and the magic circle of every level, 1 to 5. */
const PICTURES = Array.from({ length: 7 }, (_, index) => String(4130220000810 + index));
/** The circle under a figure and the arrow between the two. */
const [CIRCLE, ARROW] = ["4130220000215", "4130220000217"] as const;
const EVOLVING = 10;
/** The magic circle that turns under the holy beast has a film for every level. Its parts, from the lowest up: the pale disc, the wheel, the star and the sign. */
const [CIRCLES, CIRCLE_FILM] = [["106016", "106017", "106018", "106019", "106020"], 16] as const;
const CIRCLE_PARTS = ["disc", "wheel", "star", "sign"] as const;
const [LAST_ROUND, LAST_STAGE] = [2, 9] as const;
const count = (value: string | undefined): number => Number(value) || 0;

function packCircles(save: (name: string, words: string) => void): void {
  CIRCLES.forEach((code, index) => {
    const art = new Library(readMovie(original(`resource/effect/EFF_PLAYER_${code}.swf`)!));
    const parts = art.stage(art.stage(CIRCLE_FILM)[0]!.id);
    CIRCLE_PARTS.forEach((name, at) => {
      const drawn = art.svg(parts[at]!.id);
      if (!drawn) throw new Error(`The ${name} of the circle ${code} has no picture`);
      save(`guard/${name}${index + 1}.svg`, drawn.source);
    });
  });
}

export function packPetData(save: (name: string, words: string) => void, share: (path: string, file: string) => void): void {
  const words = readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
  const read = (name: string, at: number): string => (new RegExp(`${name}\\[${at}\\] = "((?:[^"\\\\]|\\\\.)*)"`).exec(words)?.[1] ?? "").replace(/<[^>]*>/g, "").replace(/\\n/g, "\n").trim();
  const rows = rowsOf("TBL_PET_GUARD").map((row): readonly [string, GuardRow] => [`${row.sid}-${row.lev}`, [count(row.num), count(row.gold), [1, 2, 3, 4].map((place) => [count(row[`prop${place}`]), count(row[`propVal${place}`])] as const)]]);
  const pictures = PICTURES.map((code) => pathOf(code)!);
  for (const path of pictures) { const file = fileOf(`icon/${path}`); if (file) share(`icons/${path}`, file); }
  save("data/petGuard.json", JSON.stringify({ rows: Object.fromEntries(rows), pictures, guides: [read("PANEL_PETGUARD", 21), read("PANEL_PETGUARDINSIDE", 22)] } satisfies GuardData));
  packCircles(save);
  packTemplates(save);
  packEvolutions(save, share);
  packSouls(save);
  packFeathers(save, share);
  packAwaken(save, share);
}
/** What a pet that has not been given yet looks like, for bags that let the player pick one. */
const TOLD = ["useLv", "classId", "element", "catchable", "aptStrength", "aptAgility", "aptStamina", "aptIntelligence", "aptEnergy", "colorCode"] as const;
function packTemplates(save: (name: string, words: string) => void): void {
  const pets = rowsOf("TBL_CREATURE").filter(({ name, aptStrength }) => name?.trim() && count(aptStrength) > 0);
  save("data/petTemplates.json", JSON.stringify(Object.fromEntries(pets.map((row) => [row.id!, { name: row.name!.trim(), resCode: row.resCode ?? "", iconCode: row.iconCode ?? "", ...Object.fromEntries(TOLD.map((key) => [key, count(row[key])])) }]))));
}
/** Which pets can become something greater, how that looks, and how far each talent can go with all its feathers. */
function packEvolutions(save: (name: string, words: string) => void, share: (path: string, file: string) => void): void {
  const predef = readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8");
  /** Some numbers of the decompiled file are written in hexadecimal. */
  const steps = new Map([...predef.matchAll(/PET_ENVOLUTION_FEATHER_STEP\[(\d+)\]\[(\d)\] = (\[\[.*\]\]);/g)].map(([, id, talent, rows]) => [`${id}-${talent}`, (JSON.parse(rows!.replace(/0x[0-9A-Fa-f]+/g, (hex) => String(Number(hex)))) as readonly (readonly number[])[])[LAST_ROUND]?.[LAST_STAGE] ?? 0]));
  const creatures = new Map(rowsOf("TBL_CREATURE").map((row) => [row.id!, row]));
  const all = rowsOf("TBL_CREATURE_HANDBOOK").flatMap((entry): readonly (readonly [string, Evolution])[] => {
    const [before, after] = [creatures.get(entry.relateId ?? ""), creatures.get(entry.evolutionId ?? "")];
    if (!before || !after || count(before.classIds) !== EVOLVING) return [];
    const icon = after.iconCode && pathOf(after.iconCode);
    const file = icon && fileOf(`icon/${icon}`);
    if (icon && file) share(`icons/${icon}`, file);
    const talents = ["Strength", "Stamina", "Agility", "Intelligence", "Energy"].map((name, index) => { const now = Math.round(count(before[`apt${name}`]) * 1.2); return [now, now + (steps.get(`${after.id}-${index}`) ?? 0)] as const; });
    return [[before.id!, { entry: count(entry.id), to: count(after.id), looks: { ...Object.fromEntries(["id", "name", "resCode", "iconCode", "colorCode"].map((key) => [key, (after[key] ?? "").trim()])) }, talents }]];
  });
  const pictures = [CIRCLE, ARROW].map((code) => pathOf(code)!);
  for (const path of pictures) { const file = fileOf(`icon/${path}`); if (file) share(`icons/${path}`, file); }
  save("data/petEvolution.json", JSON.stringify({ pets: Object.fromEntries(all), pictures } satisfies EvolutionData));
}
const MAIN_MOVIE = "frontend/s/sv/6a41a5ba5c0006ab4e0c1321a2b05027";
const SOUL_RING = "com.qeedoo.ui.view.compDragable.PetSoulPanel_bgImage";
/** The soul gems with all their levels, and the ring they lie on. */
function packSouls(save: (name: string, words: string) => void): void {
  const rows = rowsOf("TBL_PET_SOUL").map((row): readonly [string, SoulRow] => {
    const icon = pathOf(row.iconCode ?? "") ?? "";
    return [row.id!, { name: (row.name ?? "").trim(), kind: count(row.propType), colour: count(row.color), level: count(row.level), need: count(row.upExp), about: (row.desc ?? "").trim(), icon, exp: count(row.exp), shards: count(row.type) === 1 ? count(row.reqChip) : 0 }];
  });
  const art = new Library(readMainMovie(join(ROOT, MAIN_MOVIE)));
  const ring = art.svg(art.names.get(SOUL_RING) ?? 0);
  if (!ring) throw new Error(`${SOUL_RING} is not in the main movie`);
  save("souls/ring.svg", ring.source);
  save("data/petSouls.json", JSON.stringify({ rows: Object.fromEntries(rows), ring: "souls/ring.svg" } satisfies SoulData));
}
