/**
 * Prepares the original pictures for the graphics card, once, before the game runs. Writes outside the project folder, and nothing of it goes into git.
 * `pnpm pictures` does everything that is missing; `pnpm pictures map 3` does one map with all that stands on it; add --again to redo files.
 * `pnpm pictures source <codes>` writes the original pictures of animations out, and `pnpm pictures sheet <codes>` packs only those animations again.
 * `pnpm pictures mounts` packs the mounts, their riders and their numbers.
 * `pnpm pictures petBook` packs the pets of Sách Tiến Hóa.
 * `pnpm pictures talks` packs only what people say and the quests.
 * `pnpm pictures mapTips` packs what is told about the maps of the world.
 * `pnpm pictures gathering` packs what the maps yield and the gloves.
 * `pnpm pictures lighter` packs finished sheets tighter; new ones are packed so from the start, except with --exact.
 * `pnpm pictures redrawn` puts the approved new pictures in, `pnpm pictures redrawn off` takes them out again.
 * `pnpm pictures small` makes the lighter copy for phones, after everything else; `pnpm pictures small maps/3` does one.
 */
import { EFFECTS, kindOf, plainName } from "../../src/game/effects.ts";
import { constants, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { deflateSync, inflateSync } from "node:zlib";
import { chromium, type Page } from "@playwright/test";
import { Animation } from "../../../client-demo/tools/original/movies.ts";
import { numbersOf, readMovie, type Read } from "./movie.ts";
import { isWhole, readEffect } from "./effect.ts";
import { PICTURES } from "../../folders.ts";
import { packGear } from "./gear.ts";
import { packDeeds } from "./deeds.ts";
import { packGrounds } from "./grounds.ts";
import { packObsidianArt } from "./obsidianArt.ts";
import { packGuides } from "./guides.ts";
import { packPlays } from "./plays.ts";
import { packVip } from "./vipTable.ts";
import { lighter, packLighter } from "./lighter.ts";
import { packPetBook } from "./petBook.ts";
import { packPetData } from "./petData.ts";
import { packSoulPictures } from "./souls.ts";
import { packMountData } from "./mountData.ts";
import { decorationCodes, packWornData, wornCodes, WORN_ACTIONS } from "./worn.ts";
import { ON_FOOT, readNewer } from "./newer.ts";
import { packTips } from "./tips.ts";
import { exchanged, incomes, loopRows, openQuests, questFacts } from "./quests.ts";
import { fileOf, original, pathOf, ROOT, rowsOf, type Row } from "./names.ts";
import { packAuto } from "./auto.ts";
import { packMapTips } from "./mapTips.ts";
import { packRedrawn } from "./redrawn.ts";
import { colorOf, prefixAt, PREFIXES } from "../../src/game/quality.ts";
import { packShops } from "./shops.ts";
import { packSmall } from "./small.ts";
import { packStars } from "./stars.ts";
import { fieldLooks } from "./fieldTable.ts";
import { CROPS, packGathering } from "./gathering.ts";
import { packEventTables } from "./eventTables.ts";
import { resize, sharpen, sharpOf, trim, writeSources, type Cut } from "./sharp.ts";
import { layOut } from "./sheet.ts";
import { paintIcons, plainOf, tinted } from "./tint.ts";

const OUT = join(PICTURES, "art");
const MOST = 2048;
const MOST_PAGES = 6;
/** The mark of a plain blow. The skill table of this copy names no other effect. */
const EFFECT_CODES = [...new Set(Object.values(EFFECTS).flatMap(({ look, wide }) => (wide ? [look, wide] : [look])))];
const PLAYERS = ["2050070", "2050080"].flatMap((kind) => Array.from({ length: 12 }, (_, index) => `${kind}${String(index + 1).padStart(6, "0")}`));
/** The original draws players only from its second kind of file. The first kind beside it holds older drawings with other poses and colours. */
/** Of these monsters too the first kind holds other drawings or other places than the ones the original showed. Many others have actions only in the first kind, so they keep it. */
const REDRAWN_BY_THE_ORIGINAL = ["001238", "001239", "001240", "001241", "001242", "001243", "001245", "001246", "001247", "001261", "001265"].map((number) => `2060100${number}`);
const PEOPLE = new Set([...PLAYERS, "2050070100000", ...REDRAWN_BY_THE_ORIGINAL]);
/** Figures of shape cards that no table names: lollipop, tablets, phones and students. The server has the same numbers in shape_cards.go. */
const SHAPES = ["001000", "200046", "200047", "200048", "200049", "200042", "200043"].map((number) => `2060100${number}`);
/** Buildings on the land of a guild, and the builder at work. */
const BUILDINGS = [...new Set(rowsOf("TBL_BUILDING").map(({ resCode }) => resCode!)), "2060090000101"];
const save = (name: string, data: string | Buffer): void => {
  mkdirSync(dirname(join(OUT, name)), { recursive: true });
  writeFileSync(join(OUT, name), data);
};
const bare = (path: string): string => path.replace(/\.\w+$/, "");
/** Shares the bytes with the original file where the disk can do that, so unchanged pictures take no extra room. A sharper picture goes first, whichever table asks for it. */
const share = (name: string, from: string): void => {
  mkdirSync(dirname(join(OUT, name)), { recursive: true });
  copyFileSync(sharpOf(bare(name)) ?? from, join(OUT, name), constants.COPYFILE_FICLONE);
};

async function drawPages(page: Page, pictures: readonly Cut[]): Promise<{ readonly spots: ReturnType<typeof layOut>["spots"]; readonly files: readonly Buffer[] }> {
  const { spots, pages } = layOut(pictures.map(({ width, height }) => ({ width: Math.ceil(width), height: Math.ceil(height) })), MOST);
  const made = await page.evaluate(async ({ pictures, spots, pages }) => {
    const canvases = pages.map(([width, height]) => Object.assign(document.createElement("canvas"), { width, height }));
    await Promise.all(pictures.map(async ({ url, width, height, left, top, whole }, index) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const { page, x, y } = spots[index]!;
      const pen = canvases[page]!.getContext("2d")!;
      pen.save();
      pen.beginPath();
      pen.rect(x, y, width, height);
      pen.clip();
      pen.drawImage(image, x - left, y - top, ...whole);
      pen.restore();
    }));
    return Promise.all(canvases.map(async (canvas) => {
      const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((made) => (made ? done(made) : fail(new Error("no picture"))), "image/webp", 1));
      const reader = new FileReader();
      await new Promise((done) => { reader.onload = done; reader.readAsDataURL(blob); });
      return (reader.result as string).split(",")[1]!;
    }));
  }, { pictures: [...pictures], spots: [...spots], pages: pages.map(([width, height]) => [width, height] as const) });
  return { spots, files: made.map((text) => Buffer.from(text, "base64")) };
}

