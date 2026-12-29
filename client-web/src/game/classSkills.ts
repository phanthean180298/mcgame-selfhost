/**
 * The pictures of the skills of the Marksman, put together by Phan and us on 29 Dec 2026. The data of the original does not say which
 * skill shows which. Watched on the reference game: Phi Vũ of Water is the green burst, Băng Trùy an ice bolt and falling ice,
 * Viêm Bạo a fire bolt and falling fire, Vẫn Thạch and Đại Địa Chi Nộ a glowing stone first, Hải Vương Hống blue bolts and then a small
 * wave on each target, not one wide wave. Vân Phong Biến Chuyển is a pink burst there, file 432, which
 * our set of pictures does not have, so ours stays. The others follow the colour of the element and were chosen from a video.
 */
import type { Effect } from "./effects.ts";
const file = (number: string): string => `2080130000${number}`;
const shows = (look: string, more: { readonly wide?: string; readonly bullet?: string } = {}): Effect =>
  ({ look: file(look), ...(more.wide ? { wide: file(more.wide) } : {}), ...(more.bullet ? { bullet: file(more.bullet) } : {}) });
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
/** The server tells the element beside the name. Without it nothing is known here. */
export const classSkillEffect = (name: string, element: number): Effect | undefined => SKILLS[name]?.[element];
export const CLASS_SKILL_LOOKS: readonly string[] = Object.values(SKILLS).flatMap((all) => Object.values(all)).flatMap(({ look, wide, bullet }) => [look, wide, bullet].filter((one) => one !== undefined));
