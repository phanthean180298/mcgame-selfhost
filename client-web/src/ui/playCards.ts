/** The pages of "Cách chơi" with a card for everything to do: how hard it is and what one gets for it is told in stars (ActivityDetail). */
import type { Play } from "./data.ts";
import { make } from "./dom.ts";
import { line, type Spot } from "./exact.ts";
import { at } from "./original.ts";
import { wordsView, type Follow } from "./playWords.ts";
import star from "./original/gearstar.webp";

const [YELLOW, STAR, STEP] = ["#ffff00", 12, 13];
const ROWS = [18, 34, 52];
interface Places { readonly area: Spot; readonly card: readonly [width: number, height: number]; readonly pitch: number; readonly name: Spot; readonly time: Spot; readonly text: Spot; readonly stars: readonly [label: number, first: number, top: number] }
const WIDE: Places = { area: [20, 75, 614, 345], card: [600, 100], pitch: 106, name: [78, 3, 190, 20], time: [150, 3, 300, 20], text: [80, 26, 379, 64], stars: [467, 500, 0] };
/** An upright phone has the text below the picture and the stars. */
const UPRIGHT: Places = { area: [13, 97, 318, 488], card: [302, 172], pitch: 178, name: [10, 3, 150, 20], time: [150, 3, 146, 20], text: [8, 92, 286, 74], stars: [84, 130, 6] };
/** Without a line of its own for the experience, the next one moves up. */
const rowOf = (index: number): number => ROWS[index] ?? ROWS.at(-1)!;

function card(play: Play, index: number, { card: [width, height], pitch, name, time, text, stars: [label, first, top] }: Places, follow: Follow): HTMLElement {
  const stars = (play.stars ?? []).flatMap(([what, count], row) => [
    line(what, [label - 2, top + rowOf(row), first - label, 18]),
    ...Array.from({ length: count }, (_, spot) => at(Object.assign(make("img"), { src: star, alt: "" }), first + spot * STEP, top + rowOf(row) + 3, STAR, STAR)),
  ]);
  const picture = play.picture ? [at(Object.assign(make("img"), { src: `/art/guide/${play.picture}`, alt: "", loading: "lazy" } as const), 10, 26, 60, 60)] : [];
  return at(make("article", "well play-card", line(play.name, name, { size: 14, color: YELLOW, tag: "h3" }), line(play.time, time, { align: "center" }), ...picture,
    at(make("div", "area", make("p", "scroll play-words", ...wordsView(play.words, follow))), ...text), ...stars), 0, index * pitch, width, height);
}
export function playCards(plays: readonly Play[], isUpright: boolean, follow: Follow): readonly HTMLElement[] {
  const places = isUpright ? UPRIGHT : WIDE;
  return [at(make("div", "scroll play-cards", ...plays.map((play, index) => card(play, index, places, follow))), ...places.area)];
}
