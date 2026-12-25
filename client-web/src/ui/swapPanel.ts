/** The two exchanges that VIP opens, in the places of the original: gems of one quality (JewelExchagePanel) and star stones (StarExchange). What comes back is bound. */
import type { Owned } from "../game/items.ts";
import { swapsFor, type Kind } from "../game/swap.ts";
import type { Session } from "../game/session.ts";
import { dict } from "../game/battle.ts";
import { askBox, attempt } from "./ask.ts";
import { make } from "./dom.ts";
import { line, lines, press, stepper } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { sample } from "./bench.ts";

const BAG_START = 300;

export class SwapPanel {
  private box: HTMLElement | undefined;
  private from: Owned | undefined;
  private into = 0;
  private count = 1;
  private busy = false;
  private readonly body = make("div");
  private readonly redraw = (): void => { this.from = this.from && this.session.things.get(this.from.id); this.count = Math.min(this.count, this.from?.count ?? 1); void this.draw(); };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly kind: Kind, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow(this.kind.title, this.kind, () => this.close(), at(this.body, 0, 0));
    this.session.thingsChanged.add(this.redraw);
    void this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.thingsChanged.delete(this.redraw);
    dropWindow(this.box);
    [this.box, this.from, this.into, this.count] = [undefined, undefined, 0, 1];
  }
  private fitting(): readonly Owned[] {
    const all = new Set(this.kind.groups.flat());
    return [...this.session.things.values()].filter(({ equipment, template, place }) => !equipment && place >= BAG_START && all.has(template));
  }
  private async draw(): Promise<void> {
    const { kind, from } = this;
    const offers = from ? swapsFor(kind, from.template) : kind.names ? kind.groups[0]! : [];
    const seen = await Promise.all([...(from ? [from] : []), ...offers.map((id) => sample(false, id))].map(see)).catch(() => []);
    if (!this.box) return;
    const own = from ? seen[0]?.item : undefined;
    const goods = from ? seen.slice(1) : seen;
    const put = hint(slot(own, () => this.choose()), own?.name ?? "Bấm để chọn món cần đổi");
    this.body.replaceChildren(at(make("div", "well"), 10, 36, kind.width - 20, kind.height - 47), lines(kind.intro, [20, 41, kind.width - 40, 38]), at(put, ...kind.source),
      ...(kind.picksCount ? [line(`Hiện có: ${from?.count ?? 0}`, [110, 94, 100, 18]), line("Đổi:", [110, 114, 50, 18]), stepper([160, 112, 60, 20], "Số lượng đổi", this.count, from?.count ?? 1, (count) => { this.count = count; })] : []),
      ...kind.places.flatMap(([left, top], index) => {
        const { item, thing } = goods[index] ?? {};
        const one = slot(item, () => { if (!thing || !from) return this.tell(kind.intro.split("\n")[0]!); this.into = thing.template; void this.draw(); });
        const isChosen = thing !== undefined && thing.template === this.into;
        return [...(kind.names ? [line(kind.names[index]!, [left - 9, top - 16, 52, 16], { align: "center", size: 11 })] : []), at(item ? hint(one, item.name) : one, left, top), ...(isChosen ? [line("√", [left + 14, top + 12, 22, 22], { size: 18, color: "#0f0" })] : [])];
      }),
      line("Đổi xong sẽ khóa.", [20, kind.note, kind.width - 40, 18], { align: "center", color: "#7dff7a" }),
      Object.assign(press("Đổi", [...kind.go, 50, 22], "main", () => this.swap(own?.name ?? "", goods.find(({ thing }) => thing.template === this.into)?.item.name ?? "")), { disabled: this.busy }));
  }
  private choose(): void {
    const all = this.fitting();
    if (all.length === 0) return this.tell(this.kind.nothing);
    /** Every press brings the next one that fits. */
    const next = all[(all.findIndex(({ id }) => id === this.from?.id) + 1) % all.length]!;
    [this.from, this.into, this.count] = [next, 0, next.count];
    void this.draw();
  }
  private swap(name: string, into: string): void {
    const { from, kind, count } = this;
    if (!from || count < 1) return this.tell(kind.intro.split("\n")[0]!);
    if (!this.into || this.into === from.template) return this.tell("Hãy chọn món muốn đổi thành.");
    const target = this.into;
    askBox(this.ui, kind.title, `Xác nhận đổi ${count} ${name} thành ${into}?`, "Đồng ý", () => {
      this.busy = true;
      const answer = this.session.ask(kind.call, from.id, target, ...(kind.picksCount ? [count] : []), false).then((value) => {
        const { flag, finalNum } = dict(value);
        this.tell(flag === true ? `Đổi thành công ${Number(finalNum)} ${into}` : "Đổi thất bại.");
        this.into = 0;
      });
      void attempt(this.session, this.tell, answer, "Chưa đổi được.").finally(() => { this.busy = false; this.redraw(); });
    });
  }
}
