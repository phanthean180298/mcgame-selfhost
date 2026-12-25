/** Soul gems as they lie in any window: the short film of the gem, its name and its level. */
import "./gemView.css";
import { LAST_LEVEL, type Gem, type SoulData, type SoulRow } from "../game/petSoul.ts";
import { number, soulFilms } from "./data.ts";
import { make } from "./dom.ts";
import { fill } from "./exact.ts";

/** Of the original, by the quality of a gem. */
export const COLOURS = ["#ffffff", "#00cd00", "#4876ff", "#9a32cd", "#fa5b05", "#ff0000"] as const;
const [WIDE, NAME_SIZE, PICTURES_A_SECOND] = [70, 11, 12];

export function film(row: SoulRow): HTMLElement {
  const view = make("i", "gem-film");
  const name = /(\d+)\.swf$/.exec(row.icon)?.[1] ?? "";
  void soulFilms().then((films) => {
    const count = films[name] ?? 1;
    view.style.backgroundImage = `url("/art/souls/${name}.webp")`;
    view.style.setProperty("--steps", String(count));
    view.style.animationDuration = `${count / PICTURES_A_SECOND}s`;
  }).catch((error: unknown) => console.warn(String(error)));
  return view;
}
export const colourOf = (row: SoulRow): string => COLOURS[row.colour] ?? COLOURS[0];
export function namesOf(row: SoulRow, wide = WIDE): readonly HTMLElement[] {
  return [row.name, `Lv.${row.level}`].map((words) => { const one = make("span", "gem-words"); one.style.color = colourOf(row); fill(one, words, wide, NAME_SIZE); return one; });
}
/** What a gem does now and one level later. */
export function gemTip(row: SoulRow, id: number, data: SoulData, gem?: Gem): HTMLElement {
  const name = make("b", "", `${row.name}  Lv${row.level}`);
  name.style.color = colourOf(row);
  const next = row.level < LAST_LEVEL ? data.rows[id + 1] : undefined;
  return make("div", "gem-tip", name, make("span", "", `Kinh nghiệm: ${number.format((gem?.exp ?? 0) + row.exp)}/${number.format(row.need + row.exp)}`),
    make("span", "", "Hiệu quả hiện tại:"), make("em", "", row.about), ...(next ? [make("span", "", "Hiệu quả sau:"), make("em", "", next.about)] : []),
    ...(gem?.isLocked ? [make("span", "", "Mệnh Hồn đã khóa thì sẽ không bị phân giải")] : []));
}
