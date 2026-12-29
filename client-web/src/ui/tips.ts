/** The explanations of things, skills, states and pets with the words of the original, for the tip under the mouse and beside the windows. The rules are in game/tips.ts. */
import { numberOf } from "../game/hero.ts";
import { classOf } from "../game/classes.ts";
import type { Bonus, Owned } from "../game/items.ts";
import { canGuard, readGuard, type Guard } from "../game/petGuard.ts";
import type { Pet } from "../game/pets.ts";
import { coloursOf, wornTogether } from "../game/petSuit.ts";
import type { Session } from "../game/session.ts";
import { Workshop } from "../game/workshop.ts";
import { WingWorkshop } from "../game/workshopWing.ts";
import { back, basics, endsAt, gemLines, holeLine, Kind, lasts, locked, materialLine, skillLines, soulLines, suitLines, type Line, type NameTables, type Reader, type ThingFacts } from "../game/tips.ts";
import { itemRow, skillFacts, skillRow, stateFacts, stateRow, suitFacts, thingFacts, tipNames, type ItemRow } from "./data.ts";
import { make } from "./dom.ts";
import { extraLines, featherRow, roundOf, type Feathers } from "./gearExtras.ts";
import { drawPetTip } from "./petTip.ts";
import "./thingBox.css";
import star from "./original/gearstar.webp";

let reader: (() => Reader) | undefined;
let feathers: Feathers | undefined;
let together: ((thing: Owned) => ReturnType<typeof wornTogether>) | undefined;
const FEATHERS_LAST = 10_000;
let guards: (() => Promise<Guard | undefined>) | undefined;
const GUARDS_LAST = 60_000;
/** Needs that are not met turn red for this character. */
export function readFor(session: Session): void {
  /** One wing at a time is asked for, and what it wears is remembered for a while. */
  let known = { wing: 0, at: 0, holes: Promise.resolve<readonly number[]>([]) };
  feathers = (wing) => {
    if (known.wing !== wing || Date.now() - known.at > FEATHERS_LAST) known = { wing, at: Date.now(), holes: new WingWorkshop(new Workshop(session)).holes(wing).catch(() => []) };
    return known.holes;
  };
  let asked = { at: 0, guard: Promise.resolve<Guard | undefined>(undefined) };
  guards = () => {
    if (Date.now() - asked.at > GUARDS_LAST) asked = { at: Date.now(), guard: readGuard(session).catch(() => undefined) };
    return asked.guard;
  };
  together = (thing) => wornTogether(thing, session.pets, session.things);
  reader = () => ({ level: numberOf(session.self, "level"), hero: numberOf(session.self, "classId"), mana: numberOf(session.self, "currentMp"), things: session.things });
}
const QUALITIES = ["common", "green", "blue", "purple", "orange"] as const;
const inColour = (words: string, colour: number): HTMLElement => { const part = make("b", "", words); part.dataset.quality = QUALITIES[colour] ?? "common"; return part; };
const draw = ({ words, value, tone, after, colour }: Line): HTMLElement => make("p", tone ? `fact ${tone}` : "fact", colour ? inColour(words, colour) : words, ...(value ? [make("b", "", value)] : []), ...(after ? [after] : []));
const box = (name: string, lines: readonly HTMLElement[], quality?: string): HTMLElement => {
  const head = make("h3", "", name);
  if (quality) head.dataset.quality = quality;
  return make("section", "about-item", head, ...lines);
};
const icon = (path: string): HTMLElement => Object.assign(make("img"), { src: path, alt: "" });

const PET_BOOK = 506;
const MAIN_WEAPONS = new Set([800]);
/** These two pieces of pet gear give all of a set at once. */
const TREASURES = new Set([56, 57]);
const ALL_CLASSES = 6;
const [PERSON, PET, BOTH, NOBODY] = [1, 2, 3, 4];
const red = (words: string, met: boolean): Line => ({ words, ...(met ? {} : { tone: "bad" }) });

