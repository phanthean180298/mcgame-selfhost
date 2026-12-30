/**
 * The pictures of the skills of the Marksman, put together by Phan and us on 29 Dec 2026. The data of the original does not say which
 * skill shows which. Watched on the reference game: Phi Vũ of Water is the green burst, Băng Trùy an ice bolt and falling ice,
 * Viêm Bạo a fire bolt and falling fire, Vẫn Thạch and Đại Địa Chi Nộ a glowing stone first, Hải Vương Hống blue bolts and then a small
 * wave on each target, not one wide wave. Vân Phong Biến Chuyển is a pink burst there, file 432, which
 * our set of pictures does not have, so ours stays. The others follow the colour of the element and were chosen from a video.
 */
import type { Effect } from "./effects.ts";

/*
 * The Knight: the set of the third video of 29 Dec 2026. Phan gave Bài Sơn Đảo Hải, Ngưng Khí Quyết, Thiên Ma Giải Thể and Ám Hồn their pictures
 * and named no fault in the others. Liệt Diệm, Ma Tính, Nộ Lôi Chiến and Hồng Liên Xung Trảm were shown there as guesses.
 */
const file = (number: string): string => `2080130000${number}`;
const shows = (look: string, more: { readonly wide?: string; readonly bullet?: string; readonly own?: string; readonly around?: boolean; readonly also?: boolean } = {}): Effect =>
  ({ look: file(look), ...(more.own ? { own: file(more.own) } : {}), ...(more.around ? { around: true } : {}), ...(more.also ? { also: true } : {}), ...(more.wide ? { wide: file(more.wide) } : {}), ...(more.bullet ? { bullet: file(more.bullet) } : {}) });
/** 1 Quang, 2 Ám, 3 Phong, 4 Địa, 5 Thủy, 6 Hỏa. */
type ByElement = Readonly<Record<number, Effect>>;
const SKILLS: Readonly<Record<string, ByElement>> = {
  "phi vũ": { 1: shows("422"), 2: shows("419"), 3: shows("423"), 4: shows("421"), 5: shows("418"), 6: shows("420") },
  "nguyên tố xung kích": { 1: shows("422"), 2: shows("419"), 3: shows("418", { bullet: "448" }), 4: shows("421", { bullet: "449" }), 5: shows("423", { bullet: "437" }), 6: shows("420", { bullet: "436" }) },
  "băng trùy": { 5: shows("427", { bullet: "435" }) },
  "viêm bạo": { 6: shows("414", { bullet: "436" }) },
  "vẫn thạch": { 4: shows("431", { bullet: "434" }) },
  "cuồng phong đạn": { 3: shows("408") },
  "đại địa chi nộ": { 4: shows("425", { bullet: "434" }) },
  "hải vương hống": { 5: shows("430", { bullet: "437" }) },
  "nộ hỏa xung thiên": { 6: shows("414", { wide: "416" }) },
  "vân phong biến chuyển": { 3: shows("408", { wide: "413" }) },
  "tinh hà chấn động": { 1: shows("454", { wide: "403" }), 2: shows("453", { wide: "403" }) },
};
const KNIGHT: Readonly<Record<string, Effect>> = {
  "bài sơn đảo hải": shows("442", { own: "439" }),
  "hoành tảo thiên quân": shows("440", { around: true }),
  "huyết mê cuồng sát": shows("441"),
  "ngưng khí quyết": shows("447"),
  "ma tính": shows("311"),
  "thiên ma giải thể": shows("443"),
  "ám hồn": shows("446"),
  "táng thần": shows("445"),
  "nộ lôi chiến": shows("309"),
  "liệt diệm": shows("414"),
  "hồng liên xung trảm": shows("444"),
};
/**
 * Warrior and Healer, 30 Dec 2026. Phan knew 319 (a crystal that breaks) as Phá Toái and 325 as Thần Chi Mệnh, and that the numbers of one class lie together.
 * 321 to 324, 326, 327 and 330 are missing in our files. The rest of the Warrior, the Healer and the Musician are a trial Phan asked for: they follow the table of
 * another rebuild (github.com/saianhhg93/BB-MCG, Apache 2.0), which chose by what a skill does and how a picture looks. It is no data of the original.
 * Not taken from there, because Phan said ours is right: Phá Toái, Xung Kích, Họa Địa Vi Lao and Thần Chi Mệnh.
 * Phan also knew that the V, 320, is Hậu Phát Chế Nhân. Khai Sơn Chi Lực has no picture that is known: it says its name and strikes like a plain blow.
 */
