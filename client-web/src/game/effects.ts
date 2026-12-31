/**
 * The pictures of skills in a fight. The data of the original has 330 effects but nothing that says which skill shows which
 * (all four effect columns of the skill table are 0), so this is our own choice, made from the name, the kind and the element.
 * To correct one skill, write its name with the right kind into BY_NAME, and run `pnpm pictures` for the table the game reads.
 */
import { classSkillEffect } from "./classSkills.ts";
import { MONSTER } from "./monsterSkills.ts";
export type Kind = "fire" | "nature" | "water" | "ice" | "thunder" | "earth" | "light" | "dark" | "wind" | "music" | "sword" | "ball" | "burst" | "slash" | "heal" | "bless" | "curse" | "sleep"
  | "poison" | "hammer" | "claw" | "petals" | "bomb" | "skull" | "star" | "impact" | "shield" | "rage" | "cleanse" | "revive" | "phoenix" | "stone" | "seal" | "daze" | "butterfly";
/**
 * Every picture is shown as large as it was drawn, with its own zero at the feet, as in the original.
 * `bullet` flies from the caster to the one it reaches, before the picture. `times` repeats short ones that go round. `wide` is the picture over the whole field when a skill strikes several.
 * `own` plays on the caster before the way to the other. `around` plays the picture once round the caster with the blow, and none on the struck.
 * `aimed` bolts are drawn to the right and turned to the one they fly to; those of the original keep their own slant.
 * `beat` is for skills that strike blow after blow: every blow after the first starts at this part of the picture (0 to 1) and plays fast. `from` is where a picture starts now.
 * Only files with numbers below 100000 and a few after them belong to fights: 102xxx are the crowns and lights that people wear, 103xxx to 106xxx belong to windows.
 */
/**
 * One more picture beside the main one: on each who is struck, on the caster with the arms or the blow, on the caster before the way to the other,
 * dropped behind the caster along the `way` there, flying from the struck `back` to the caster, or once in the `middle` of all who are struck, over everybody. `under` lies behind the figure. `final` shows only with the last of several blows.
 * `blows` are the pictures of the first, the second and so on, as in `Effect`. `any` takes one of them by chance, never the same twice in a row; the two do not go together.
 * `far` stands in for these pictures, in the same order, when the caster belongs to the other side: for figures that would turn their back.
 */
export interface Layer { readonly look: string; readonly on: "struck" | "caster" | "before" | "way" | "back" | "middle"; readonly under?: boolean; readonly final?: boolean; readonly blows?: readonly string[]; readonly any?: readonly string[]; readonly far?: readonly string[] }
/** One picture of a shot: on each who is struck, or on the `middle` of them all. `sky` keeps a middle low enough for what hangs above it. `under` lies on the ground, behind the figures. */
export interface Placed { readonly look: string; readonly middle?: boolean; readonly sky?: boolean; readonly under?: boolean }
/**
 * How a gun shoots its `bullet`: from the muzzle, turned to the `goal`. That is each of the struck, only the `main` one the skill is aimed at, `through` all of them
 * in one line, the `middle` of them, or the `sky`. While the arms go up, `line` is stretched from the muzzle to the goal (its sheet is 100 dots long) and `lock` lies on it.
 * `flash` bursts from the muzzle with the shot. `before` plays between the shot and the blow, `after` with the blow. `dark` dims the field meanwhile.
 */
export interface Shot { readonly goal: "each" | "main" | "through" | "middle" | "sky"; readonly flash: string; readonly line?: string; readonly lock?: string; readonly before?: readonly Placed[]; readonly after?: readonly Placed[]; readonly dark?: boolean }
/**
 * `blows` are the pictures of the first, the second and so on; the last of them belongs to the last blow of several.
 * `heavy` lets the field jump with the blow, as with a critical hit: with the last one of several.
 * `mirrored` and `under` are told by the fight for one showing.
 */
export interface Effect { readonly shot?: Shot; readonly heavy?: boolean; readonly blows?: readonly string[]; readonly layers?: readonly Layer[]; readonly ownUnder?: boolean; readonly ownFar?: string; readonly mirrored?: boolean; readonly under?: boolean; readonly look: string; readonly times?: number; readonly wide?: string; /** Everyone keeps their own picture under the wide one. */ readonly also?: boolean; readonly bullet?: string; readonly aimed?: boolean; readonly own?: string; readonly around?: boolean; readonly beat?: number; readonly from?: number }
const whole = (number: string): string => `2080130${number}`;
const eff = (number: string, more: Partial<Effect> = {}): Effect => ({ look: whole(number), ...more });
export const EFFECTS: Readonly<Record<Kind, Effect>> = {
  fire: eff("000414", { wide: whole("000463") }),
  nature: eff("000418", { wide: whole("000464") }),
  water: eff("000430", { wide: whole("000465") }),
  ice: eff("000457"),
  thunder: eff("100016", { wide: whole("000411") }),
  earth: eff("000455"),
  light: eff("000318"),
  dark: eff("000409", { wide: whole("000410") }),
  wind: eff("000408", { wide: whole("000413") }),
  music: eff("000331"),
  sword: eff("000446"),
  ball: eff("100002"),
  burst: eff("000422"),
  slash: eff("010008"),
  heal: eff("000022"),
  bless: eff("001010", { times: 2 }),
  curse: eff("010015"),
  sleep: eff("000016"),
  poison: eff("000406", { wide: whole("000412") }),
  hammer: eff("000424"),
  claw: eff("000328"),
  petals: eff("000009"),
  bomb: eff("000431"),
  skull: eff("000307", { times: 3 }),
  star: eff("000421", { wide: whole("000403") }),
  impact: eff("010005"),
  shield: eff("000032", { times: 2 }),
  rage: eff("000309"),
  cleanse: eff("000415"),
  revive: eff("010012"),
  phoenix: eff("000315"),
  stone: eff("000033"),
  seal: eff("000021", { times: 3 }),
  daze: eff("000335"),
  butterfly: eff("000419"),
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
/** The awakened skills end with "!". One of them is told by a blank before its name instead (60601 of the skill table). */
export const isAwakened = (name: string): boolean => /!\s*$/u.test(name) || name.normalize("NFC") === " Nộ Lôi Chiến";
/** All files of an effect, to have them ready. */
export const looksOf = ({ look, wide, bullet, own, ownFar, blows = [], layers = [], shot }: Effect): readonly string[] =>
  [...new Set([look, wide, bullet, own, ownFar, ...blows, ...layers.flatMap((one) => [one.look, ...(one.blows ?? []), ...(one.any ?? []), ...(one.far ?? [])]), shot?.flash, shot?.line, shot?.lock, ...(shot?.before ?? []).map((one) => one.look), ...(shot?.after ?? []).map((one) => one.look)].filter((one) => one !== undefined))];
export const effectOf = (kinds: SkillKinds, name: string, element = 0): Effect | undefined => { const plain = plainName(name); const kind = kinds[plain]; return classSkillEffect(plain, element, isAwakened(name)) ?? MONSTER[plain] ?? (kind && EFFECTS[kind]); };
