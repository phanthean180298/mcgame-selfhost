/** The ring of buttons round another player who was pressed (TargetCanvas). Any other press puts it away. */
import "./personMenu.css";
import { make } from "./dom.ts";
import { hint } from "./hover.ts";

const [WIDTH, HEIGHT, SIDE] = [89, 83, 21];
/** The picture is a finger wide, larger than in the original. */
const ZOOM = 1.5;
export interface PersonChoices { readonly info: () => void; readonly group: () => void; readonly watch: () => void; readonly befriend: () => void; readonly whisper: () => void; readonly chat: () => void; readonly trade: () => void; readonly join?: () => void }
const PLACES: readonly (readonly [keyof PersonChoices, string, number, number, number])[] = [
  ["info", "Thông tin", 1, 19, 57], ["group", "Mời lập nhóm", 2, 2.9, 35], ["watch", "Xem chiến đấu", 7, 8.85, 10], ["befriend", "Kết bạn", 5, 33.05, 2],
  ["whisper", "Chat mật", 3, 57.05, 10], ["chat", "Chat riêng", 4, 64.1, 35], ["trade", "Giao dịch", 6, 45.9, 57],
];
let shown: HTMLElement | undefined;
export function dropPersonMenu(): void { shown?.remove(); shown = undefined; }

export function showPersonMenu(ui: HTMLElement, x: number, y: number, name: string, choices: PersonChoices): void {
  dropPersonMenu();
  const one = (words: string, act: () => void, look: string, left: number, top: number): HTMLElement => {
    const element = hint(Object.assign(make("button", look), { type: "button", ariaLabel: words }), words);
    Object.assign(element.style, { left: `${left * ZOOM}px`, top: `${top * ZOOM}px` });
    element.addEventListener("click", () => { dropPersonMenu(); act(); });
    return element;
  };
  const ring = make("div", "person-ring", ...PLACES.map(([key, words, picture, left, top]) => one(words, choices[key]!, `target target${picture}`, left, top)));
  if (choices.join) { const join = one("Nhấn nút này để mời vào nhóm", choices.join, "btn main join", 0, -30); join.textContent = "Lập nhóm"; join.style.left = ""; ring.append(join); }
  Object.assign(ring, { role: "menu", ariaLabel: name });
  const [wide, high] = [WIDTH * ZOOM, HEIGHT * ZOOM];
  Object.assign(ring.style, { width: `${wide}px`, height: `${high}px`, left: `${Math.min(innerWidth - wide, Math.max(0, x - wide / 2))}px`, top: `${Math.min(innerHeight - high, Math.max(45, y - high / 2))}px` });
  ring.style.setProperty("--side", `${SIDE * ZOOM}px`);
  shown = ring;
  ui.append(ring);
}
addEventListener("pointerdown", ({ target }) => { if (shown && !(target instanceof Node && shown.contains(target))) dropPersonMenu(); }, true);
