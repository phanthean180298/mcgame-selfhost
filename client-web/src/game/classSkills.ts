/**
 * The pictures of the skills of the Marksman, put together by Phan and us on 29 Dec 2026. The data of the original does not say which
 * skill shows which. Watched on the reference game: Phi Vũ of Water is the green burst, Băng Trùy an ice bolt and falling ice,
 * Viêm Bạo a fire bolt and falling fire, Vẫn Thạch and Đại Địa Chi Nộ a glowing stone first, Hải Vương Hống blue bolts and then a small
 * wave on each target, not one wide wave. Vân Phong Biến Chuyển is a pink burst there, file 432, which
 * our set of pictures does not have, so ours stays. The others follow the colour of the element and were chosen from a video.
 */
import type { Effect } from "./effects.ts";
import { HEALER, HEALER_AWAKENED } from "./healerSkills.ts";
import { HUNTER, HUNTER_AWAKENED } from "./hunterSkills.ts";
import { KNIGHT, KNIGHT_AWAKENED } from "./knightSkills.ts";
import { MUSICIAN, MUSICIAN_AWAKENED } from "./musicianSkills.ts";
import { WARRIOR, WARRIOR_AWAKENED } from "./warriorSkills.ts";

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
/**
 * The few skills of the Musician and the Healer that the drawn sets do not have. Chosen on 30 Dec 2026 for a trial Phan asked for, after the table of
 * another rebuild (github.com/saianhhg93/BB-MCG, Apache 2.0), which chose by what a skill does and how a picture looks. It is no data of the original.
 */
const code = (number: string): string => `2080130${number}`;
const NOTES_FALL = shows("333");
const BLUE_LIGHT: Effect = { look: code("010014") };
const OTHERS: Readonly<Record<string, Effect>> = {
  "tê phong liệt": shows("418"),
  "hồng liên chi viêm": shows("420"),
  "chất nham kết giới": { look: code("010003") },
  "yến hội chúng thần": shows("452"),
  "cuồng hoan pandora": NOTES_FALL,
  "bất khiết tịnh hóa": BLUE_LIGHT,
  "phục tô chi phong": BLUE_LIGHT,
  "phục hoạt chi phong": shows("318"),
  "phục tô lộ": BLUE_LIGHT,
};
/** The two skills of the rabbit throw an electric bolt at everyone they reach. No table of the original names their picture, so the bolt and its strike are drawn anew for the owner (30 Dec 2026). */
const RABBIT_BOLT: Effect = { look: "2080130900009", bullet: "2080130900008", aimed: true, beat: 0 };
const RABBIT: Readonly<Record<string, Effect>> = { "nhịp đập trái tim": RABBIT_BOLT, "quyến luyến không rời": RABBIT_BOLT };
/** The classes in the pictures drawn anew: the awakened form first, where it has its own. */
const DRAWN = [[KNIGHT, KNIGHT_AWAKENED], [WARRIOR, WARRIOR_AWAKENED], [HUNTER, HUNTER_AWAKENED], [HEALER, HEALER_AWAKENED], [MUSICIAN, MUSICIAN_AWAKENED]] as const;
const drawnFor = (name: string, awakened: boolean): Effect | undefined => {
  for (const [plain, awake] of DRAWN) { const found = (awakened ? awake[name] : undefined) ?? plain[name]; if (found) return found; }
  return undefined;
};
/** The server tells the element of a Marksman skill beside the name. Without it nothing is known here. The other classes have none. */
export const classSkillEffect = (name: string, element: number, awakened = false): Effect | undefined => SKILLS[name]?.[element] ?? drawnFor(name, awakened) ?? OTHERS[name] ?? RABBIT[name];
export const CLASS_SKILL_LOOKS: readonly string[] = [...Object.values(SKILLS).flatMap((all) => Object.values(all)), ...Object.values(OTHERS)].flatMap(({ look, wide, bullet, own }) => [look, wide, bullet, own].filter((one) => one !== undefined));
