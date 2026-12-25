/** The twelve stars of a pet, the won ones lit, with the two pictures of the original. */
import { make } from "./dom.ts";
import dark from "./original/stardark.webp";
import light from "./original/star.webp";

const MOST = 12;
export const petStars = (won: number): HTMLElement => {
  const row = make("div", "pet-stars", ...Array.from({ length: MOST }, (_, index) => Object.assign(make("img"), { src: index < won ? light : dark, alt: "" })));
  row.title = `Cấp độ cường hóa: ${won}`;
  return row;
};
