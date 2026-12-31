/**
 * The pictures of the skills of each class, put together by Phan and us on 29 Dec 2026. The data of the original does not say which
 * skill shows which. The five classes have pictures drawn anew on 31 Dec 2026: see archerSkills.ts, knightSkills.ts and the files of the others.
 */
import { archerEffect } from "./archerSkills.ts";
import type { Effect } from "./effects.ts";
import { HEALER, HEALER_AWAKENED } from "./healerSkills.ts";
import { HUNTER, HUNTER_AWAKENED } from "./hunterSkills.ts";
import { KNIGHT, KNIGHT_AWAKENED } from "./knightSkills.ts";
import { MUSICIAN, MUSICIAN_AWAKENED } from "./musicianSkills.ts";
import { WARRIOR, WARRIOR_AWAKENED } from "./warriorSkills.ts";

const file = (number: string): string => `2080130000${number}`;
const shows = (look: string, more: { readonly wide?: string; readonly bullet?: string; readonly own?: string; readonly around?: boolean; readonly also?: boolean } = {}): Effect =>
  ({ look: file(look), ...(more.own ? { own: file(more.own) } : {}), ...(more.around ? { around: true } : {}), ...(more.also ? { also: true } : {}), ...(more.wide ? { wide: file(more.wide) } : {}), ...(more.bullet ? { bullet: file(more.bullet) } : {}) });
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
export const classSkillEffect = (name: string, element: number, awakened = false): Effect | undefined => archerEffect(name, element, awakened) ?? drawnFor(name, awakened) ?? OTHERS[name] ?? RABBIT[name];
export const CLASS_SKILL_LOOKS: readonly string[] = Object.values(OTHERS).flatMap(({ look, wide, bullet, own }) => [look, wide, bullet, own].filter((one) => one !== undefined));
