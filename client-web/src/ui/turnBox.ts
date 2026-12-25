/** Where the monsters of "Tiêu trừ khoái lạc" go next and the orders to change it, in the places of the original (TripleTownTurnPanel). */
import "./turnBox.css";
import { aimOf, turnName, TURNS, type Turn } from "../game/triple.ts";
import { make } from "./dom.ts";
import { line, lines, press } from "./exact.ts";
import { at } from "./original.ts";

const YELLOW = "#ffe600";
const LEFTS = [22, 57, 92, 127];
/** The buttons of the original are small pictures; ours carry their signs, the name shows under the mouse. */
const SIGNS: Readonly<Record<number, string>> = { 1: "↻", 2: "⇅", 3: "↺", 4: "−1" };

export class TurnBox {
  private readonly facts = make("div");
  private readonly box: HTMLElement;

  constructor(private readonly ui: HTMLElement, order: (kind: number) => void, renew: () => void) {
    const fold = make("button", "turn-fold", "»");
    fold.type = "button";
    fold.ariaLabel = "Ẩn hoặc hiện";
    const orders = TURNS.map(([kind, name], index) => {
      const button = press(SIGNS[kind]!, [LEFTS[index]!, 172, 32, 25], "plain", () => order(kind), 14);
      button.title = button.ariaLabel = name;
      return button;
    });
    this.box = make("aside", "original turn-box", at(fold, 0, 79), make("div", "turn-body",
      line("Thông tin", [12, 8, 205, 16], { align: "center", color: YELLOW, size: 13 }), this.facts, press("Làm mới", [82, 95, 66, 22], "plain", renew),
      line("Điều khiển", [12, 120, 205, 16], { align: "center", color: YELLOW, size: 13 }), ...orders));
    fold.addEventListener("click", () => { fold.textContent = this.box.classList.toggle("folded") ? "«" : "»"; });
  }
  show(turn: Turn): void {
    this.facts.replaceChildren(lines(`Sau ${turn.after} lần tiêu trừ quái sẽ chuyển hướng đến ${turnName(turn.kind)}`, [26, 28, 178, 32]), lines(`Sau chuyển hướng quái sẽ di chuyển đến ${aimOf(turn)}`, [26, 60, 178, 32]),
      line(`Số lần còn lại  ${turn.left}`, [12, 146, 205, 18], { align: "center" }));
    if (!this.box.isConnected) this.ui.append(this.box);
  }
  close(): void { this.box.remove(); }
}