/** Who may use it, and from which level on. */
function users([, , , level, , classes, use, type, , quality]: ItemRow, equipment: boolean, facts: ThingFacts, names: NameTables, me: Reader | undefined): readonly Line[] {
  const high = red(`Cấp độ cần: ${level}`, use === PET || !me || me.level >= level);
  const levels = level > 0 ? [high] : [];
  if (use === NOBODY) return equipment ? [{ words: "Đối tượng dùng: Không thể dùng" }] : [];
  if (type === PET_BOOK && !equipment) {
    const kinds = classes.length === 0 || classes.length === ALL_CLASSES ? "Tất cả hệ" : classes.map((id) => names.petClasses[id] ?? "").join(" ");
    return [{ words: `Đối tượng dùng: ${kinds}${quality ? ` (${names.petQualities[quality] ?? ""} trở lên)` : ""}` }, ...levels];
  }
  if (use === PET) return [{ words: `Đối tượng dùng: ${facts.kind === Kind.petGear && facts.pets ? facts.pets : "Pet"}` }, ...levels];
  if (use === BOTH) return [{ words: "Đối tượng dùng: Người chơi và Pet" }, ...levels];
  if (use !== PERSON) return levels;
  const all = classes.length === ALL_CLASSES;
  const fits = !me || classes.includes(me.hero);
  const heroes = classes.map((id) => classOf(id)?.name ?? "").join(" ");
  if (equipment) return [...(classes.length > 0 ? [red(`Đối tượng dùng: ${all ? "Mọi nghề" : heroes}`, fits)] : []), ...levels];
  return [{ words: "Đối tượng dùng: Người chơi" }, ...levels, ...(classes.length > 0 ? [red(`Nghề nghiệp cần: ${all ? "Tất cả" : heroes}`, fits)] : [])];
}
async function holes(thing: Owned): Promise<{ readonly row: readonly HTMLElement[]; readonly gems: readonly Bonus[] }> {
  const all = await Promise.all((thing.gems ?? []).map(async (id) => (id > 0 ? { facts: await thingFacts(false, id), picture: (await itemRow(false, id))?.[1] } : undefined)));
  const row = all.map((gem) => (gem?.picture ? icon(`/art/icons/${gem.picture}`) : make("i")));
  return { row: row.length > 0 ? [make("div", "tip-row", ...row)] : [], gems: all.flatMap((gem) => (gem?.facts?.gem ? [gem.facts.gem] : [])) };
}
/** The colours that the pieces worn with this one give to the lines of their set. */
async function setColours(thing: Owned, set: number): Promise<readonly number[]> {
  const { pieces, whole } = together?.(thing) ?? { pieces: [], whole: false };
  const sets = await Promise.all(pieces.map(async ({ template }) => (await thingFacts(true, template))?.suit));
  return coloursOf(pieces.filter((_, index) => sets[index] === set).map(({ color }) => color), whole);
}
async function gearLines(thing: Owned, row: ItemRow, facts: ThingFacts, names: NameTables, me: Reader | undefined): Promise<readonly HTMLElement[]> {
  const mine = thing.id > 0;
  /** Magic weapons keep their skills where other gear has its gems, and wings are asked for their feathers. */
  const inHoles = facts.kind === Kind.artifact ? { row: [], gems: [] } : facts.kind === Kind.wing ? { row: mine && feathers ? await featherRow(thing.id, feathers) : [], gems: [] } : await holes(thing);
  const { row: drilled, gems } = inHoles;
  const [suit, extras, colours] = await Promise.all([facts.suit ? suitFacts(facts.suit) : undefined, extraLines(thing, facts, names, draw), facts.suit && facts.kind === Kind.petGear ? setColours(thing, facts.suit) : []]);
  const [left, most] = thing.endure ?? [facts.endure, facts.endure];
  const place = names.positions[facts.place];
  const empty = mine ? holeLine(thing, facts) : undefined;
  const [talents, spirits] = [extras.after, extras.end];
  return [
    ...[...(place ? [{ words: `Vị trí trang bị: ${place}` }] : []), ...users(row, true, facts, names, me),
      ...(facts.kind === Kind.artifact && mine && !thing.extras?.grown ? [{ words: "Cấp độ thần khí: ", value: String(thing.stars) }] : [])].map(draw),
    ...extras.before,
    ...[...basics(thing, facts, names), ...(facts.kind !== Kind.dress && most > 0 ? [mine ? red(`Độ bền: ${left}/${most}`, left > 0) : { words: `Độ bền tối đa: ${most}` }] : []), ...locked(thing, names), ...soulLines(thing, facts, names, me?.things ?? new Map())].map(draw),
    ...talents, ...(suit ? suitLines(suit, names, TREASURES.has(facts.place), colours) : []).map(draw),
    ...(facts.kind === Kind.wing ? [] : gemLines(gems, names)).map(draw), ...drilled, ...(empty ? [draw(empty)] : []), ...spirits,
  ];
}
const MONEY = ["money", "moneyBind"] as const;
/** What a shop pays, behind the coin as in the original. */
function priceOf(facts: ThingFacts, bound: boolean): HTMLElement {
  const paid = back(facts);
  return paid === undefined ? make("p", "fact unsold", "Không thể bán") : make("p", "fact price", make("i", `coin ${MONEY[bound ? 1 : 0]}`), make("b", "", paid), " (Giá bán ra)");
}
interface ThingWords { readonly stars: readonly HTMLElement[]; readonly maker: string; readonly lines: readonly HTMLElement[] }
/** Everything the original tells about a thing below its name, in its order. */
async function thingWords(thing: Owned, row: ItemRow): Promise<ThingWords | undefined> {
  const [facts, names] = await Promise.all([thingFacts(thing.equipment, thing.template), tipNames()]);
  if (!facts) return undefined;
  const me = reader?.();
  const mine = thing.id > 0;
  const type = names.types[row[7]];
  const material = materialLine(row[7], facts.gem, names);
  const gear = thing.equipment;
  const middle = gear ? await gearLines(thing, row, facts, names, me) : [...(type ? [{ words: `Loại: ${type}` }] : []), ...users(row, false, facts, names, me), ...(material ? [material] : [])].map(draw);
  const lasting = thing.until && !gear ? endsAt(thing.until) : !mine && facts.minutes ? lasts(facts.minutes) : "";
  const starred = thing.stars > 0 && (facts.kind !== Kind.artifact || thing.extras?.grown);
  return {
    stars: gear && starred ? Array.from({ length: thing.stars }, () => icon(star)) : [],
    maker: thing.maker ? `${thing.maker} chế tạo` : "",
    lines: [...(facts.words ? [draw({ words: facts.words, tone: "about" })] : []), ...middle, ...[...(facts.info && facts.info !== facts.words ? [facts.info] : []), ...(lasting ? [lasting] : [])].map((words) => draw({ words, tone: "info" })), ...(mine ? [priceOf(facts, thing.bound)] : [])],
  };
}
export interface Head { readonly name: string; readonly picture: string; readonly quality: string }
/** The box of the original: the picture with the name and the stars beside it, below them whether it is locked and who made it, then the lines. The head stands at once, the rest when it is read. */
export function thingBox(thing: Owned, row: ItemRow, { name, picture, quality }: Head): { readonly view: HTMLElement; readonly ready: Promise<void> } {
  /** The element stands between the name and its level, as in the original. */
  const [, called = name, level = ""] = /^(.*?)(\+\d+)?$/.exec(name) ?? [];
  const element = make("span");
  const title = make("h3", "", called, element, level);
  title.dataset.quality = quality;
  const [stars, maker, facts] = [make("div", "thing-stars"), make("span", "thing-maker"), make("div", "facts")];
  const lock = make("span", "thing-lock", thing.id > 0 ? (thing.bound ? "Đã khóa" : "Chưa khóa") : "");
  const view = make("section", "about-item thing", make("header", "", picture ? icon(picture) : make("i"), title, stars, make("p", "", lock, maker)), facts);
  const fill = async (): Promise<void> => {
    const [words, round] = await Promise.all([thingWords(thing, row), thing.equipment && MAIN_WEAPONS.has(row[7]) ? roundOf(thing) : ""]);
    const kind = thing.equipment ? (thing.element ?? 0) : 0;
    if (kind > 0) {
      const { elements, elementColors } = await tipNames();
      element.textContent = `[${elements[kind] ?? ""}]`;
      element.style.color = elementColors[kind] ?? "";
    }
    title.append(round);
    if (!words) { if (row[2]) facts.append(draw({ words: row[2], tone: "about" })); return; }
    stars.append(...words.stars);
    maker.textContent = words.maker;
    facts.append(...words.lines);
  };
  return { view, ready: fill() };
}
export async function thingTip(thing: Owned, row: ItemRow, head: Head): Promise<HTMLElement> {
  const { view, ready } = thingBox(thing, row, head);
  await ready;
  return view;
}