/** A few costumes hold so many large pictures that they would fill the memory of the graphics card: those are packed at half size. */
async function fit(page: Page, read: Read): Promise<Awaited<ReturnType<typeof trim>>> {
  const cut = await trim(page, read);
  const dots = cut.pictures.reduce((sum, { width, height }) => sum + width * height, 0);
  if (dots < MOST * MOST * MOST_PAGES) return cut;
  return trim(page, resize(read, new Map(read.pictures.map(({ id, width, height }) => [id, { width: Math.ceil(width / 2), height: Math.ceil(height / 2) }]))));
}
/** The pictures of fights have clips that run by themselves. Those that people wear are plain rows of pictures. */
const FIGHT_EFFECT = /(?:^|\/)effect\/EFF_PLAYER_(?:0|100)/;
const readSheet = (path: string, file: Buffer): Read => (FIGHT_EFFECT.test(path) ? readEffect(file) : readMovie(file));

const isMovie = (file: Buffer): boolean => /^[CFZ]WS$/.test(file.toString("latin1", 0, 3));
async function packSheet(page: Page, code: string, again: boolean, exact = false): Promise<"made" | "kept" | "missing"> {
  const path = pathOf(code);
  if (!path?.endsWith(".swf")) return "missing";
  const name = `sheets/${bare(path)}`;
  if (!again && existsSync(join(OUT, `${name}.json`))) return "kept";
  /** Later costumes come only in the second kind. A few files hold a page that says "not found" instead of pictures. */
  const movieOf = (one: string): Buffer | undefined => { const found = original(one); return found && isMovie(found) ? found : undefined; };
  const older = movieOf(`resource/${path}`);
  const newer = PEOPLE.has(code) || !older ? movieOf(`resource/${path}_NEW.swf`) : undefined;
  const file = newer ?? older;
  if (!file) return "missing";
  /** Sharper pictures are named by their numbers, and the two kinds of file number them differently. */
  await saveSheet(page, name, newer ? readNewer(newer, ON_FOOT) : readSheet(path, file), exact, newer ? `${name}-new` : FIGHT_EFFECT.test(path) && !isWhole(file) ? `${name}-whole` : undefined);
  return "made";
}
async function saveSheet(page: Page, name: string, found: Read, exact = false, sharper = name): Promise<void> {
  const read = await fit(page, await sharpen(page, sharper, found));
  const { spots, files } = await drawPages(page, read.pictures);
  const at = new Map(read.pictures.map(({ id }, index) => [id, index]));
  files.forEach((data, index) => save(`${name}.${index}.webp`, exact ? data : lighter(data, name.startsWith("sheets/effect/"))));
  save(`${name}.json`, JSON.stringify({
    rate: read.rate,
    foot: read.foot,
    head: read.head,
    pages: files.length,
    parts: read.parts,
    blend: read.blend,
    pictures: read.pictures.map(({ width, height }, index) => [spots[index]!.page, spots[index]!.x, spots[index]!.y, Math.ceil(width), Math.ceil(height)]),
    frames: read.frames.map((frame) => frame.map(([id, ...rest]) => [at.get(id), ...rest])),
  }));
}
/** Riders and the animals they sit on. The figures get a small sheet of their own, so nobody loads it who does not ride. */
async function packRiders(page: Page, again: boolean): Promise<void> {
  const mounts = rowsOf("TBL_MOUNT_DRESS").map(({ resCode }) => [resCode!, ""] as const);
  for (const [code, end] of [...PLAYERS.map((one) => [one, "-ride"] as const), ...mounts]) {
    const path = pathOf(code)!;
    const name = `sheets/${bare(path)}${end}`;
    if (!again && existsSync(join(OUT, `${name}.json`))) continue;
    const file = original(`resource/${path}_NEW.swf`);
    if (file) await saveSheet(page, name, readNewer(file)); else console.log(code, "has no pictures for riding");
  }
}

