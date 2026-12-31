/** The Healer: feathers, lotus, holy water and pearl light, and a goddess, a phoenix or the tree of life in the awakened skills. See drawnSkill.ts for the numbers. */
import type { Effect } from "./effects.ts";
import { drawnSkills } from "./drawnSkill.ts";

const skill = drawnSkills("950");
export const HEALER: Readonly<Record<string, Effect>> = {
  "quang trừng giới": skill(100, "2345", { heavy: true }),
  "thần chi mệnh": skill(120, "2345"),
  "hộ thân pháp": skill(140, "23458"),
  "phục sinh thuật": skill(150, "2345"),
  "quang minh hộ thân": skill(170, "2345"),
  "thần ân khôi phục": skill(190, "23458"),
  "thần thánh phẫn nộ": skill(210, "23457"),
  "thần thánh tịnh hóa": skill(230, "2345"),
  "cuồng bạo chi hồn": skill(240, "2345"),
  "thiên bích chúc phúc": skill(250, "2345"),
  "áo nghĩa - thiên bích chúc phúc": skill(250, "2345"),
  "nguyên quang dũng động": skill(260, "2345"),
  "sinh mệnh chúc phúc": skill(270, "2345"),
  "thiên hựu quang": skill(280, "2345"),
};
export const HEALER_AWAKENED: Readonly<Record<string, Effect>> = {
  "quang trừng giới": skill(110, "2345", { heavy: true }),
  "thần chi mệnh": skill(130, "2345"),
  "phục sinh thuật": skill(160, "2345"),
  "quang minh hộ thân": skill(180, "2345"),
  "thần ân khôi phục": skill(200, "23458"),
  "thần thánh phẫn nộ": skill(220, "23457"),
};
