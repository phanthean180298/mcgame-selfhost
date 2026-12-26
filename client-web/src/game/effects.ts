/**
 * The pictures of skills in a fight. The data of the original has 328 effects but nothing that says which skill shows which
 * (all four effect columns of the skill table are 0), so this is our own choice, made from the name, the kind and the element.
 * To correct one skill, write its name with the right kind into BY_NAME, and run `pnpm pictures` for the table the game reads.
 */
export type Kind = "fire" | "nature" | "water" | "ice" | "thunder" | "earth" | "light" | "dark" | "wind" | "music" | "sword" | "ball" | "burst" | "slash" | "heal" | "bless" | "curse" | "sleep"
  | "poison" | "hammer" | "claw" | "petals" | "bomb" | "skull" | "star" | "impact" | "shield" | "rage" | "cleanse" | "revive" | "phoenix" | "stone" | "seal" | "daze" | "butterfly"
  | "naga" | "soulLock" | "heartbeat" | "clover" | "faith" | "crows";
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
  music: eff("000333", { size: 1.5, middle: true }),
  sword: eff("000446"),
  ball: eff("000407", { size: 1.5, middle: true, times: 2 }),
  burst: eff("102024", { size: 1.2, middle: true }),
  slash: eff("010008"),
  heal: eff("000022"),
  bless: eff("001010", { size: 1.2 }),
  curse: eff("010015"),
  sleep: eff("000016", { size: 1.4, middle: true }),
  poison: eff("000415", { size: 1.2, middle: true }),
  hammer: eff("000424", { middle: true }),
  claw: eff("000328", { size: 1.1, middle: true }),
  petals: eff("100006", { size: 0.45, middle: true }),
  bomb: eff("000431", { size: 1.2 }),
  skull: eff("000307", { size: 0.5, middle: true, times: 3 }),
  star: eff("102041", { middle: true }),
  impact: eff("000312", { size: 1.3, middle: true, times: 2 }),
  shield: eff("100007", { size: 1.6, middle: true }),
  rage: eff("102030", { size: 0.7, middle: true }),
  cleanse: eff("102034", { middle: true }),
  revive: eff("102082", { size: 1.4, middle: true }),
  phoenix: eff("000315", { middle: true }),
  stone: eff("000033", { middle: true }),
  seal: eff("000021", { size: 0.8, middle: true }),
  daze: eff("000019", { size: 2, middle: true }),
  butterfly: eff("102101", { size: 1.4, middle: true }),
  /** Drawn for the birth skills of the divine pets. The ring on the ground lies under the feet, so nothing is moved to the middle. */
  naga: eff("900001"),
  soulLock: eff("900002"),
  heartbeat: eff("900003"),
  clover: eff("900004"),
  faith: eff("900005"),
  crows: eff("900006"),
};

