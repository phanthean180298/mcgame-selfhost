/** What the explanations under the mouse say about things, skills and states: the words, order and numbers of the original. Pure rules, the look is in ui/tips.ts. */
import { Places, type Bonus, type Owned, type Things } from "./items.ts";
import { number } from "./numbers.ts";

type Names = Readonly<Record<string, string>>;
export interface NameTables {
  readonly types: Names; readonly positions: Names; readonly props: Names; readonly gems: Names; readonly suits: Names; readonly souls: Names; readonly elements: Names; readonly elementColors: Names;
  readonly petClasses: Names; readonly petQualities: readonly string[]; readonly skillKinds: readonly string[]; readonly skillTypes: Names; readonly areas: Names; readonly growth: Readonly<Record<string, readonly number[]>>;
}
/** "sold" tells whether shops buy it back, "partner" is the gear that wakes its soul, "minutes" how long it lasts. */
export interface ThingFacts {
  readonly kind: number; readonly place: number; readonly words: string; readonly info: string; readonly price: number; readonly gold: number; readonly sold: boolean; readonly endure: number;
  readonly gem?: Bonus; readonly partner?: readonly [id: number, name: string]; readonly suit?: number; readonly pets?: string; readonly minutes?: number;
}
export interface SuitFacts { readonly name: string; readonly words: string; readonly bonuses: readonly Bonus[] }
export interface SkillFacts {
  readonly level: number; readonly type: number; readonly guild: boolean; readonly targets: number; readonly area: number; readonly need: number; readonly state: number; readonly rounds: number; readonly rate: number;
  readonly words: string; readonly info: string;
}
export interface StateFacts { readonly level: number; readonly words: string; readonly good: boolean; readonly code: string }

/** How a line looks: a number stands out, a need that is not met is red, what does not count yet is grey. */
export type Tone = "" | "about" | "info" | "head" | "bad" | "off" | "soft" | "good";
export interface Line { readonly words: string; readonly value?: string; readonly tone?: Tone; readonly after?: string; /** Colour of the gear that makes the line count. */ readonly colour?: number }
/** What the tips must know about the one who reads them. */
export interface Reader { readonly level: number; readonly hero: number; readonly mana: number; readonly things: Things }

export const Kind = { gather: 12, petGear: 9, artifact: 8, flyer: 10, dress: 11, wing: 13 } as const;
const MAGIC_PLACES = [15, 20] as const;
const STAR_SHARES = [1, 1.1, 1.21, 1.33, 1.46, 1.61, 1.77, 1.94, 2.14, 2.36, 2.6];
const PERCENT = new Set([24, 25]);
const MOST_HOLES = 10;
/** A shop buys back for a quarter. */
const BACK = 4;
const isMagic = ({ place }: ThingFacts): boolean => place >= MAGIC_PLACES[0] && place <= MAGIC_PLACES[1];

