/** The window of the automatic player for quests: what it should do, how careful it is, and what it does now. How to fight is set in autoSkillsPanel.ts. */
import "./autoPanel.css";
import type { Auto, Settings } from "../auto.ts";
import { PROGRAMS, type Program } from "../game/auto.ts";
import { AutoBar } from "./autoBar.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { dropWindow, originalWindow, showWindow, tick } from "./original.ts";

/** The name players see. The side button carries its first two words (sideMenu.ts). */
export const ASSISTANT = "Trợ Lý Nhiệm Vụ";
const SIZE = { width: 330, height: 550 };
const NAMES: Readonly<Record<Program, string>> = { main: "Nhiệm vụ chính", side: "Nhiệm vụ phụ", demon: "Trừ Ma (cấp 50)", order: "Trị An (cấp 30)", training: "Tu Luyện (cấp 70)", board: "Nhiệm vụ bảng", pets: "Rèn Luyện Pet (50)", guild: "Bang hội (cấp 30)", long: "200 Vòng (cấp 70)", strong: "Boss cao cấp", handbook: "Boss Sổ Tay", tower: "Ảo Ma Tháp (cấp 60)", corridor: "Hành Lang (cấp 80)", trials: "Đất Rèn Luyện (130)", exchange: "Đổi Kim Phiếu (cấp 40)" };
const HEALS = [30, 50, 70] as const;
const KEPT = "auto";
const FIRST: Settings = { programs: ["main"], heal: 0.5, rides: true, buys: false };

/** The choices stay on this device. Whatever does not fit any more is left out. */
function kept(): Settings {
  try {
    const { programs, heal, rides, buys } = JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Settings>;
    return { programs: PROGRAMS.filter((one) => (programs ?? FIRST.programs).includes(one)), heal: HEALS.some((one) => one / 100 === heal) ? heal! : FIRST.heal, rides: rides ?? FIRST.rides, buys: buys ?? FIRST.buys };
  } catch { return FIRST; }
}

export class AutoPanel {
  private box: HTMLElement | undefined;
  private settings: Settings;
  private readonly bar: AutoBar;
  private readonly now = make("p", "auto-now area");
  private readonly log = make("ul", "auto-log scroll");
  private readonly deeds = make("div", "auto-deeds");
  private readonly choices = make("div", "auto-group");
  private readonly care = make("div", "auto-group");

  constructor(private readonly auto: Auto, private readonly ui: HTMLElement) {
    this.settings = kept();
    this.now.role = "status";
    this.bar = new AutoBar(auto, ui, ASSISTANT, () => this.toggle());
    auto.changed.add(() => { if (this.box) this.draw(); this.bar.show(this.box !== undefined); });
  }
  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow(ASSISTANT, SIZE, () => this.close(), make("div", "auto-body",
      make("div", "auto-page scroll", this.choices, this.care), this.now, this.log, this.deeds));
    this.box.classList.add("auto");
    this.draw();
    showWindow(this.ui, this.box);
    this.bar.show(true);
  }
  close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.bar.show(false);
  }
  /** The player walks by hand, so the automatic one steps aside. */
  held(): void { this.auto.stepAside(); }
  touched(): void { this.auto.touched(); }

  private change(news: Partial<Settings>): void {
    this.settings = { ...this.settings, ...news };
    localStorage.setItem(KEPT, JSON.stringify(this.settings));
    this.draw();
  }
  private draw(): void {
    const { auto, settings } = this;
    const idle = auto.state === "off";
    const box = (words: string, on: boolean, press: () => void): HTMLElement => Object.assign(tick(words, on, press), { disabled: !idle });
    this.choices.replaceChildren(make("h3", "", "Việc sẽ làm, theo thứ tự từ trên xuống"), ...PROGRAMS.map((one) => {
      const on = settings.programs.includes(one);
      return box(NAMES[one], on, () => this.change({ programs: PROGRAMS.filter((other) => (other === one ? !on : settings.programs.includes(other))) }));
    }));
    const heal = make("select", "", ...HEALS.map((part) => Object.assign(make("option", "", `${part}%`), { value: String(part / 100), selected: part / 100 === settings.heal })));
    heal.disabled = !idle;
    heal.addEventListener("change", () => this.change({ heal: Number(heal.value) }));
    this.care.replaceChildren(make("h3", "", "Thiết lập"), make("label", "auto-heal", "Hồi HP dưới", heal), box("Dùng Tiêu Diêu Phù", settings.rides, () => this.change({ rides: !settings.rides })), box("Mua đồ bằng bạc", settings.buys, () => this.change({ buys: !settings.buys })));
    this.now.textContent = auto.words;
    this.log.replaceChildren(...auto.log.map((line) => make("li", "", line)));
    const start = button("Bắt đầu", "main", () => auto.start(settings));
    start.disabled = settings.programs.length === 0;
    this.deeds.replaceChildren(...(idle ? [start]
      : [auto.state === "held" ? button("Tiếp tục", "main", () => auto.resume()) : button("Tạm dừng", "plain", () => auto.hold("Đã tạm dừng.")), button("Dừng", "plain", () => auto.stop())]));
  }
}