const code = (number: string): string => `2080130${number}`;
const SHIELD_FIELD: Effect = { look: file("032"), wide: file("433"), also: true };
const DARK_FIELD: Effect = { look: code("010016"), wide: file("433"), also: true };
const NOTES_FALL = shows("333");
const STAVE: Effect = { look: code("001320") };
const WARRIOR: Readonly<Record<string, Effect>> = {
  "khai sơn chi lực": { look: code("010008") },
  "phá toái": shows("319"),
  "hậu phát chế nhân": shows("320"),
  "thuẫn kích": { look: code("010002") },
  "kinh nhận bích lũy": SHIELD_FIELD,
  "áo nghĩa - kinh nhận bích lũy": SHIELD_FIELD,
  "phục hồi cuồng nộ": { look: code("010014") },
  "khiêu khích": shows("420"),
  "ôm bom cùng chết": { look: code("010012") },
};
const MUSICIAN: Readonly<Record<string, Effect>> = {
  "lạc kích": STAVE,
  "khinh nhu chi âm": shows("312"),
  "tứ diện sở ca": shows("459"),
  "thôi miên khúc": NOTES_FALL,
  "điệp khúc miên hoa": NOTES_FALL,
  "tiết tấu chưởng khống": shows("452"),
  "mê mị chi âm": shows("311"),
  "thích đạp chi âm": STAVE,
  "âm hưởng cuồng triều": shows("312", { wide: "405", also: true }),
  "trọng kim chi hồn": shows("443"),
  "tà năng kết giới": DARK_FIELD,
  "áo nghĩa - tà năng kết giới": DARK_FIELD,
  "hỗn ma âm": NOTES_FALL,
  "nguyên tố chú": shows("313"),
  "hư nhược chú": shows("432"),
  "tiếng ca mỹ nhân ngư": shows("430"),
  "lạc phù kết giới": { look: code("010016") },
  "tê phong liệt": shows("418"),
  "hồng liên chi viêm": shows("420"),
  "chất nham kết giới": { look: code("010003") },
  "yến hội chúng thần": shows("452"),
  "cuồng hoan pandora": NOTES_FALL,
};
const BLUE_LIGHT: Effect = { look: code("010014") };
const HOLY_FIELD: Effect = { look: code("010015"), wide: file("433"), also: true };
const HEALER: Readonly<Record<string, Effect>> = {
  "quang trừng giới": shows("422"),
  "thần chi mệnh": shows("325"),
  "thần thánh phẫn nộ": shows("445"),
  "quang minh hộ thân": BLUE_LIGHT,
  "thần thánh tịnh hóa": shows("010"),
  "phục sinh thuật": shows("318"),
  "cuồng bạo chi hồn": shows("450"),
  "thần ân khôi phục": BLUE_LIGHT,
  "thiên bích chúc phúc": HOLY_FIELD,
  "áo nghĩa - thiên bích chúc phúc": HOLY_FIELD,
  "thiên hựu quang": { look: code("010016") },
  "sinh mệnh chúc phúc": { look: code("010013") },
  "bất khiết tịnh hóa": BLUE_LIGHT,
  "phục tô chi phong": BLUE_LIGHT,
  "phục hoạt chi phong": shows("318"),
  "phục tô lộ": BLUE_LIGHT,
};
/** The two skills of the rabbit throw an electric bolt at everyone they reach. No table of the original names their picture, so the bolt and its strike are drawn anew for the owner (30 Dec 2026). */
const RABBIT_BOLT: Effect = { look: "2080130900009", bullet: "2080130900008", aimed: true, beat: 0 };
const RABBIT: Readonly<Record<string, Effect>> = { "nhịp đập trái tim": RABBIT_BOLT, "quyến luyến không rời": RABBIT_BOLT };
/** The server tells the element of a Marksman skill beside the name. Without it nothing is known here. Skills of the Knight have none. */
export const classSkillEffect = (name: string, element: number): Effect | undefined => SKILLS[name]?.[element] ?? KNIGHT[name] ?? WARRIOR[name] ?? MUSICIAN[name] ?? HEALER[name] ?? RABBIT[name];
export const CLASS_SKILL_LOOKS: readonly string[] = [...Object.values(SKILLS).flatMap((all) => Object.values(all)), ...[KNIGHT, WARRIOR, MUSICIAN, HEALER].flatMap((all) => Object.values(all))].flatMap(({ look, wide, bullet, own }) => [look, wide, bullet, own].filter((one) => one !== undefined));