/** Weapons in the hand, wings and what people fly on, with where the wings hang on each figure. */
async function packWorn(page: Page, again: boolean): Promise<void> {
  for (const code of wornCodes()) {
    const path = pathOf(code);
    const name = path && `sheets/${bare(path)}`;
    if (!name || (!again && existsSync(join(OUT, `${name}.json`)))) continue;
    const file = original(`resource/${path}_NEW.swf`);
    if (file) await saveSheet(page, name, readNewer(file, WORN_ACTIONS)); else console.log(code, "has no pictures to wear");
  }
  for (const code of decorationCodes()) if ((await packSheet(page, code, again)) === "missing") console.log(code, "has no pictures to show");
  packWornData(save);
}

/** The ground a player can walk on: one bit for each dot, already stored that way in the original. */
function walkable(path: string): { readonly width: number; readonly height: number; readonly bits: Buffer } | undefined {
  const file = original(`resource/${path}/MAP_HIT_NEW.swf`);
  if (!file) return undefined;
  const animation = new Animation(file);
  const { library, movie } = animation;
  const numbers = numbersOf(animation);
  for (const tag of movie.tags) {
    if (tag.code !== 87) continue;
    const packed = library.binary(tag.body.readUInt16LE(0));
    const bits = packed[0] === 0x78 ? inflateSync(packed) : packed;
    /** The original keeps whole numbers only, so a width of 2628.85 means rows of 2628 dots. */
    return { width: Math.floor(numbers.get("width") ?? 0), height: Math.ceil(numbers.get("height") ?? 0), bits };
  }
  return undefined;
}

