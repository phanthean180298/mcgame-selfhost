/** Weapons, wings and flyers: which pictures there are, where wings hang on each figure, what maps have a sky, and the clouds. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Library } from "../../../client-demo/tools/original/pictures.ts";
import { readMainMovie } from "../../../client-demo/tools/original/swf.ts";
import type { WingPlaces, WornData } from "../../src/game/worn.ts";
import type { Save } from "./eventParts.ts";
import { ROOT, rowsOf } from "./names.ts";

const PLACES = new Set(["3", "14", "22"]);
const CODES = ["resCode", "resCodeMale", "resCodeFemale", "resCodeMale2", "resCodeFemale2", "wavCode"] as const;
const VIEW = "docs/client/view/view/compGameStage/CreatureView.as";
const TABLES = { stand: "WING_CLASS_OFFSET", run: "WING_RUN_OFFSET", rideStand: "WING_MOUNT_CLASS_OFFSET", rideRun: "WING_MOUNT_RUN_OFFSET" } as const;
const MAIN_MOVIE = "frontend/s/sv/6a41a5ba5c0006ab4e0c1321a2b05027";
const CLOUDS: Readonly<Record<string, string>> = { cloud1: "ResManager_CLOUD1", cloud3: "ResManager_CLOUD3", cloudPet: "ResManager_VIEW_BATTLE_CLOUD" };
const DIRECTIONS = 8;
/** The kind of fight with monsters of the air. */
const AIR = "2";
/** What a figure can do in the original: stand, run, fight, fall and ride. */
export const WORN_ACTIONS: readonly number[] = Array.from({ length: 20 }, (_, action) => action);

/** Decorations of a figure: the crown, the light with the part of it behind the figure, the prints of the feet and the ring on the ground, each in three looks. */
const SHOWN = ["resCode1", "resCode2", "resCode3", "resCode4", "resCode5", "resCode6"] as const;
export const decorationCodes = (): readonly string[] => [...new Set(rowsOf("TBL_DECO_SHOW").flatMap((row) => SHOWN.map((name) => row[name] ?? "")).filter((code) => Number(code) > 0))];
export const wornCodes = (): readonly string[] =>
  [...new Set(rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ position }) => PLACES.has(position!)).flatMap((row) => CODES.map((name) => row[name] ?? "")).filter((code) => /^2070\d{9}$/.test(code)))];

function placesOf(program: string, table: string): WingPlaces {
  const found = program.matchAll(new RegExp(`\\b${table}\\[(\\d+)\\] = (\\{[\\s\\S]*?\\n            \\});`, "g"));
  return Object.fromEntries([...found].map(([, figure, words]) => {
    const all = JSON.parse(words!) as Readonly<Record<string, { readonly x: number; readonly y: number } | boolean>>;
    return [figure!, all.wing ? Array.from({ length: DIRECTIONS }, (_, dir) => { const at = all[dir]; return typeof at === "object" ? [at.x, at.y] as const : [0, 0] as const; }) : []];
  }));
}

export function packWornData(save: Save): void {
  const program = readFileSync(join(ROOT, VIEW), "utf8");
  const maps = rowsOf("TBL_MAP");
  const idsWhere = (name: "flyable" | "airSafe"): readonly number[] => maps.filter((row) => row[name] === "1").map(({ id }) => Number(id));
  const wild = [...new Set(rowsOf("TBL_MAP_CREATURE").filter(({ battleMode, bossFlag }) => battleMode === AIR && bossFlag === "0").map(({ mid }) => Number(mid)))];
  const wings = Object.fromEntries(Object.entries(TABLES).map(([name, table]) => [name, placesOf(program, table)])) as unknown as WornData["wings"];
  const figures = rowsOf("TBL_CLASS").flatMap((row) => [row.resCodeMale, row.resCodeFemale, row.resCodeMale2, row.resCodeFemale2]).filter((code): code is string => Boolean(code));
  const heights = JSON.parse(/MOUNT_DRESS_HEIGHT:\* = (\{[^}]*\})/.exec(program)![1]!) as WornData["heights"];
  const decorations = Object.fromEntries(rowsOf("TBL_DECO_SHOW").map((row) => [row.id!, SHOWN.map((name) => (Number(row[name]) > 0 ? row[name]! : ""))]));
  save("data/worn.json", JSON.stringify({ decorations, heights, skies: idsWhere("flyable"), calm: idsWhere("airSafe"), wild, figures, wings } satisfies WornData));
  const main = new Library(readMainMovie(join(ROOT, MAIN_MOVIE)));
  for (const [name, end] of Object.entries(CLOUDS)) {
    const id = [...main.names].find(([symbol]) => symbol.endsWith(end))?.[1];
    const drawn = id === undefined ? undefined : main.svg(id);
    if (!drawn) throw new Error(`${end} is not in the main movie`);
    save(`sky/${name}.svg`, drawn.source);
  }
}
