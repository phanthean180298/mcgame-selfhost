/**
 * Puts the redrawn pictures the owner approved in place of the packed originals: figures, portraits, the ground of a map, and what covers people there.
 * `pnpm pictures redrawn` does it and keeps the old files beside the art; `pnpm pictures redrawn off` puts the old ones back.
 * Phones get files of their own, because a redrawn sheet is laid out anew for them.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { SHARP } from "../../folders.ts";
import type { Cut } from "../../src/world/cover.ts";
import type { Packed } from "../../src/world/sheet.ts";
import { keepsOriginal, ORIGINAL_PORTRAITS } from "./handbookArt.ts";
import { original } from "./names.ts";

const ART = dirname(SHARP);
const KEPT = join(ART, "ban-cu");
const LIST = "redrawn.json";
/** The divine pets, each with all its poses. Their folders also hold new pictures of their birth skills (EFF_PLAYER_900001 to 900007), which stay out: the owner wants those skills as they were. */
const PETS = ["ky-ky", ...["camy", "tho", "kimho", "thanlong", "kimnguu", "tieunguu", "thiensu", "congchua"].map((pet) => `dong-tac-thu/${pet}`)];
const BIRTH_SKILLS = /^effect\/EFF_PLAYER_90000[1-7]/;
/** The electric bolt of the rabbit and its strike (900008, 900009), drawn by calculation (cong-cu/ve-tia.ts there) and chosen by the owner on 30 December 2026. */
const BOLTS = "dong-tac-thu/tho/tia-dien-ve";
/** The skills of the Knight (910xxx), drawn with ChatGPT for the owner on 31 December 2026. See src/game/knightSkills.ts. */
const KNIGHT = "hiep-si/dong-goi";
/** The skills of the Marksman (920xxx), drawn the same way on the same day. See src/game/archerSkills.ts. */
const ARCHER = "xa-thu/dong-goi";
/** The skills of the Warrior (930xxx), the Hunter (940xxx), the Healer (950xxx) and the Musician (960xxx), drawn the same way on the same day. See src/game/drawnSkill.ts. */
const FOUR_CLASSES = ["chien-binh", "tho-san", "danh-y", "nhac-cong"].map((name) => `bon-nghe/${name}/dong-goi`);
/** The skills of monsters and bosses (980xxx), drawn the same way on the same day. See src/game/monsterSkills.ts. */
const MONSTERS = "quai-boss/dong-goi";
/** Maps drawn after the first three, one folder each. Where two folders hold the same figure, the later map wins. */
const NEWER = Array.from({ length: 30 }, (_, i) => i + 4);
/** Every person there is drawn elsewhere, or shows no portrait. */
const NO_PORTRAITS = [11, 12, 25];
const FIGURES = ["thu-ai/dong-goi", "dxv-con-lai/dong-goi", "dxv-con-lai/dung-lai/dong-goi", "ban-do-3/dong-goi", "ban-do-1/dong-goi", "ban-do-1/chu", ...NEWER.map((map) => `ban-do-${map}/dong-goi`), ...PETS.map((pet) => `${pet}/dong-goi`), BOLTS, KNIGHT, ARCHER, ...FOUR_CLASSES, MONSTERS].map((folder) => join(ART, folder));
/** Portraits have the names of the icons, one size for every screen. */
const PORTRAITS = ["dxv-con-lai/chan-dung", "ban-do-3/chan-dung", "ban-do-1/chan-dung", ...NEWER.filter((map) => !NO_PORTRAITS.includes(map)).map((map) => `ban-do-${map}/chan-dung`), ...PETS.map((pet) => `${pet}/chan-dung`)].map((folder) => join(ART, folder, "art/icons/creature"));
const GROUNDS = [{ map: 1, from: join(ART, "ban-do-1/ban-do"), item: "item/" }, { map: 2, from: join(ART, "thu-ai/ban-do"), item: "item/SITEM_TREE_" }, { map: 3, from: join(ART, "ban-do-3/ban-do"), item: "item/" }, ...NEWER.map((map) => ({ map, from: join(ART, `ban-do-${map}/ban-do`), item: "item/" }))];
const [DESK, PHONE] = ["may-tinh", "dien-thoai"];
/** Dots of the redrawn covers for each step on the map. */
const DOTS = { [DESK!]: 1.6, [PHONE!]: 1 };

/** The clouds of a flight, drawn by calculation (ve-may.mjs in that folder). The names there are those of the first drawing. */
const CLOUDS = { "veil-1": "mong-1", "veil-2": "mong-2", "seat-back": "thu", "seat-front": "thu-truoc" } as const;

interface Cover { readonly k: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly cut?: Cut }
interface MapFile { readonly things: readonly { readonly id: number; readonly x: number; readonly y: number; readonly sheet?: string; readonly cut?: Cut }[] }
export interface Redrawn { readonly maps: readonly number[]; readonly sheets: readonly string[] }

/** One still picture as a sheet, placed so that it lies where the redrawn ground wants it. */
export function coverSheet({ x, y, w, h }: Cover, at: { readonly x: number; readonly y: number }, dots: number): Packed {
  const [width, height] = [Math.round((w * dots) / DOTS[DESK!]!), Math.round((h * dots) / DOTS[DESK!]!)];
  return { rate: 24, pages: 1, parts: { "0-0": [0, 1] }, pictures: [[0, 0, 0, width, height]], frames: [[[0, w / DOTS[DESK!]! / width, 0, 0, h / DOTS[DESK!]! / height, x - at.x, y - at.y, 1]]] };
}