/** The two main numbers grow with the stars, the other two never do. */
export function basics(thing: Owned, facts: ThingFacts, names: NameTables): readonly Line[] {
  const magic = isMagic(facts);
  return thing.bonuses.map(([prop, amount], index) => {
    const main = index < (thing.mains ?? 0);
    const share = !main ? 1 : magic ? names.growth[prop]?.[thing.stars] ?? 1 : STAR_SHARES[thing.stars] ?? 1;
    /** Without the rounding 100 x 1.1 would lose one. */
    const value = Math.trunc(Number((amount * share).toFixed(6)));
    return { words: `${names.props[prop] ?? `Thuộc tính ${prop}`}: `, value: `${number.format(value)}${PERCENT.has(prop) ? "%" : ""}`, ...(magic && main ? { after: ` (${number.format(amount)})` } : {}) };
  });
}
/** A share of the main numbers that counts only while the thing is locked. */
export function locked(thing: Owned, names: NameTables): readonly Line[] {
  if (!thing.fixed?.length) return [];
  return [{ words: "Thuộc tính khóa:", tone: "head" }, ...thing.fixed.map(([prop, share]): Line => ({ words: `Trang bị này có ${names.props[prop] ?? ""}: `, value: `${share}%`, ...(thing.bound ? {} : { tone: "off" }) }))];
}
/** What the gems add, each kind together. */
export function gemLines(gems: readonly Bonus[], names: NameTables): readonly Line[] {
  const sums = new Map<number, number>();
  for (const [prop, amount] of gems) sums.set(prop, (sums.get(prop) ?? 0) + amount);
  return sums.size === 0 ? [] : [{ words: "Thuộc tính bảo thạch:", tone: "head" }, ...[...sums].map(([prop, amount]): Line => ({ words: `${names.gems[prop] ?? ""}: `, value: number.format(amount) }))];
}
const Type = { petBook: 506, petMaterial: 507, handyBag: 517, spiritBook: 521 } as const;
const Material = { wash: 2, strengthen: 3 } as const;
const WASHES = ["", "Lực", "Xảo", "Nhẫn", "Trí", "Thần"];
/** What a thing in the bag adds. The two columns mean a number of a gem only for gems: for materials of pets, bags and books they mean something else. */
export function materialLine(type: number, gem: Bonus | undefined, names: NameTables): Line | undefined {
  if (!gem || type === Type.petBook || type === Type.spiritBook) return undefined;
  const [prop, amount] = gem;
  if (type === Type.handyBag) return { words: "Số ô: ", value: number.format(amount) };
  if (type !== Type.petMaterial) return names.gems[prop] ? { words: `${names.gems[prop]}: `, value: number.format(amount) } : undefined;
  if (prop === Material.strengthen) return { words: "Tăng hệ số: ", value: String(amount / 100) };
  return prop === Material.wash && WASHES[amount] ? { words: `Tẩy tủy đan: ${WASHES[amount]}` } : undefined;
}
export function holeLine(thing: Owned, { kind }: ThingFacts): Line | undefined {
  if (kind === Kind.wing) return undefined;
  if (kind === Kind.petGear || kind === Kind.flyer || kind === Kind.dress || kind === Kind.artifact) return kind === Kind.petGear ? undefined : { words: "Không thể đục lỗ, không thể khảm nạm", tone: "soft" };
  const gems = thing.gems ?? [];
  const words = [...(gems.some((gem) => gem <= 0) ? ["Có thể khảm nạm bảo thạch"] : []), ...(gems.length < MOST_HOLES ? ["Có thể dùng kim cương để đục lỗ"] : [])];
  return words.length > 0 ? { words: words.join(", "), tone: "soft" } : undefined;
}
/** A soul wakes when its partner is worn too and both have the same element. */
export function soulAwake(thing: Owned, { partner }: ThingFacts, things: Things): boolean {
  const isWorn = ({ equipment, place }: Owned): boolean => equipment && place >= Places.worn[0] && place <= Places.worn[1];
  return isWorn(thing) && (thing.element ?? 0) > 0 && [...things.values()].some((one) => isWorn(one) && one.template === partner?.[0] && one.element === thing.element);
}
export function soulLines(thing: Owned, facts: ThingFacts, names: NameTables, things: Things): readonly Line[] {
  if (!thing.soul || !facts.partner) return [];
  const [awake, element] = [soulAwake(thing, facts, things), names.elements[thing.element ?? 0] ?? ""];
  const tone = awake ? {} : ({ tone: "off" } as const);
  return [{ words: "Linh hồn:", tone: "head" }, { words: `Cần: ${facts.partner[1]} kích hoạt [${element}]`, ...tone }, { words: `${names.souls[thing.soul[0]] ?? ""}: `, value: `${thing.soul[1]}%`, ...tone }];
}
const SHARES = new Set([2, 4, 6, 8, 10, 12, 26]);
const [HURT, CRITICAL] = [26, 27];
const STRENGTH: Readonly<Record<number, number>> = { 2: 0.5, 3: 1, 4: 2 };
/** A set gives half to twice its numbers, depending on the colour of its parts. A line that counts tells its number in that colour, the others are grey. */
export function suitLines(suit: SuitFacts, names: NameTables, whole: boolean, colours: readonly number[] = []): readonly Line[] {
  const look = (colour = 0): Pick<Line, "tone" | "colour"> => (colour > 0 ? { colour } : { tone: "off" });
  const range = (prop: number, amount: number, colour = 0): string => {
    const divide = prop === HURT ? 100 : prop === CRITICAL ? 10_000 : 1;
    const show = (value: number): string => (prop === CRITICAL ? (value / divide).toFixed(2) : divide === 1 ? String(Math.trunc(value)) : String(value / divide));
    const end = SHARES.has(prop) ? "%" : "";
    const strength = STRENGTH[colour];
    return strength ? `${show(amount * strength)}${end}` : `${show(amount * 0.5)}${end}-${show(amount * 2)}${end}`;
  };
  const lines = suit.bonuses.flatMap(([prop, amount], index): readonly Line[] => (prop > 0 && amount > 0 ? [{ words: `${names.suits[prop] ?? ""}: ${range(prop, amount, colours[index])}${whole ? "" : ` (${index + 2} bộ)`}`, ...look(colours[index]) }] : []));
  return [{ words: `Thuộc tính bộ trang bị (${suit.name})`, tone: "head" }, { words: "Màu lam trở lên có thể kích hoạt", tone: "head" }, ...lines, ...(suit.words ? [{ words: suit.words, ...look(whole ? colours[0] : 0) }] : [])];
}
const MINUTES = { year: 16_293_600, month: 44_640, day: 1440, hour: 60 } as const;
export function lasts(minutes: number): string {
  const parts = [[Math.floor(minutes / MINUTES.year), "năm"], [Math.floor(minutes / MINUTES.month) % 365, "tháng"], [Math.floor(minutes / MINUTES.day) % 31, "ngày"], [Math.floor(minutes / MINUTES.hour) % 24, "giờ"], [minutes % 60, "phút"]] as const;
  return `Thời hạn: ${parts.filter(([many]) => many > 0).map(([many, name]) => `${many} ${name}`).join(" ")}`;
}
export function endsAt(time: number): string {
  const day = new Date(time);
  return `Hạn dùng đến: ${day.getHours()} giờ ${day.getMinutes()} phút ngày ${day.getDate()} tháng ${day.getMonth() + 1} năm ${day.getFullYear()}`;
}
/** What a shop pays for it, or nothing if it buys no such thing. */
export function back({ price, gold, sold }: ThingFacts): string | undefined {
  return sold ? number.format(gold > 0 ? 1 : Math.trunc(price / BACK)) : undefined;
}

