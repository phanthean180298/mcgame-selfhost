/** One achievement as the original draws it (AchievementDetail, TipAchieve): a card that opens with a press, its bars, and what is told about its name in the chat. */
import "./deedCard.css";
import type { Achievement, Deeds } from "../game/achievements.ts";
import { make } from "./dom.ts";
import { line, lines, press, type Spot } from "./exact.ts";
import { QUALITIES } from "./itemView.ts";
import { namesInChat } from "./nameInChat.ts";
import { at } from "./original.ts";

const [YELLOW, GREY, GREEN] = ["#ffff00", "#c8c8c8", "#00ff00"];
const [LOW, DETAIL, NAMES_IN_ROW, NAME_HIGH, NAMES_EDGE, BAR_STEP] = [54, 30, 3, 22, 6, 15];
const [AS_NAMES, AS_BARS] = [1, 2];
const two = (value: number): string => String(value).padStart(2, "0");
export function dayOf(time: number): string {
  if (!time) return "";
  const day = new Date(time);
  return `${day.getFullYear()}.${two(day.getMonth() + 1)}.${two(day.getDate())}`;
}
export function deedBar(value: number, most: number, [left, top, width, height]: Spot, words = `${value}/${most}`): HTMLElement {
  const fill = make("i");
  fill.style.width = `${most > 0 ? Math.min(100, (value / most) * 100) : 0}%`;
  const element = at(make("div", "deed-bar", fill, line(words, [0, 0, width, height - 2], { size: 9, color: "#000", align: "center" })), left, top, width, height);
  Object.assign(element, { role: "progressbar", ariaValueNow: String(value), ariaValueMax: String(most), ariaLabel: words });
  return element;
}
const flag = (points: number, left: number, top: number, isDone: boolean): readonly HTMLElement[] => [at(make("i", `deed-flag${isDone ? "" : " off"}`), left, top, 42, 42), line(String(points), [left + 11, top + 8, 20, 20], { color: isDone ? YELLOW : GREY, align: "center" })];

export interface OnCard { readonly choose: () => void; readonly take: (button: HTMLButtonElement) => void }
export function deedCard(deed: Achievement, deeds: Deeds, isOpen: boolean, { choose, take }: OnCard): HTMLElement {
  const isDone = deeds.isFinished(deed.id);
  const name = line(deed.name, [6, 3, 209, 20], { size: 14, ...(isDone ? {} : { color: GREY }) });
  if (isDone) name.dataset.quality = QUALITIES[deed.color] ?? "common";
  const card = make("div", `deed-card${isDone ? " done" : ""}${isOpen ? " open" : ""}`, name, lines(deed.info, [6, 23, 293, 26], isDone ? YELLOW : GREY), line(dayOf(deeds.when(deed.id)), [215, 4, 83, 20]), ...flag(deed.points, 296, 5, isDone));
  Object.assign(card, { role: "button", tabIndex: 0, ariaLabel: deed.name, ariaExpanded: String(isOpen) });
  namesInChat(card, { achievement: deed.id, name: deed.name });
  card.addEventListener("click", choose);
  card.addEventListener("keydown", (event) => { if (event.target === card && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); choose(); } });
  if (deeds.mayTake(deed)) {
    const button = press("Nhận", [220, 22, 60, 25], "plain", () => take(button));
    if (deed.prize) button.title = deed.prize;
    button.addEventListener("click", (event) => event.stopPropagation());
    card.append(button);
  }
  card.style.height = `${isOpen ? opened(card, deed, deeds) : LOW}px`;
  return card;
}
/** The words, names and bars below the head of the card. Answers how high the card is with them. */
function opened(card: HTMLElement, deed: Achievement, deeds: Deeds): number {
  const more = deed.detail ? DETAIL : 0;
  if (deed.detail) card.append(lines(deed.detail, [6, 52, 331, DETAIL], deeds.isFinished(deed.id) ? YELLOW : GREY));
  if (deed.show === AS_NAMES) {
    const wide = 332 / NAMES_IN_ROW;
    card.append(...deed.needs.map((need, index) => line(need[1], [5 + (index % NAMES_IN_ROW) * wide, LOW + more + Math.floor(index / NAMES_IN_ROW) * NAME_HIGH, wide, NAME_HIGH], { color: deeds.isMet(deed, need) ? GREEN : GREY })));
    return LOW + NAMES_EDGE + more + Math.ceil(deed.needs.length / NAMES_IN_ROW) * NAME_HIGH;
  }
  if (deed.show !== AS_BARS) return LOW + more;
  card.append(...deed.needs.map((need, index) => deedBar(deeds.reached(deed, need), need[2], [18, 50 + more + index * BAR_STEP, 250, 13], `${need[1]}:${deeds.reached(deed, need)}/${need[2]}`)));
  return LOW + more + deed.needs.length * BAR_STEP;
}
/** What is told about an achievement that somebody named in the chat. */
export function deedTip(deed: Achievement): HTMLElement {
  const name = line(deed.name, [0, 0, 160, 20], { size: 14 });
  name.dataset.quality = QUALITIES[deed.color] ?? "common";
  return make("div", "original deed-tip", name, lines(deed.info, [0, 24, 160, 38], "#fff0bb"), ...flag(deed.points, 160, 3, true));
}