/** The layout of a sheet in few letters. A thousandth is far below one dot. The skill writes it with line breaks and long numbers, which made small figures heavier than the originals. */
export const compact = (layout: string): string => JSON.stringify(JSON.parse(layout), (_key, value: unknown) => (typeof value === "number" ? Number(value.toFixed(3)) : value));

export function packRedrawn(out: string, off: boolean): void {
  const list = join(out, LIST);
  const before = existsSync(list) ? (JSON.parse(readFileSync(list, "utf8")) as Redrawn & { readonly files: readonly string[] }) : undefined;
  const putBack = (file: string): void => {
    if (existsSync(join(KEPT, file))) copyFileSync(join(KEPT, file), join(out, file));
    else rmSync(join(out, file), { force: true });
  };
  if (off) {
    before?.files.forEach(putBack);
    rmSync(list, { force: true });
    return console.log(`redrawn: ${before?.files.length ?? 0} files put back`);
  }
  const isOld = (file: string): boolean => file.startsWith("sheets/") && keepsOriginal(file.slice("sheets/".length));
  before?.files.filter(isOld).forEach(putBack);
  /** The repository no longer has the film files of these figures, so what was packed from them is copied on every run. */
  for (const file of readdirSync(join(KEPT, "sheets/creature"))) if (isOld(`sheets/creature/${file}`)) putBack(`sheets/creature/${file}`);
  const files = new Set(before?.files.filter((file) => !isOld(file)));
  /** The first time a file is replaced its old self is kept. */
  const put = (name: string, data: Buffer | string): void => {
    const [to, kept] = [join(out, name), join(KEPT, name)];
    if (!files.has(name) && existsSync(to) && !existsSync(kept)) { mkdirSync(dirname(kept), { recursive: true }); copyFileSync(to, kept); }
    files.add(name);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, data);
  };
  const read = (file: string): Buffer | string => (file.endsWith(".json") ? compact(readFileSync(file, "utf8")) : readFileSync(file));
  const sheets: string[] = [];
  for (const folder of FIGURES) for (const file of readdirSync(join(folder, DESK!, "sheets"), { recursive: true, encoding: "utf8" })) {
    if (!/\.(json|webp)$/.test(file) || BIRTH_SKILLS.test(file) || keepsOriginal(file)) continue;
    put(`sheets/${file}`, read(join(folder, DESK!, "sheets", file)));
    put(`sheets/${file.replace(/(\.\w+)$/, ".small$1")}`, read(join(folder, PHONE!, "sheets", file)));
    if (file.endsWith(".json")) sheets.push(file.slice(0, -5));
  }
  for (const folder of PORTRAITS) for (const file of readdirSync(folder)) if (file.endsWith(".jpg")) put(`icons/creature/${file}`, readFileSync(join(folder, file)));
  for (const file of ORIGINAL_PORTRAITS) {
    const portrait = original(`icon/creature/${file}`);
    if (!portrait) throw new Error(`the original has no portrait ${file}`);
    put(`icons/creature/${file}`, portrait);
  }
  for (const [name, drawn] of Object.entries(CLOUDS)) put(`sky/${name}.webp`, readFileSync(join(ART, "may-bay", `${drawn}.webp`)));
  for (const { map, from, item } of GROUNDS) {
    const about = JSON.parse(readFileSync(join(out, `maps/${map}.json`), "utf8")) as MapFile;
    const own = new Map<number, string>();
    const cuts = new Map<number, Cut>();
    for (const cover of JSON.parse(readFileSync(join(from, "che.json"), "utf8")) as readonly Cover[]) {
      const id = Number(cover.k.split("-")[1]);
      const thing = about.things.find((one) => one.id === id);
      if (!thing) throw new Error(`map ${map} has nothing with the number ${id}`);
      /** Newer maps cut the piece out of the ground when they are opened, so there is no file for it. */
      if (cover.cut) { cuts.set(id, cover.cut); continue; }
      const name = `${item}${cover.k}`;
      for (const [kind, small] of [[DESK!, ""], [PHONE!, ".small"]] as const) {
        put(`sheets/${name}${small}.json`, JSON.stringify(coverSheet(cover, thing, DOTS[kind]!)));
        put(`sheets/${name}.0${small}.webp`, readFileSync(join(from, "nhe", kind, `${cover.k}.webp`)));
      }
      own.set(id, name);
      sheets.push(name);
    }
    put(`maps/${map}.json`, JSON.stringify({ ...about, things: about.things.map((thing) => ({ ...thing, sheet: own.get(thing.id) ?? thing.sheet, ...(cuts.has(thing.id) ? { cut: cuts.get(thing.id)! } : {}) })) }));
    put(`maps/${map}.avif`, readFileSync(join(from, "nhe", DESK!, `${map}.avif`)));
    put(`maps/${map}.small.avif`, readFileSync(join(from, "nhe", PHONE!, `${map}.avif`)));
    /** For browsers that cannot read AVIF. They look at the bytes, not at the ending of the name. */
    for (const name of [`maps/${map}.jpg`, `maps/${map}.small.webp`]) put(name, readFileSync(join(from, "nhe", `${map}-du-phong.webp`)));
  }
  writeFileSync(list, JSON.stringify({ maps: GROUNDS.map(({ map }) => map), sheets, files: [...files] }));
  console.log(`redrawn: ${sheets.length} sheets, ${GROUNDS.length} maps, old files in ${KEPT}`);
}