/** The columns of the skill table that matter here. */
export interface SkillTraits { readonly name: string; readonly type: number; readonly element: number; readonly target: number }
const Type = { close: 1, remote: 2, heal: 5, stateAdd: 6, stateDel: 7, wound: 8, restore: 9 } as const;
const AGAINST = new Set([4, 5, 6, 7]);
type Words = readonly (readonly [RegExp, Kind])[];
/** The first word that fits wins, so the clear ones stand before the vague ones. */
const BLOWS: Words = [
  [/lôi|sấm|sét|điện/, "thunder"],
  [/phụng|phượng/, "phoenix"],
  [/hỏa|viêm|lửa|dung nham|diệm|liệt nhật/, "fire"],
  [/băng|hàn|tuyết|sương/, "ice"],
  [/độc|dịch|ôn dịch|mãng xà|trúng độc/, "poison"],
  [/chùy|búa/, "hammer"],
  [/tử thần|tử vong|tử linh|tử khí|thần chết|chết|quỷ|vong linh|diệt vong|hồn/, "skull"],
  [/thụ|mộc|đằng|rừng|lâm|trúc/, "nature"],
  [/lạc thạch|vẫn thạch|kích thạch|hắc thạch|thạch hóa/, "stone"],
  [/thủy(?! tinh)|hải|nước|sóng|lãng/, "water"],
  [/thạch|địa|sơn/, "earth"],
  [/kiếm|đao|nhẫn|trảm|lưỡi/, "sword"],
  [/phong|quyển|lốc/, "wind"],
  [/trảo|nha|răng|giảo|móng|nanh|càng cua/, "claw"],
  [/điệp vũ/, "butterfly"],
  [/hoa|phấn|diệp/, "petals"],
  [/pháo|đạn|bộc phá|bộc tạc|bạo phá|oanh tạc|nổ|tự bộc/, "bomb"],
  [/âm|khúc|điệp|khiếu|hống|gầm|gào|vịnh|ca/, "music"],
  [/tinh tú|lưu tinh|vẫn tinh|tinh hà|tinh huy|tinh vũ|tinh nguyệt|sao|nguyệt|nhật/, "star"],
  [/quang|thánh|thần|thiên phạt|sáng/, "light"],
  [/ám|hắc|ma|tà|tử|diệt|huyết/, "dark"],
  [/cầu/, "ball"],
];
/** Asked only when neither a word nor the element says more. */
const RUSHES = /xung kích|xung phong|trùng kích|đột kích|đột tiến|tập kích|chàng kích|bôn tập|trọng kích|mãnh kích/;
/** States for one's own side. */
const HELP: Words = [
  [/khiên|thuẫn|giáp|hộ|phòng ngự|bích|bảo hộ|vệ|kháng|miễn|kết giới|phản xạ|bất động/, "shield"],
  [/tịnh|thanh tẩy|thanh trừ/, "cleanse"],
  [/nộ|cuồng|chiến|công|bạo|sát|kích|dũng|cường hóa|báo thù|phục thù|sức mạnh/, "rage"],
];
/** States for the other side. */
const HARM: Words = [
  [/miên|thôi miên|ngủ|thụy/, "sleep"],
  [/thạch hóa|thạc hóa|medusa/, "stone"],
  [/phong ấn|phong cấm|cấm cố|khóa|khoá|trói|trấn|phược|khống|triền nhiễu/, "seal"],
  [/độc|dịch|xà|nọc|sốt xuất huyết|virus/, "poison"],
  [/mê|hoặc|loạn|choáng|ảo|mị|hoang tưởng/, "daze"],
  [/hỏa|viêm|dung nham/, "fire"],
  [/băng|linh độ|linh điểm|âm độ/, "ice"],
];
const RISING = /phục sinh|hồi sinh|trùng sinh|tái sinh|phục hoạt|hoàn hồn/;
/** Corrections, by the name without ornaments and in small letters. They win over every rule. */
export const BY_NAME: Readonly<Record<string, Kind>> = {
  "phụng hoàng niết bàn": "phoenix",
  "khổng tước linh": "phoenix",
  "nụ hôn thần chết": "skull",
  "ảnh hưởng tầm nhìn": "daze",
  "bóng tối bao vây": "dark",
  "trùng sinh môn": "revive",
  /** The skills of the six classes, checked against their descriptions on 25 Dec 2026. */
  "phấn lực đầu cầu": "ball",
  "hộ vệ": "shield",
  "tấn tiệp thủ hộ": "bless",
  "kích tâm thuật": "revive",
  "cường hóa bạo nộ": "rage",
  "ý chí tà ma": "rage",
  "táng thần": "impact",
  "ngưng khí quyết": "impact",
  "phá toái": "impact",
  "thuẫn kích": "impact",
  "hậu phát chế nhân": "impact",
  "họa địa vi lao": "seal",
  "ôm bom cùng chết": "bomb",
  "phi vũ": "wind",
  "nguyên tố xung kích": "water",
  "linh năng minh mẫn": "bless",
  "trọng kim chi hồn": "music",
  "thích đạp chi âm": "music",
  "tiếng ca mỹ nhân ngư": "music",
  "hỗn ma âm": "daze",
  "lạc kích": "music",
  "khiêu khích": "rage",
  "ngọc thạch thiêu": "rage",
  "ma tính": "rage",
  "xích thú": "seal",
  /** The birth skills of the divine pets have pictures of their own. */
  "huyết cuồng loạn": "naga",
  "khoá linh hồn": "soulLock",
  "khóa linh hồn": "soulLock",
  "nhịp đập trái tim": "heartbeat",
  "hào quang may mắn": "clover",
  "duy trì tín ngưỡng": "faith",
  "năng lượng oanh tạc": "crows",
};
const ELEMENTS: Readonly<Record<number, Kind>> = { 1: "light", 2: "wind", 3: "wind", 4: "earth", 5: "ice", 6: "fire" };
/** Whole words only, so that "ma" is not found in "mang". */
const holds = (words: string, part: RegExp): boolean => new RegExp(`(?<!\\p{L})(?:${part.source})(?!\\p{L})`, "u").test(words);

/** Names come with ornaments around them, such as ∮ and ★, or with the gem that gives them ("Bảo Thạch*"), and are the same skill. */
export const plainName = (name: string): string => name.normalize("NFC").replace(/^.*\*/u, "").replace(/^[^\p{L}]+|[^\p{L}\p{N}]+$/gu, "").replace(/^ㄨ|ㄨ$/gu, "").toLowerCase();

export function kindOf({ name, type, element, target }: SkillTraits): Kind {
  const words = plainName(name);
  const chosen = BY_NAME[words];
  if (chosen) return chosen;
  const among = (list: Words): Kind | undefined => list.find(([part]) => holds(words, part))?.[1];
  if (type === Type.heal || type === Type.restore) return holds(words, RISING) ? "revive" : "heal";
  if (type === Type.stateAdd || type === Type.stateDel) {
    if (AGAINST.has(target)) return among(HARM) ?? "curse";
    return type === Type.stateDel ? "cleanse" : among(HELP) ?? "bless";
  }
  const named = among(BLOWS);
  if (named) return named;
  if (type === Type.wound) return "curse";
  return ELEMENTS[element] ?? (holds(words, RUSHES) ? "impact" : type === Type.close || type === Type.remote ? "slash" : "burst");
}
/** Medicine and other things used in a fight come without a name: what they do decides. */
export function medicineEffect(news: Readonly<Record<string, unknown>>): Effect | undefined {
  if (news.rHp || news.rMp || news.rSp) return EFFECTS.heal;
  if (news.buffColDel) return EFFECTS.cleanse;
  return news.buffAdd ? EFFECTS.bless : undefined;
}
export type SkillKinds = Readonly<Record<string, Kind>>;
export const effectOf = (kinds: SkillKinds, name: string): Effect | undefined => { const kind = kinds[plainName(name)]; return kind && EFFECTS[kind]; };
