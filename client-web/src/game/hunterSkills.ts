/** The Hunter: claws, leaves, balls and poison, and the spirits of the forest in the awakened skills. See drawnSkill.ts for the numbers. */
import type { Effect } from "./effects.ts";
import { drawnSkills } from "./drawnSkill.ts";

const skill = drawnSkills("940");
export const HUNTER: Readonly<Record<string, Effect>> = {
  "phấn lực đầu cầu": skill(100, "3458"),
  "thối độc chi đinh": skill(120, "3458"),
  "khẩn cấp bao trát": skill(140, "245"),
  "phá giáp kích": skill(160, "45", { heavy: true }),
  "kích tâm thuật": skill(180, "245"),
  "tấn tiệp thủ hộ": skill(200, "245"),
  "áo nghĩa - tấn tiệp thủ hộ": skill(200, "245"),
  "sinh tử đồng lộ": skill(220, "23459"),
  "thẩm phán chư thần": skill(230, "245", { heavy: true }),
  "xích thú": skill(240, "245"),
  "phục thù đẫm máu": skill(250, "245"),
  "nhất kích phản chiến": skill(260, "245"),
};
export const HUNTER_AWAKENED: Readonly<Record<string, Effect>> = {
  "phấn lực đầu cầu": skill(110, "34578"),
  "thối độc chi đinh": skill(130, "3458"),
  "khẩn cấp bao trát": skill(150, "245"),
  "phá giáp kích": skill(170, "0145", { heavy: true }),
  "kích tâm thuật": skill(190, "245"),
  "tấn tiệp thủ hộ": skill(210, "2345"),
};
