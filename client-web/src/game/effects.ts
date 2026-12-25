/**
 * The pictures of skills in a fight. The data of the original has 328 effects but nothing that says which skill shows which
 * (all four effect columns of the skill table are 0), so this is our own choice, made from the name, the kind and the element.
 */
export type Kind = "fire" | "nature" | "water" | "ice" | "thunder" | "earth" | "light" | "dark" | "wind" | "music" | "sword" | "ball" | "burst" | "slash" | "heal" | "bless" | "curse" | "sleep";
/** `middle` puts the whole picture around the body, for effects drawn somewhere else in their file. `times` repeats short ones. */
export interface Effect { readonly look: string; readonly size: number; readonly middle?: true; readonly times?: number }
const eff = (number: string, more: Partial<Effect> = {}): Effect => ({ look: `2080130${number}`, size: 1, ...more });
export const EFFECTS: Readonly<Record<Kind, Effect>> = {
  fire: eff("000463", { size: 0.35, middle: true }),
  nature: eff("000464", { size: 0.32, middle: true }),
  water: eff("000465", { size: 0.35, middle: true }),
  ice: eff("000457", { size: 1.3 }),
  thunder: eff("100008", { times: 9 }),
  earth: eff("000413", { size: 0.45, middle: true }),
  light: eff("000417", { size: 1.3, times: 2 }),
  dark: eff("000411", { size: 0.8, middle: true }),
  wind: eff("000450", { size: 0.6, middle: true }),
  music: eff("000333", { size: 1.5 }),
  sword: eff("000446"),
  ball: eff("000407", { size: 1.5, middle: true, times: 2 }),
  burst: eff("102024", { size: 1.2, middle: true }),
  slash: eff("010008"),
  heal: eff("000022"),
  bless: eff("001010", { size: 1.2 }),
  curse: eff("010015"),
  sleep: eff("000016", { size: 1.4 }),
};

/** The columns of the skill table that matter here. */
export interface SkillTraits { readonly name: string; readonly type: number; readonly element: number; readonly target: number }
const Type = { close: 1, remote: 2, heal: 5, stateAdd: 6, stateDel: 7, wound: 8, restore: 9 } as const;
const AGAINST = new Set([4, 5, 6, 7]);
/** The first word that fits wins, so the clear ones stand before the vague ones. */
const WORDS: readonly (readonly [RegExp, Kind])[] = [
  [/lôi|sấm|sét|điện/, "thunder"],
  [/hỏa|viêm|lửa|dung nham|diệm|liệt nhật/, "fire"],
  [/băng|hàn|tuyết|sương/, "ice"],
  [/độc|mộc|thụ|đằng|rừng|lâm/, "nature"],
  [/thủy|hải|nước|sóng/, "water"],
  [/thạch|địa|sơn/, "earth"],
  [/phong|quyển/, "wind"],
  [/kiếm|đao|nhẫn|trảm|lưỡi/, "sword"],
  [/âm|khúc|điệp|khiếu|hống|gầm|vịnh|ca/, "music"],
  [/quang|thánh|thần|thiên phạt|sáng/, "light"],
  [/ám|hắc|ma|tà|hồn|tử|diệt|huyết|quỷ/, "dark"],
  [/cầu/, "ball"],
];
const ELEMENTS: Readonly<Record<number, Kind>> = { 1: "light", 2: "wind", 3: "wind", 4: "earth", 5: "ice", 6: "fire" };
/** Whole words only, so that "ma" is not found in "mang". */
const holds = (words: string, part: RegExp): boolean => new RegExp(`(?<!\\p{L})(?:${part.source})(?!\\p{L})`, "u").test(words);

/** Names come with ornaments around them, such as ∮ and ★, or with the gem that gives them ("Bảo Thạch*"), and are the same skill. */
export const plainName = (name: string): string => name.normalize("NFC").replace(/^.*\*/u, "").replace(/^[^\p{L}]+|[^\p{L}\p{N}]+$/gu, "").replace(/^ㄨ|ㄨ$/gu, "").toLowerCase();

export function kindOf({ name, type, element, target }: SkillTraits): Kind {
  const words = plainName(name);
  if (type === Type.heal || type === Type.restore) return "heal";
  if (type === Type.stateAdd || type === Type.stateDel) {
    if (!AGAINST.has(target)) return "bless";
    return holds(words, /miên|thôi miên|ngủ/) ? "sleep" : "curse";
  }
  const named = WORDS.find(([part]) => holds(words, part))?.[1];
  if (named) return named;
  if (type === Type.wound) return "nature";
  return ELEMENTS[element] ?? (type === Type.close || type === Type.remote ? "slash" : "burst");
}
/** Medicine and other things used in a fight come without a name: what they do decides. */
export function medicineEffect(news: Readonly<Record<string, unknown>>): Effect | undefined {
  if (news.rHp || news.rMp || news.rSp) return EFFECTS.heal;
  return news.buffAdd || news.buffColDel ? EFFECTS.bless : undefined;
}
export type SkillKinds = Readonly<Record<string, Kind>>;
export const effectOf = (kinds: SkillKinds, name: string): Effect | undefined => { const kind = kinds[plainName(name)]; return kind && EFFECTS[kind]; };