/** One thing on one map may have a redrawn sheet of its own, named after the shared one and the number of the thing. */
function ownSheet(shared: string | undefined, thing: string): string | undefined {
  const own = `${shared}-${thing}`;
  return shared && existsSync(join(OUT, `sheets/${own}.json`)) ? own : shared;
}
function packMap(row: Row, again: boolean): "made" | "kept" | "missing" {
  const name = `maps/${row.id}`;
  if (!again && existsSync(join(OUT, `${name}.json`))) return "kept";
  const path = pathOf(row.resCode ?? "");
  const picture = path && fileOf(`resource/${path}/MAP_0_0.jpg`);
  if (!picture) return "missing";
  const ground = walkable(path);
  const [width, height] = [Number(row.width), Number(row.height)];
  if (ground && Math.abs(ground.bits.length - (ground.width * ground.height) / 8) > 8) console.warn(`map ${row.id}: ${ground.bits.length} bytes of ground for ${ground.width} x ${ground.height}`);
  share(`${name}.jpg`, sharpOf(name) ?? picture);
  if (ground) save(`${name}.bin`, deflateSync(ground.bits));
  const things = rowsOf("TBL_SCENEITEM_INSTANCE").filter(({ posMapId }) => posMapId === row.id).map((item) => {
    const kind = rowsOf("TBL_SCENEITEM_TEMPLATE").find(({ id }) => id === item.tid);
    return { id: Number(item.id), name: item.name, kind: Number(kind?.kind), x: Number(item.posX), y: Number(item.posY), layer: Number(item.layer), sheet: ownSheet(sheetName(kind?.resCode), item.id!) };
  });
  save(`${name}.json`, JSON.stringify({ id: Number(row.id), name: row.name, width, height, ground: ground && [ground.width, ground.height], things }));
  return "made";
}
const listed = (words: string | undefined): readonly number[] => (words ?? "").split("|").filter(Boolean).map(Number);
const clean = (words: string | undefined): string => plain((words ?? "").replace(/\\?\\r/g, "\n")).replace(/\s*\n\s*/g, "\n");
const ANY_AREA = 4;
const COSTUME = "21";
/** What the clothes of the costume place look like on a man and on a woman. */
const costumes = (): readonly string[] => rowsOf("TBL_EQUIPT_TEMPLATE").filter(({ position }) => position === COSTUME).flatMap(({ resCode, resCodeMale, resCodeFemale }) => [resCode ?? "", resCodeMale ?? "", resCodeFemale ?? ""]).filter((code) => Number(code) > 0);
/** The portraits of all monsters, pets and NPC. The portrait has a number of its own, often another one than the figure. */
function packPortraits(): readonly string[] {
  const codes = [...PLAYERS, ...["TBL_CREATURE", "TBL_NPC"].flatMap((name) => rowsOf(name).flatMap(({ iconCode, resCode }) => [iconCode ?? "", resCode ?? ""]))].map((code) => code.replace(/^2/, "3"));
  return [...new Set(codes.map(pathOf))].filter((path) => path !== undefined && fileOf(`icon/${path}`) !== undefined) as string[];
}
/** The names, pictures and rules of skills and states, cut down to what the client shows. */
function packWords(): readonly string[] {
  packSkillBook();
  const shown = (row: Row): string => { const path = pathOf(row.iconCode ?? ""); return path && fileOf(`icon/${path}`) ? path : ""; };
  /** The table leaves the area out for some skills of divine beasts. The server has the list. */
  const many = new Set([...readFileSync(join(ROOT, "internal/application/combat/pet_areas.go"), "utf8").matchAll(/"(SKILL\d+)":\s*true/g)].map(([, code]) => code!));
  const skills = rowsOf("TBL_SKILL").map((row) => [row.id!, [row.name!, shown(row), Number(row.kind), Number(row.targetType), Number(row.useMp), Number(row.useSp) || 0, Number(row.type), many.has(row.codeName ?? "") && Number(row.areaAttack) <= 0 ? ANY_AREA : Math.max(0, Number(row.areaAttack) || 0), Math.max(1, Number(row.targetNum) || 1), Number(row.useHp) || 0]] as const);
  const states = rowsOf("TBL_BUFF").map((row) => [row.id!, [row.name!, shown(row)]] as const);
  /** Of skills with the same name the first one counts, because a fight tells only the name. */
  const kinds = new Map(rowsOf("TBL_SKILL").toSorted((one, two) => Number(two.id) - Number(one.id)).map((row) => [plainName(row.name ?? ""), kindOf({ name: row.name ?? "", type: Number(row.type), element: Number(row.element), target: Number(row.targetType) })] as const));
  save("data/effects.json", JSON.stringify(Object.fromEntries(kinds)));
  save("data/skills.json", JSON.stringify(Object.fromEntries(skills)));
  save("data/petSkills.json", JSON.stringify(Object.fromEntries(rowsOf("TBL_SKILL").filter(({ creKind }) => creKind && creKind !== "0" && creKind !== "-1").map((row) => [row.id!, clean(row.info || row.description)]))));
  const colored = (table: string): Readonly<Record<string, readonly [number, number]>> =>
    Object.fromEntries(rowsOf(table).map((row) => [row.id!, [Number(row.colorCode) || 0, Number(row.brightCode) || 0]] as const).filter(([, [hue, light]]) => hue !== 0 || (light !== 0 && light !== 100)));
  save("data/colors.json", JSON.stringify({ people: colored("TBL_NPC"), creatures: colored("TBL_CREATURE") }));
  save("data/states.json", JSON.stringify(Object.fromEntries(states)));
  return [...new Set([...skills, ...states].map(([, row]) => String(row[1])))].filter(Boolean);
}
/** Every skill of a class with all its levels, for the skill window. The books name no skill, so the pairs come from the server, which gives the skill. */
function packSkillBook(): void {
  const CLASSES = [1, 2, 3, 4, 5, 6];
  const pairs = readFileSync(join(ROOT, "internal/application/skill/skill_books.go"), "utf8").matchAll(/\b(\d+): (\d+),/g);
  const books = new Map([...pairs].map(([, book, skill]) => [skill!, Number(book)]));
  const cost = (value: string | undefined): number => Math.max(0, Number(value) || 0);
  for (const hero of CLASSES) {
    const families = new Map<string, Row[]>();
    for (const row of rowsOf("TBL_SKILL")) {
      if (Number(row.useEnv) < 0 || !row.reqClass?.includes(`|${hero}|`) || row.codeName!.endsWith("NO")) continue;
      families.set(row.codeName!, [...(families.get(row.codeName!) ?? []), row]);
    }
    /** Levels run from 1 without gaps, so a level is also the place in the list. Some rows are spares: potions without a first level, and a level that stands twice. */
    const whole = [...families.values()].map((rows) => rows.sort((one, two) => Number(one.level) - Number(two.level) || Number(one.id) - Number(two.id))
      .filter(({ level }, index, all) => level !== all[index - 1]?.level)).filter(([first]) => first!.level === "1");
    save(`data/skillBook/${hero}.json`, JSON.stringify(whole.map((steps) => {
      return [Number(steps[0]!.useEnv), books.get(steps[0]!.id!) ?? 0, steps.map((row) => [Number(row.id), Number(row.reqLevel), cost(row.expSkill), cost(row.price), cost(row.costGuildContrib), cost(row.reqCL),
        plain((row.description ?? "").replace(/\\[rn]/g, " ")).replace(/\s+/g, " ")])];
    })));
  }
}
const plain = (text: string | undefined): string => (text ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim();
/** Materials say their level and equipment its prefix, both from the quality. What has its own colour has neither. */
function qualityName(row: Row, quality: number): string {
  if (Number(row.color) >= 0 || !(quality >= 0)) return row.name!;
  if (row.type !== undefined && Number(row.type) >= 600 && Number(row.type) <= 605) return `${row.name} cấp ${colorOf(quality) + 1}`;
  return row.endureMax !== undefined && row.kind !== "8" && row.kind !== "10" ? `${PREFIXES[prefixAt(quality)]}${row.name}` : row.name!;
}
/** What people on the maps say and offer, and the quests in small files of a hundred, so a talk loads only what it needs. */
function packTalks(): readonly string[] {
  const TRAVEL = "9";
  const icon = (code: string | undefined): string => { const path = pathOf(code ?? ""); return path && fileOf(`icon/${path}`) ? path : ""; };
  const npcs = rowsOf("TBL_NPC").map((row) => {
    /** The place in this list is the number the server wants, so empty places count too. */
    const ways = row.type === TRAVEL ? (row.funcInfo ?? "").split("|").map((way, index) => [index, ...way.split(",").slice(1, 3)] as const).filter((way) => way.length === 3).map(([index, name, cost]) => [index, name, Number(cost)]) : [];
    return [row.id!, [icon(row.iconCode), plain(row.onServiceText).replace(/\\[nr]/g, " ").replace(/ {2,}/g, " "), ways]] as const;
  });
  save("data/npcs.json", JSON.stringify(Object.fromEntries(npcs)));
  const tables = new Map([["29", "TBL_ITEM_TEMPLATE"], ["19", "TBL_EQUIPT_TEMPLATE"], ["12", "TBL_CREATURE"], ["52", "TBL_SKILL"]].map(([type, table]) => [type!, new Map(rowsOf(table!).map((row) => [row.id!, row]))]));
  const things = (rows: readonly Row[]): ReadonlyMap<string, readonly Listed[]> => {
    const all = new Map<string, Listed[]>();
    for (const { id, qid, type, itemId, num, kind, q } of rows) {
      const thing = tables.get(type ?? "")?.get(itemId ?? "");
      if (qid && thing) all.set(qid, [...(all.get(qid) ?? []), [qualityName(thing, Number(q)), Number(num), tinted(icon(thing.iconCode), thing.colorCode), Number(kind), Number(itemId), Number(type), Number(id), Math.max(0, Number(q) || 0)]]);
    }
    return all;
  };
  const [needs, gifts] = [things(rowsOf("TBL_QUEST_REQUIRE")), things(rowsOf("TBL_QUEST_AWARD"))];
  const files = new Map<number, Record<string, unknown>>();
  const facts = questFacts();
  for (const row of rowsOf("TBL_QUEST").map(exchanged())) {
    const file = Math.floor(Number(row.id) / 100);
    files.set(file, { ...files.get(file), [row.id!]: [row.name, plain(row.info), plain(row.startText), plain(row.completeText), Number(row.awardExp), Number(row.moneyNum), needs.get(row.id!) ?? [], gifts.get(row.id!) ?? [], facts(row)] });
  }
  save("data/incomes.json", JSON.stringify(incomes()));
  save("data/loops.json", JSON.stringify(loopRows()));
  save("data/questbook.json", JSON.stringify(openQuests()));
  for (const [file, quests] of files) save(`data/quests/${file}.json`, JSON.stringify(quests));
  return [...new Set([...npcs.map(([, [path]]) => path as string), ...[...needs.values(), ...gifts.values()].flat().map(([, , path]) => path)])].filter(Boolean);
}
/** Names, pictures and rules of all items in small files, and the experience of every level of people and pets. */
function packItems(): readonly string[] {
  const IN_FILE = 200;
  const icon = (code: string | undefined): string => { const path = pathOf(code ?? ""); return path && fileOf(`icon/${path}`) ? path : ""; };
  const pictures = new Set<string>();
  for (const [letter, table] of [["i", "TBL_ITEM_TEMPLATE"], ["e", "TBL_EQUIPT_TEMPLATE"]] as const) {
    const files = new Map<number, Record<string, unknown>>();
    for (const row of rowsOf(table)) {
      const file = Math.floor(Number(row.id) / IN_FILE);
      const picture = tinted(icon(row.iconCode), row.colorCode);
      if (picture) pictures.add(picture);
      const words = clean(row.info || row.description);
      const forPets = row.kind === "9" && letter === "e" ? [listed(row.reqClassId)] : row.type === "506" && letter === "i" ? [[], Number(row.proplNum) || 0] : [];
      const classes = listed(row.reqClass);
      files.set(file, { ...files.get(file), [row.id!]: [(row.name ?? "").trim(), picture, words, Number(row.reqLevel) || 0, Number(row.color) || 0, classes, Number(row.useType) || 0, Number(row.type) || 0, ...forPets] });
    }
    for (const [file, items] of files) save(`data/items/${letter}${file}.json`, JSON.stringify(items));
  }
  packPotions();
  packTips(save);
  const predef = readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8");
  const levelsOf = (name: string): readonly number[] => {
    const levels: number[] = [];
    for (const [, at, exp] of predef.matchAll(new RegExp(`\\b${name}\\[(\\w+)\\] = (\\w+);`, "g"))) levels[Number(at)] = Number(exp);
    return levels;
  };
  save("data/levels.json", JSON.stringify(levelsOf("PLAYER_LEVEL_EXP")));
  save("data/petLevels.json", JSON.stringify(levelsOf("PET_LEVEL_EXP")));
  return [...pictures];
}
/** What medicine gives back in a fight. The item table does not tell it, so the numbers come from the server. */
function packPotions(): void {
  const read = (name: string): string => readFileSync(join(ROOT, "internal/application/item", name), "utf8");
  const plainOnes = (table: string): readonly (readonly [string, number])[] =>
    [...(read("potion.go").split(`${table} = map[int]int{`)[1] ?? "").split("}")[0]!.matchAll(/(\d+):\s*(\d+),/g)].map(([, id, amount]) => [id!, Number(amount)]);
  const brewed = [...read("heal_amounts.go").matchAll(/(\d+): \{(hp|mp): (\d+)\}/g)].map(([, id, kind, amount]) => [id!, kind === "hp" ? [Number(amount), 0, true] : [0, Number(amount), true]] as const);
  const all = [...plainOnes("hpPotionHealAmounts").map(([id, amount]) => [id, [amount, 0, false]] as const), ...plainOnes("mpPotionHealAmounts").map(([id, amount]) => [id, [0, amount, false]] as const), ...brewed];
  save("data/potions.json", JSON.stringify(Object.fromEntries(all)));
}
/** The gates between maps and the maps of every monster, for walking to a quest. A gate carries the name of the map behind it. */
function packRoads(): void {
  const GATES = "38";
  /** The middle of a gate's picture, seen from its corner. */
  const MIDDLE = [91, 70] as const;
  /** This NPC is the only way from Xuất Vân Thôn to Vân Đài. */
  const GUIDE = { id: "1287", to: 3 };
  const maps = rowsOf("TBL_MAP");
  const names = new Map(maps.map(({ id, name }) => [id!, (name ?? "").trim()]));
  const gates = rowsOf("TBL_SCENEITEM_INSTANCE").filter(({ tid, posMapId }) => tid === GATES && names.has(posMapId!));
  const leadsTo = ({ name, posMapId }: Row): string | undefined => {
    const same = maps.filter((map) => names.get(map.id!) === (name ?? "").trim()).map(({ id }) => id!);
    return same.find((id) => gates.some((back) => back.posMapId === id && back.name?.trim() === names.get(posMapId!))) ?? (same.length === 1 ? same[0] : undefined);
  };
  const ways: Record<string, number[][]> = {};
  const add = (map: string, way: number[]): void => { ways[map] = [...(ways[map] ?? []), way]; };
  for (const gate of gates) {
    const to = leadsTo(gate);
    if (to) add(gate.posMapId!, [Number(gate.id), Number(to), Number(gate.posX) + MIDDLE[0], Number(gate.posY) + MIDDLE[1], 0]);
  }
  const guide = rowsOf("TBL_NPC").find(({ id }) => id === GUIDE.id);
  if (guide) add(guide.posMapId!, [Number(guide.id), GUIDE.to, Number(guide.posX), Number(guide.posY), 1]);
  const hunts: Record<string, number[]> = {};
  for (const { cid, mid } of rowsOf("TBL_MAP_CREATURE")) if (names.has(mid!)) hunts[cid!] = [...new Set([...(hunts[cid!] ?? []), Number(mid)])];
  save("data/roads.json", JSON.stringify({ ways, names: Object.fromEntries(names), hunts }));
}
/** Copies icons, the sharper ones where there are some, and paints those that stand in another hue. */
async function packIcons(paths: readonly string[]): Promise<void> {
  const list = join(OUT, "redrawn.json");
  const redrawn = new Set(existsSync(list) ? (JSON.parse(readFileSync(list, "utf8")) as { readonly files: readonly string[] }).files : []);
  for (const path of new Set(paths.filter(Boolean).map(plainOf))) {
    if (redrawn.has(`icons/${path}`)) continue;
    const picture = sharpOf(`icons/${bare(path)}`) ?? fileOf(`icon/${path}`);
    if (picture) share(`icons/${path}`, picture);
  }
  const browser = await chromium.launch({ channel: "chrome" });
  try { console.log("icons in another hue:", await paintIcons(await browser.newPage(), join(OUT, "icons"), paths)); } finally { await browser.close(); }
}
type Listed = readonly [name: string, count: number, icon: string, kind: number, id: number, table: number, row: number, quality: number];
const sheetName = (code: string | undefined): string | undefined => {
  const path = code && pathOf(code);
  return path ? bare(path) : undefined;
};

export async function pack(args: readonly string[]): Promise<void> {
  if (args[0] === "source") {
    for (const code of args.slice(1)) {
      const path = pathOf(code);
      const file = path && original(`resource/${path}`);
      console.log(code, file ? `${writeSources(`sheets/${bare(path)}`, readSheet(path, file))} pictures in sheets/${bare(path)}` : "missing");
    }
    return;
  }
  if (args[0] === "deeds") return packDeeds(save, share);
  if (args[0] === "guides") return packGuides(save, share);
  if (args[0] === "grounds") return packGrounds(share);
  if (args[0] === "plays") return packPlays(save, share);
  if (args[0] === "mapTips") return packMapTips(save);
  if (args[0] === "vip") return packVip(save);
  if (args[0] === "gear") return packGear(save);
  if (args[0] === "gathering") return packGathering(save);
  if (args[0] === "shops") return packShops(save);
  if (args[0] === "tips") return packTips(save);
  if (args[0] === "mounts") {
    packMountData(save, share);
    const browser = await chromium.launch({ channel: "chrome" });
    await packRiders(await browser.newPage(), args.includes("--again"));
    await browser.close();
    return;
  }
  if (args[0] === "worn") {
    const browser = await chromium.launch({ channel: "chrome" });
    await packWorn(await browser.newPage(), args.includes("--again"));
    await browser.close();
    return;
  }
  if (args[0] === "souls") {
    const browser = await chromium.launch({ channel: "chrome" });
    console.log(await packSoulPictures(await browser.newPage(), save, share), "soul gems");
    await browser.close();
    return;
  }
  if (args[0] === "obsidian") {
    const browser = await chromium.launch({ channel: "chrome" });
    await packObsidianArt(await browser.newPage(), save);
    await browser.close();
    return;
  }
  if (args[0] === "pets") return packPetData(save, share);
  if (args[0] === "petBook") return packPetBook(save, share);
  if (args[0] === "stars") return packStars(save, share);
  if (args[0] === "events") return packEventTables(save, share);
  if (args[0] === "lighter") return packLighter(OUT, args[1]);
  if (args[0] === "redrawn") return packRedrawn(OUT, args[1] === "off");
  if (args[0] === "small") return packSmall(OUT, args[1]);
  if (args[0] === "sheet") {
    const browser = await chromium.launch({ channel: "chrome" });
    const page = await browser.newPage();
    for (const code of args.slice(1).filter((one) => !one.startsWith("--"))) console.log(code, await packSheet(page, code, true, args.includes("--exact")));
    await browser.close();
    return;
  }
  if (args[0] === "talks" || args[0] === "icons") {
    await packIcons([...packTalks(), ...(args[0] === "icons" ? packItems() : [])]);
    return;
  }
  const again = args.includes("--again");
  const only = args[0] === "map" ? args[1] : undefined;
  packRoads();
  packMapTips(save);
  packShops(save);
  packAuto(save);
  packGathering(save);
  packGear(save);
  packDeeds(save, share);
  packGuides(save, share);
  packGrounds(share);
  packPlays(save, share);
  packVip(save);
  packPetData(save, share);
  packPetBook(save, share);
  packStars(save, share);
  packMountData(save, share);
  if (args[0] === "words") {
    await packIcons([...packPortraits(), ...packWords(), ...packTalks(), ...packItems()]);
    return;
  }
  const maps = rowsOf("TBL_MAP").filter(({ id }) => !only || id === only);
  const ids = new Set(maps.map(({ id }) => id));
  const things = new Set(rowsOf("TBL_SCENEITEM_INSTANCE").filter(({ posMapId }) => ids.has(posMapId!)).map(({ tid }) => tid));
  const roaming = new Set(rowsOf("TBL_MAP_CREATURE").filter(({ mid }) => !only || ids.has(mid!)).map(({ cid }) => cid));
  const codes = new Set([
    ...PLAYERS,
    ...EFFECT_CODES,
    ...SHAPES,
    ...BUILDINGS,
    ...fieldLooks(),
    ...CROPS,
    ...costumes(),
    ...rowsOf("TBL_PRS_SHOW").map(({ resCode }) => resCode!),
    ...rowsOf("TBL_NPC").filter(({ posMapId }) => !only || ids.has(posMapId!)).map(({ resCode }) => resCode!),
    ...rowsOf("TBL_SCENEITEM_TEMPLATE").filter(({ id }) => things.has(id)).map(({ resCode }) => resCode!),
    ...rowsOf("TBL_CREATURE").filter(({ id }) => !only || roaming.has(id)).map(({ resCode }) => resCode!),
  ]);
  const count = { made: 0, kept: 0, missing: 0, failed: 0 };
  const tell = (name: string, error: unknown): void => { count.failed++; console.error(`${name}: ${(error as Error).message.split("\n")[0]}`); };
  for (const row of maps) try { count[packMap(row, again)]++; } catch (error) { tell(`map ${row.id}`, error); }
  console.log("maps", JSON.stringify(count));
  const browser = await chromium.launch({ channel: "chrome" });
  const queue = [...codes];
  await Promise.all(Array.from({ length: 1 }, async () => {
    const page = await browser.newPage();
    for (let code = queue.pop(); code; code = queue.pop()) try { count[await packSheet(page, code, again, args.includes("--exact"))]++; } catch (error) { tell(code, error); }
  }));
  await packRiders(await browser.newPage(), again);
  await packWorn(await browser.newPage(), again);
  await browser.close();
  await packIcons([...packPortraits(), ...packWords(), ...packTalks(), ...packItems()]);
  if (existsSync(join(OUT, "redrawn.json"))) packRedrawn(OUT, false);
  const has = existsSync(join(OUT, "maps")) ? readdirSync(join(OUT, "maps")).filter((name) => name.endsWith(".json")).length : 0;
  console.log("all", JSON.stringify(count), "maps ready", has);
}
