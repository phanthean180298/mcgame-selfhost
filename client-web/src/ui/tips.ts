/** The explanations of things, skills, states and pets with the words of the original, for the tip under the mouse and beside the windows. The rules are in game/tips.ts. */
import { numberOf } from "../game/hero.ts";
import { classOf } from "../game/classes.ts";
import type { Bonus, Owned } from "../game/items.ts";
import { growthRank, idOf, looksOf, nameOf, numbersOf, skillPlaces, talentsOf, type Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { Workshop } from "../game/workshop.ts";
import { WingWorkshop } from "../game/workshopWing.ts";
import { backLine, basics, endsAt, gemLines, holeLine, Kind, lasts, locked, materialLine, skillLines, soulLines, suitLines, type Line, type NameTables, type Reader, type ThingFacts } from "../game/tips.ts";
import { itemRow, number, skillFacts, skillRow, stateFacts, stateRow, suitFacts, thingFacts, tipNames, type ItemRow } from "./data.ts";
import { make } from "./dom.ts";
import { extraLines, featherRow, roundOf, type Feathers } from "./gearExtras.ts";
import star from "./original/star.webp";

let reader: (() => Reader) | undefined;
let feathers: Feathers | undefined;
const FEATHERS_LAST = 10_000;
/** Needs that are not met turn red for this character. */
export function readFor(session: Session): void {
  /** One wing at a time is asked for, and what it wears is remembered for a while. */
  let known = { wing: 0, at: 0, holes: Promise.resolve<readonly number[]>([]) };
  feathers = (wing) => {
    if (known.wing !== wing || Date.now() - known.at > FEATHERS_LAST) known = { wing, at: Date.now(), holes: new WingWorkshop(new Workshop(session)).holes(wing).catch(() => []) };
    return known.holes;
  };
  reader = () => ({ level: numberOf(session.self, "level"), hero: numberOf(session.self, "classId"), mana: numberOf(session.self, "currentMp"), things: session.things });
}
const draw = ({ words, value, tone, after }: Line): HTMLElement => make("p", tone ? `fact ${tone}` : "fact", words, ...(value ? [make("b", "", value)] : []), ...(after ? [after] : []));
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
async function gearLines(thing: Owned, row: ItemRow, facts: ThingFacts, names: NameTables, me: Reader | undefined): Promise<readonly HTMLElement[]> {
  const mine = thing.id > 0;
  /** Magic weapons keep their skills where other gear has its gems, and wings are asked for their feathers. */
  const inHoles = facts.kind === Kind.artifact ? { row: [], gems: [] } : facts.kind === Kind.wing ? { row: mine && feathers ? await featherRow(thing.id, feathers) : [], gems: [] } : await holes(thing);
  const { row: drilled, gems } = inHoles;
  const [suit, extras] = await Promise.all([facts.suit ? suitFacts(facts.suit) : undefined, extraLines(thing, facts, names, draw)]);
  const [left, most] = thing.endure ?? [facts.endure, facts.endure];
  const place = names.positions[facts.place];
  const empty = mine ? holeLine(thing, facts) : undefined;
  return [
    ...(thing.stars > 0 && (facts.kind !== Kind.artifact || thing.extras?.grown) ? [make("div", "tip-row", ...Array.from({ length: thing.stars }, () => icon(star)))] : []),
    ...[...(mine ? [{ words: thing.bound ? "Đã khóa" : "Chưa khóa" }] : []), ...(place ? [{ words: `Vị trí trang bị: ${place}` }] : []), ...users(row, true, facts, names, me),
      ...(facts.kind === Kind.artifact && mine && !thing.extras?.grown ? [{ words: "Cấp độ thần khí: ", value: String(thing.stars) }] : []),
      ...(facts.kind !== Kind.dress && most > 0 ? [mine ? red(`Độ bền: ${left}/${most}`, left > 0) : { words: `Độ bền tối đa: ${most}` }] : []),
    ].map(draw),
    ...extras.before, ...[...basics(thing, facts, names), ...locked(thing, names)].map(draw), ...extras.after,
    ...drilled, ...[...(facts.kind === Kind.wing ? [] : gemLines(gems, names)), ...(empty ? [empty] : []), ...soulLines(thing, facts, names, me?.things ?? new Map()), ...(suit ? suitLines(suit, names, TREASURES.has(facts.place)) : [])].map(draw),
  ];
}
/** Everything the original tells about a thing, without its name. */
export async function thingLines(thing: Owned, row: ItemRow): Promise<readonly HTMLElement[]> {
  const [facts, names] = await Promise.all([thingFacts(thing.equipment, thing.template), tipNames()]);
  if (!facts) return [];
  const me = reader?.();
  const mine = thing.id > 0;
  const type = names.types[row[7]];
  const soft = (words: string): readonly Line[] => (words ? [{ words, tone: "soft" }] : []);
  const material = materialLine(row[7], facts.gem, names);
  const first = thing.equipment ? await gearLines(thing, row, facts, names, me) : [
    ...(mine ? [{ words: thing.bound ? "Đã khóa" : "Chưa khóa" }] : []), ...(type ? [{ words: `Loại: ${type}` }] : []), ...users(row, false, facts, names, me),
    ...(material ? [material] : []),
  ].map(draw);
  return [...first, ...[...soft(facts.words), ...(facts.info === facts.words ? [] : soft(facts.info)), ...(thing.maker ? [{ words: `${thing.maker} chế tạo` }] : []),
    ...(thing.until && !thing.equipment ? [{ words: endsAt(thing.until) }] : !mine && facts.minutes ? [{ words: lasts(facts.minutes) }] : []), ...(mine ? [backLine(facts, thing.bound)] : [])].map(draw)];
}
export const thingTip = async (thing: Owned, row: ItemRow, name: string, quality: string): Promise<HTMLElement> => {
  const [lines, round] = await Promise.all([thingLines(thing, row), thing.equipment && MAIN_WEAPONS.has(row[7]) ? roundOf(thing) : ""]);
  return box(name + round, lines, quality);
};

export async function skillTip(id: number, onPet = false): Promise<HTMLElement | undefined> {
  const [row, facts, names] = await Promise.all([skillRow(id), skillFacts(id), tipNames()]);
  if (!row || !facts) return undefined;
  const [about, state] = facts.state > 0 ? await Promise.all([stateFacts(facts.state), stateRow(facts.state)]) : [];
  const lines = skillLines(facts, [row[2], row[4], row[5]], names, about && state && { ...about, name: state[0] }, onPet ? undefined : reader?.());
  return box(row[0], lines.map(draw));
}
/** An effect that lasts after a fight. What is left of it is told by the caller. */
export async function stateTip(id: number, left: string): Promise<HTMLElement> {
  const [row, facts] = await Promise.all([stateRow(id), stateFacts(id)]);
  const lines: readonly Line[] = [...(facts && facts.level > 0 ? [{ words: `Cấp: ${facts.level}` }] : []), ...(facts?.words ? [{ words: facts.words, tone: "soft" } as const] : []), { words: left || "Duy trì: Vĩnh viễn" }];
  return box(row?.[0] ?? `Hiệu ứng ${id}`, lines.map(draw));
}
const QUALITIES = ["common", "green", "blue", "purple", "orange"] as const;
const hundredths = (value: unknown): string => String(Math.round((Number(value) || 0) * 100) / 100);
export async function petTip(pet: Pet): Promise<HTMLElement> {
  const names = await tipNames();
  const about = numbersOf(pet);
  const [kind, element, needed, stars] = [numberOf(looksOf(pet), "classId"), numberOf(pet, "element"), numberOf(looksOf(pet), "useLv"), numberOf(pet, "upgradeNum")];
  const learned = (await Promise.all(skillPlaces(pet).filter((id) => id > 0).map(skillRow))).flatMap((row) => (row ? [row[0]] : []));
  const lines: readonly Line[] = [
    ...(names.petClasses[kind] ? [{ words: `Hệ: ${names.petClasses[kind]}` }] : []), { words: `Cấp: ${numberOf(pet, "level")}` }, { words: `Mệnh: ${numberOf(about, "life")}` }, { words: numberOf(pet, "binded") > 0 ? "Đã khóa" : "Chưa khóa" },
    ...(needed > 0 ? [red(`Cấp độ mang theo: ${needed}`, (reader?.().level ?? needed) >= needed)] : []),
    { words: "Phẩm chất: ", value: `${hundredths(about.growRate)}+${hundredths(about.growRateAdd)}` },
    ...talentsOf(about).map(({ name, final }): Line => ({ words: `${name}: `, value: number.format(final) })),
    ...(element > 0 ? [{ words: `Nguyên tố: ${names.elements[element] ?? ""}` }] : []),
    ...(learned.length > 0 ? [{ words: "Kỹ năng:", tone: "head" } as const, { words: learned.join(", ") }] : []),
  ];
  const row = stars > 0 ? [make("div", "tip-row", ...Array.from({ length: stars }, () => icon(star)))] : [];
  return box(nameOf(pet) || `Pet ${idOf(pet)}`, [...row, ...lines.map(draw)], QUALITIES[growthRank(numberOf(pet, "growRate"))]);
}
