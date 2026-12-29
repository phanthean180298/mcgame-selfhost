/** "Phần thưởng Hồi phục" in the places of the original (FindBackPanel): one card for each kind of quest missed yesterday. */
import "./findBackPanel.css";
import * as back from "../game/findBack.ts";
import { numberOf } from "../game/hero.ts";
import { isFighting } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { box, line, press } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const PET_AHEAD = 5;
const BOUNTIES = "Nhiệm vụ treo thưởng";

export class FindBackPanel {
  private box: HTMLElement | undefined;
  private missing: back.Missing | undefined;
  private readonly pays = new Map<string, back.Pay>();
  private banner = -1;
  private readonly list = make("div", "scroll back-list");
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    const level = Number(this.session.self.level ?? 0);
    if (level < back.LEAST_LEVEL) return this.tell("Cấp độ không đủ, cần cấp 50 mới có thể sử dụng chức năng Hồi phục");
    void attempt(this.session, this.tell, this.session.ask("getFindBackData").then((data) => {
      this.missing = back.missingOf(data, level);
      if (back.isEmpty(this.missing)) return this.tell("Không có nhiệm vụ cần Hồi phục");
      this.open();
    }), "Chưa tải được danh sách hồi phục.");
  }
  private open(): void {
    if (this.box) return;
    this.banner = this.missing!.bounties.colour;
    this.box = originalWindow("Phần thưởng Hồi phục", { width: 600, height: 470 }, () => this.close(), at(make("div", "well"), 10, 40, 580, 410), at(this.list, 15, 50, 570, 390));
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private draw(): void {
    const { missed, bounties } = this.missing!;
    const work = back.bountyWork(bounties);
    const left = back.leftOf(bounties);
    const colour = work === "quests" || this.banner < 0 ? bounties.colour : this.banner;
    const words = `${work === "quests" ? "Chưa hoàn thành" : "Chưa Làm Mới"}: ${left} lần, phẩm chất: ${back.colourName(colour)},tổng: ${back.bountyExp(bounties, colour)} exp`;
    this.list.replaceChildren(...missed.map((one) => this.kindCard(one)), ...(work ? [work === "quests" ? this.questCard(words) : this.bannerCard(words)] : []));
  }
  private card(name: string, picture: string, words: string, choices: readonly (readonly [back.Pay, string])[], buy: (pay: back.Pay) => Promise<unknown> | undefined, more: readonly HTMLElement[] = []): HTMLElement {
    const chosen = this.pays.get(name) ?? choices[0]![0];
    const go = press("Hồi phục", [470, 18, 60, 20], "plain", () => {
      const asked = buy(chosen);
      if (!asked) return;
      go.disabled = true;
      void attempt(this.session, this.tell, asked, "Chưa hồi phục được.").finally(() => { go.disabled = false; });
    });
    return make("div", "well back-card", line(name, [10, 3, 200, 20], { size: 14, color: "#ff0" }), at(Object.assign(make("img"), { src: `/art/deed/${picture}.png`, alt: "", width: 60, height: 60 }), 10, 36), this.sum(words), go,
      ...choices.map(([pay, about], index) => box(about, [110, 47 + index * 30, 425, 18], pay === chosen, () => { this.pays.set(name, pay); this.draw(); })), ...more);
  }
  private sum(words: string): HTMLElement {
    const about = line("", [120, 18, 345, 20]);
    about.append(...coloured(words));
    return about;
  }
  private kindCard({ kind, count: times, exp }: back.Missed): HTMLElement {
    const [silver, gold] = [times * kind.silver, times * kind.gold];
    return this.card(kind.name, kind.picture, `Chưa hoàn thành lần ${times}, tổng cộng ${Math.floor(exp)} kinh nghiệm`, [[1, `Hồi phục ${kind.forSilver}; (Cần ${silver} bạc)`], [2, `Hồi phục ${kind.forGold}; (${kind.isLost ? "mất" : "Cần"} ${gold} vàng)`]], (pay) => {
      if (kind.forPet && !this.petFits()) return undefined;
      return this.canPay(pay, silver, gold) ? this.buy(kind.call, pay) : undefined;
    });
  }
  private questCard(words: string): HTMLElement {
    return this.card(BOUNTIES, back.BOUNTY_PICTURE, words, [[1, "Hồi phục 70% exp; (Cần 0 bạc)"], [2, `Hồi phục 100% exp,có thể nhận vật phẩm; (Cần ${back.BOUNTY_GOLD} vàng)`]], (pay) => (this.canPay(pay, 0, back.BOUNTY_GOLD) ? this.buy("findBackXuanShangFree", pay) : undefined));
  }
  private bannerCard(words: string): HTMLElement {
    const choice = make("select");
    choice.append(...[["-1", "Chọn Lệnh Kỳ hồi phục"] as const, ...back.BANNERS.map(([, name], index) => [String(index), index === back.BANNERS.length - 1 ? `${name} Lệnh Kỳ *1` : `Lệnh Kỳ【${name}】*1`] as const)].map(([value, name]) => Object.assign(make("option", "", name), { value })));
    Object.assign(choice, { value: String(this.banner), ariaLabel: "Lệnh Kỳ" });
    choice.addEventListener("change", () => { this.banner = Number(choice.value); this.draw(); });
    return this.card(BOUNTIES, back.BOUNTY_PICTURE, words, [[1, `Hồi phục 70% exp; (Cần ${back.BANNER_SILVER} bạc)`], [2, `Hồi phục 100% exp,có thể nhận vật phẩm; (Cần ${back.BANNER_GOLD} vàng)`]], (pay) => {
      const banner = back.BANNERS[this.banner];
      if (!banner) return void this.tell("Vui lòng chọn");
      if (![...this.session.things.values()].some(({ equipment, template }) => !equipment && template === banner[0])) return void this.tell("Hiện chưa có lệnh kỳ");
      return this.canPay(pay, back.BANNER_SILVER, back.BANNER_GOLD) ? this.buy("findBackXuanShangByBanner", pay, this.banner) : undefined;
    }, [at(choice, 350, 48, 150, 27)]);
  }
  private petFits(): boolean {
    const pet = [...this.session.pets.values()].find(isFighting);
    if (!pet) this.tell("Không có pet tham chiến, không thể Hồi phục");
    else if (numberOf(pet, "level") >= Number(this.session.self.level) + PET_AHEAD) this.tell("Cấp độ pet tham chiến cao hơn cấp độ nhân vật 5 cấp,không thể Hồi phục");
    else return true;
    return false;
  }
  private canPay(pay: back.Pay, silver: number, gold: number): boolean {
    const { money, gold: owned } = this.session.self;
    const isEnough = pay === 1 ? Number(money ?? 0) >= silver : Number(owned ?? 0) >= gold;
    if (!isEnough) this.tell(pay === 1 ? "Bạc của bạn không đủ" : "Vàng của bạn không đủ");
    return isEnough;
  }
  private async buy(call: string, ...args: readonly number[]): Promise<void> {
    const answer = await this.session.ask(call, ...args);
    this.missing = back.afterBuying(this.missing!, answer);
    if (back.isEmpty(this.missing)) this.close(); else this.draw();
  }
}
