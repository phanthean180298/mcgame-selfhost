/** The Warrior: basalt with molten cracks, a tortoise shield, and a smith of stone in the awakened skills. See drawnSkill.ts for the numbers. */
import type { Effect } from "./effects.ts";
import { drawnSkills } from "./drawnSkill.ts";

const skill = drawnSkills("930");
export const WARRIOR: Readonly<Record<string, Effect>> = {
  "khai sơn chi lực": skill(100, "045", { heavy: true }),
  "phá toái": skill(120, "45"),
  "xung kích": skill(140, "1457"),
  "hậu phát chế nhân": skill(160, "0145", { heavy: true }),
  "thuẫn kích": skill(170, "45", { heavy: true }),
  "hộ vệ": skill(190, "2345"),
  "phòng ngự": skill(210, "45"),
  "kinh nhận bích lũy": skill(230, "2345"),
  "áo nghĩa - kinh nhận bích lũy": skill(230, "2345"),
  "họa địa vi lao": skill(240, "45"),
  "khiêu khích": skill(250, "25"),
  "phục hồi cuồng nộ": skill(260, "45"),
  "ôm bom cùng chết": skill(270, "5"),
};
export const WARRIOR_AWAKENED: Readonly<Record<string, Effect>> = {
  "khai sơn chi lực": skill(110, "012345", { heavy: true }),
  "phá toái": skill(130, "45"),
  "xung kích": skill(150, "1457"),
  "thuẫn kích": skill(180, "45", { heavy: true }),
  "hộ vệ": skill(200, "2345"),
  "phòng ngự": skill(220, "45"),
};
