/** The Musician: staves, notes, moon and bells, and a conductor or a violinist in the awakened skills. See drawnSkill.ts for the numbers. */
import type { Effect } from "./effects.ts";
import { drawnSkills } from "./drawnSkill.ts";

const skill = drawnSkills("960");
export const MUSICIAN: Readonly<Record<string, Effect>> = {
  "lạc kích": skill(100, "23458"),
  "khinh nhu chi âm": skill(110, "2359"),
  "tứ diện sở ca": skill(120, "2345"),
  "thôi miên khúc": skill(140, "2345"),
  "hỗn ma âm": skill(160, "23458"),
  "điệp khúc miên hoa": skill(170, "2345"),
  "mê mị chi âm": skill(190, "2345"),
  "âm hưởng cuồng triều": skill(210, "23457"),
  "thích đạp chi âm": skill(220, "2345"),
  "tiết tấu chưởng khống": skill(240, "2345"),
  "trọng kim chi hồn": skill(250, "2345"),
  "tà năng kết giới": skill(270, "2345"),
  "áo nghĩa - tà năng kết giới": skill(270, "2345"),
  "tiếng ca mỹ nhân ngư": skill(280, "23458"),
  "lạc phù kết giới": skill(290, "23458"),
  "nguyên tố chú": skill(300, "2345", { heavy: true }),
  "hư nhược chú": skill(310, "2345"),
};
export const MUSICIAN_AWAKENED: Readonly<Record<string, Effect>> = {
  "tứ diện sở ca": skill(130, "2345"),
  "thôi miên khúc": skill(150, "2345"),
  "điệp khúc miên hoa": skill(180, "23457"),
  "mê mị chi âm": skill(200, "2345"),
  "thích đạp chi âm": skill(230, "2345"),
  "trọng kim chi hồn": skill(260, "2345"),
};