export async function skillTip(id: number, onPet = false): Promise<HTMLElement | undefined> {
  const [row, facts, names] = await Promise.all([skillRow(id), skillFacts(id), tipNames()]);
  if (!row || !facts) return undefined;
  const [about, state] = facts.state > 0 ? await Promise.all([stateFacts(facts.state), stateRow(facts.state)]) : [];
  const lines = skillLines(facts, [row[2], row[4], row[5]], names, about && state && { ...about, name: state[0] }, onPet ? undefined : reader?.());
  return box(row[0], lines.map(draw));
}
/** A name with lines below it, for things that have no table of their own. */
export const linesTip = (name: string, lines: readonly Line[]): HTMLElement => box(name, lines.map(draw));
/** An effect that lasts after a fight. What is left of it is told by the caller. */
export async function stateTip(id: number, left: string, own?: { readonly name: string; readonly words: string }): Promise<HTMLElement> {
  if (own) return box(own.name, [{ words: own.words, tone: "soft" } as const, { words: left }].map(draw));
  const [row, facts] = await Promise.all([stateRow(id), stateFacts(id)]);
  const lines: readonly Line[] = [...(facts && facts.level > 0 ? [{ words: `Cấp: ${facts.level}` }] : []), ...(facts?.words ? [{ words: facts.words, tone: "soft" } as const] : []), { words: left || "Duy trì: Vĩnh viễn" }];
  return box(row?.[0] ?? `Hiệu ứng ${id}`, lines.map(draw));
}
export const petTip = async (pet: Pet): Promise<HTMLElement> => drawPetTip(pet, reader?.().level ?? 0, canGuard(pet) ? await guards?.() : undefined);
