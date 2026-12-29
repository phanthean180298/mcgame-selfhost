/** The small signs of a pet and what the original tells about them: its kind with its rank, and its element. */
import { make } from "./dom.ts";

const MARKS = import.meta.glob<string>(["./original/petclass*.webp", "./original/element*.webp"], { eager: true, import: "default", query: "?url" });
/** A place without a picture where there is none for the number. */
export function markOf(kind: "petclass" | "element", number: number, told: string): HTMLElement {
  const src = MARKS[`./original/${kind}${number}.webp`];
  return src ? Object.assign(make("img", "mark"), { src, alt: told, title: told }) : make("i");
}
const RANKS = ["", "Sơ cấp ", "Trung cấp ", "Cao cấp "] as const;
const KINDS = [
  "", "Hệ người\nHệ người có ưu thế lớn so với hệ máy, có ưu thế nhỏ so với hệ ác ma", "Hệ dã thú\nHệ dã thú có ưu thế lớn với hệ người, ưu thế vừa với hệ máy", "Hệ thực vật\nHệ thực vật có ưu thế lớn với hệ rồng, ưu thế vừa với hệ dã thú",
  "Hệ máy\nHệ máy có ưu thế lớn so với hệ ác ma, có ưu thế nhỏ so với hệ thực vật", "Hệ ác ma\nHệ ác ma có ưu thế lớn so với hệ thực vật, có ưu thế nhỏ so với hệ rồng", "Hệ rồng\nHệ rồng có ưu thế lớn so với hệ dã thú, có ưu thế nhỏ so với hệ người",
] as const;
const ELEMENTS = [
  "Vô\nKhông có thuộc tính sẽ thất thế so với các thuộc tính khác", "Quang\nThuộc tính quang có ưu thế cực lớn đối với thuộc tính ám, tuy nhiên lại tương đối thất thế trước các thuộc tính thủy, hỏa, địa và phong",
  "Ám\nThuộc tính Ám có ưu thế nhỏ so với các thuộc tính Thủy, Hỏa, Địa và Phong nhưng tương đối thất thế so với thuộc tính Quang", "Phong\nThuộc tính Phong có ưu thế so với thuộc tính Địa, nhưng thất thế so với thuộc tính Hỏa",
  "Địa\nThuộc tính Địa có ưu thế so với thuộc tính Thủy, nhưng thất thế so với thuộc tính Phong", "Thủy\nThuộc tính Thủy có ưu thế so với thuộc tính Hỏa, nhưng thất thế so với thuộc tính Địa", "Hỏa\nThuộc tính Hỏa có ưu thế so với thuộc tính Phong, nhưng thất thế so với thuộc tính Thủy",
] as const;
export const kindWords = (rank: number, kind: number): string => `${RANKS[rank] ?? ""}${KINDS[kind] ?? ""}`;
export const elementWords = (element: number): string => ELEMENTS[element] ?? "";
