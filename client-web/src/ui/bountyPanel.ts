/** The window of the bounty board: what hangs there, the six banners, and the chosen quest at the right. */
import "./bountyPanel.css";
import { BANNERS, Bounties, type Banner, type Bounty } from "../game/bounties.ts";
import { numberOf } from "../game/hero.ts";
import { lying, Places } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { QuestState } from "../game/talk.ts";
import { attempt } from "./ask.ts";
import { itemRow, questRow } from "./data.ts";
import { make } from "./dom.ts";
import { press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { aboutQuest, stockOf } from "./questOffer.ts";

const FAILED = "Chưa làm được, hãy thử lại sau.";

export class BountyPanel {
  private box: HTMLElement | undefined;
  private readonly list = make("div", "well scroll bounty-list");
  private readonly about = make("div");
  private readonly bounties: Bounties;
  private readonly banners = BANNERS.map((banner, index) => this.flag(banner, index));
  private readonly take: HTMLButtonElement;
  private readonly all: HTMLButtonElement;
  private chosen: Bounty | undefined;
  private turn = 0;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.bounties = new Bounties(session);
    this.take = press("Nhận", [22, 322, 52, 23], "plain", () => this.accept());
    this.all = press("Nhận tất", [82, 322, 68, 23], "plain", () => this.acceptAll());
  }
  open(): void {
    if (!this.box) {
      this.box = originalWindow("Nhiệm vụ treo thưởng", { width: 480, height: 362 }, () => this.close(), at(this.list, 13, 40, 145, 210), ...this.banners, this.take, this.all, this.about);
      this.box.classList.add("npc-box", "offer", "bounties");
    }
    showWindow(this.ui, this.box);
    this.act(this.bounties.load());
  }
  private close(): void { this.turn += 1; dropWindow(this.box); this.box = undefined; }
  /** The board is drawn again after a refusal too, so that a press can be repeated. */
  private act(asked: Promise<unknown>): void {
    this.lock(true);
    void attempt(this.session, this.tell, asked, FAILED).finally(() => { this.lock(false); this.chosen = undefined; this.draw(); });
  }
  private lock(isBusy: boolean): void { for (const one of [...this.banners, this.take, this.all]) one.disabled = isBusy; }
  private draw(): void {
    this.turn += 1;
    this.take.hidden = !this.chosen;
    this.all.hidden = this.bounties.list.length === 0;
    this.about.replaceChildren();
    this.list.replaceChildren(...this.bounties.list.map((bounty) => {
      const line = Object.assign(make("button", "", bounty.name), { type: "button", ariaPressed: String(bounty === this.chosen) } as const);
      line.dataset.colour = String(bounty.color);
      line.addEventListener("click", () => { this.chosen = bounty; this.draw(); });
      return line;
    }), ...(this.bounties.list.length === 0 ? [make("p", "soft", "Hôm nay bảng đã hết nhiệm vụ. Dùng Đông Huyền Lệnh Kỳ để làm mới.")] : []));
    if (this.chosen) void this.describe(this.chosen).catch((error: unknown) => { console.warn("A bounty could not be shown.", error); this.tell(FAILED); });
  }
  private async describe({ quest, name, color }: Bounty): Promise<void> {
    const { turn, session } = this;
    const row = await questRow(quest);
    if (!row) throw new Error(`No words for the bounty ${quest}`);
    const { parts } = await aboutQuest({ name, state: QuestState.open, row, progress: undefined, stock: stockOf(session), round: undefined, job: numberOf(session.self, "classId"), color });
    if (turn === this.turn) this.about.replaceChildren(...parts);
  }
  private accept(): void {
    const { chosen } = this;
    if (chosen) this.act(this.bounties.take(chosen).then(() => this.tell(`Đã nhận nhiệm vụ ${chosen.name}.`)));
  }
  private acceptAll(): void {
    this.act(this.bounties.takeAll().then(({ taken, refusal }) => this.tell([taken > 0 ? `Đã nhận ${taken} nhiệm vụ.` : "", refusal ?? ""].filter(Boolean).join(" "))));
  }
  private flag({ item, left, top, words, missing }: Banner, index: number): HTMLButtonElement {
    const picture = make("img");
    picture.alt = "";
    const flag = at(Object.assign(make("button", "bounty-flag", picture), { type: "button", ariaLabel: words } as const), left, top, 29, 29);
    itemRow(false, item).then((row) => { if (row) picture.src = `/art/icons/${row[1]}`; }).catch((error: unknown) => console.warn("The picture of a banner is missing.", error));
    flag.addEventListener("click", () => {
      const isHere = [...lying(this.session.things, Places.bag).values()].some((one) => !one.equipment && one.template === item);
      if (isHere) this.act(this.bounties.refresh(index)); else this.tell(missing);
    });
    hint(flag, words);
    return flag;
  }
}
