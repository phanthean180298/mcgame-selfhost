/** The box beside the mouse over a pool, a herb, a material or a crop: what the server knows about it, after a moment, as TipNpc of the original. */
import { queryFor, spotWords } from "../game/gathering.ts";
import type { Session, Someone } from "../game/session.ts";
import { coloured } from "./colouredWords.ts";
import { gatherData } from "./data.ts";
import { make } from "./dom.ts";
import { spotFor } from "./hoverSpot.ts";

const DELAY = 200;
export class SpotTip {
  private readonly tip = make("div", "hover-tip");
  private over: string | undefined;
  private wait = 0;
  private at = { x: 0, y: 0 };
  constructor(private readonly session: Session) { this.tip.role = "tooltip"; }

  /** Whoever stands under the mouse now, or nobody. */
  readonly look = (one: Someone | undefined, x: number, y: number): void => {
    this.at = { x, y };
    if (one?.id === this.over) { if (this.tip.isConnected) this.stand(); return; }
    clearTimeout(this.wait);
    this.tip.remove();
    this.over = one?.id;
    if (one?.id.startsWith("npc")) this.wait = window.setTimeout(() => { this.ask(one).catch((error: unknown) => console.warn("A place could not be read.", error)); }, DELAY);
  };
  private async ask({ id, person }: Someone): Promise<void> {
    const npc = id.replace("npc", "");
    const call = queryFor(await gatherData(), person ?? npc);
    if (!call) return;
    const words = spotWords(call, await this.session.askPlain(call, Number(npc)));
    if (this.over !== id || words.length === 0) return;
    this.tip.replaceChildren(...words.map((line) => make("div", "", ...coloured(line))));
    document.body.append(this.tip);
    this.stand();
  }
  private stand(): void {
    const { left, top } = spotFor(this.at, { width: this.tip.offsetWidth, height: this.tip.offsetHeight }, { width: innerWidth, height: innerHeight }, false);
    Object.assign(this.tip.style, { left: `${left}px`, top: `${top}px` });
  }
}
