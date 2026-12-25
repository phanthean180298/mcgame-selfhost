/** The main bar of the original, bottom right: same order, same functions. */
import "./bars.css";
import { make } from "./dom.ts";
import { sign, type IconName } from "./frame.ts";

const MAIN: readonly (readonly [icon: IconName, name: string])[] = [
  ["daily", "Hằng ngày"], ["achievement", "Thành tựu"], ["duel", "PK"], ["person", "N.vật"], ["bag", "Túi"], ["pet", "Pet"],
  ["team", "Nhóm"], ["skill", "Chiêu"], ["friends", "Giao lưu"], ["quest", "N.vụ"], ["guild", "Bang"],
];
export type Presses = Partial<Readonly<Record<IconName, () => void>>>;

export function showBars(ui: HTMLElement, presses: Presses, tell: (words: string) => void): void {
  const buttons = MAIN.map(([icon, name]) => sign(icon, name, presses[icon] ?? (() => tell(`${name} chưa có trong bản mới.`))));
  const bar = make("nav", "main-bar", ...buttons);
  bar.ariaLabel = "Thanh chính";
  ui.append(bar);
}