const Skill = { active: 1, passive: 2, state: 3, ring: 5 } as const;
/** The chance of these two depends on the levels alone, that of the spirits on nothing. */
const SURE = /^buff_elf/;
const BY_LEVEL = /^BUFF200(241|331)$/;
export const costWords = (mp: number, sp: number): string => {
  const amount = (value: number): string => (value < 1 ? `${Math.trunc(Number((value * 100).toFixed(6)))}%` : number.format(Math.trunc(value)));
  return mp > 0 ? `MP cần: ${amount(mp)}` : sp > 0 ? `Tiêu hao SP: ${amount(sp)}` : "";
};
export function skillLines(facts: SkillFacts, [kind, mp, sp]: readonly [kind: number, mp: number, sp: number], names: NameTables, state: (StateFacts & { readonly name: string }) | undefined, reader: Reader | undefined): readonly Line[] {
  const area = names.areas[facts.area];
  const cost = costWords(mp, sp);
  const lasting = state && kind !== Skill.passive && kind !== Skill.ring;
  return [
    { words: `Cấp: ${facts.level}` },
    { words: `Loại: ${facts.guild ? `${names.skillKinds[Skill.passive]}-Bang hội` : `${names.skillKinds[kind] ?? ""}-${names.skillTypes[facts.type] ?? ""}`}` },
    ...(facts.targets >= 1 && kind === Skill.active ? [{ words: `Mục tiêu: ${facts.targets}${area ? ` [${area}]` : ""}` }] : []),
    ...(cost ? [{ words: cost, ...(reader && mp > reader.mana ? { tone: "bad" as const } : {}) }] : []),
    ...(facts.need > 0 ? [{ words: `Cấp độ cần: ${facts.need}`, ...(reader && reader.level < facts.need ? { tone: "bad" as const } : {}) }] : []),
    ...(facts.words ? [{ words: facts.words, tone: "soft" as const }] : []),
    ...(facts.info ? [{ words: facts.info, tone: "soft" as const }] : []),
    ...(lasting ? [{ words: `Hỗ trợ: ${state.name}`, tone: "good" as const }] : []),
    ...(state ? [{ words: `Hiệu quả: ${state.words}`, tone: "good" as const }] : []),
    ...(lasting ? [{ words: `Duy trì: ${facts.rounds} lượt`, tone: "good" as const }] : []),
    ...(lasting && kind !== Skill.state ? [{ words: `Tỷ lệ: ${facts.rate}%`, tone: "good" as const }] : []),
    ...(lasting && kind !== Skill.state && !state.good && !SURE.test(state.code) ? [{ words: BY_LEVEL.test(state.code) ? "(Tỉ lệ cuối phụ thuộc vào sự chênh lệch cấp độ)" : "(Xác suất cuối cùng còn chịu ảnh hưởng sự khác biệt cấp độ, tinh thần, độ chính xác và tính kháng tương ứng)", tone: "soft" as const }] : []),
  ];
}
