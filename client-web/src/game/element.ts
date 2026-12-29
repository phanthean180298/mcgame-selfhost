/** The element of a character: the one most pieces of gear have (`ee`), how many have it (`en`, up to 12) and whether every soul is awake (`ef`). Words and limits of CharactorPanel. */
import type { Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";

const ABOUT = [
  "Vô\nKhông có thuộc tính sẽ thất thế so với các thuộc tính khác",
  "Quang\nThuộc tính quang có ưu thế cực lớn đối với thuộc tính ám, tuy nhiên lại tương đối thất thế trước các thuộc tính thủy, hỏa, địa và phong",
  "Ám\nThuộc tính Ám có ưu thế nhỏ so với các thuộc tính Thủy, Hỏa, Địa và Phong nhưng tương đối thất thế so với thuộc tính Quang",
  "Phong\nThuộc tính Phong có ưu thế so với thuộc tính Địa, nhưng thất thế so với thuộc tính Hỏa",
  "Địa\nThuộc tính Địa có ưu thế so với thuộc tính Thủy, nhưng thất thế so với thuộc tính Phong",
  "Thủy\nThuộc tính Thủy có ưu thế so với thuộc tính Hỏa, nhưng thất thế so với thuộc tính Địa",
  "Hỏa\nThuộc tính Hỏa có ưu thế so với thuộc tính Phong, nhưng thất thế so với thuộc tính Thủy",
] as const;
const [MIDDLE, STRONG, MOST] = [4, 9, 12];

export interface BodyElement { readonly element: number; readonly pieces: number; readonly full: boolean; readonly words: string }
export function bodyElement(self: Dict): BodyElement {
  const read = numberOf(self, "ee");
  const element = ABOUT[read] ? read : 0;
  const pieces = Math.min(MOST, Math.max(0, numberOf(self, "en")));
  const full = self.ef === true || Number(self.ef) > 0;
  const strength = full ? "MAX" : pieces >= STRONG ? "Mạnh" : pieces >= MIDDLE ? "Vừa" : "Yếu";
  return { element, pieces, full, words: `Thuộc tính: ${ABOUT[element]}\nĐộ mạnh: ${strength}` };
}
