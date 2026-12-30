/** The window of the automatic player: what it should do, how careful it is, and what it does now. */
import "./autoPanel.css";
import type { Auto, Settings } from "../auto.ts";
import { PROGRAMS, type Program } from "../game/auto.ts";
import { MOST_SKILLS, NO_SKILLS, type Row, type Skills } from "../game/tactics.ts";
import { make } from "./dom.ts";
import { button, tabs } from "./frame.ts";
import { dropWindow, originalWindow, showWindow, tick } from "./original.ts";

const SIZE = { width: 330, height: 550 };
const NAMES: Readonly<Record<Program, string>> = { main: "Nhiệm vụ chính", side: "Nhiệm vụ phụ", demon: "Trừ Ma (cấp 50)", order: "Trị An (cấp 30)", training: "Tu Luyện (cấp 70)", board: "Nhiệm vụ bảng", pets: "Rèn Luyện Pet (50)", guild: "Bang hội (cấp 30)", long: "200 Vòng (cấp 70)", strong: "Boss cao cấp", handbook: "Boss Sổ Tay", tower: "Ảo Ma Tháp (cấp 60)", corridor: "Hành Lang (cấp 80)", trials: "Đất Rèn Luyện (130)", exchange: "Đổi Kim Phiếu (cấp 40)" };
const ROWS: readonly (readonly [row: Row, name: string, none: string])[] = [["hero", "Kỹ năng của nhân vật", "Nhân vật chưa có kỹ năng dùng trong trận."], ["pet", "Kỹ năng của pet", "Pet ra trận chưa có kỹ năng dùng trong trận."]];
const HEALS = [30, 50, 70] as const;
const KEPT = "auto";
const FIRST: Settings = { programs: ["main"], heal: 0.5, rides: true, buys: false, skills: NO_SKILLS };

/** The choices stay on this device. Whatever does not fit any more is left out. */
function kept(me: string): Settings {
  try {
    const { programs, heal, rides, buys } = JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Settings>;
    return { programs: PROGRAMS.filter((one) => (programs ?? FIRST.programs).includes(one)), heal: HEALS.some((one) => one / 100 === heal) ? heal! : FIRST.heal, rides: rides ?? FIRST.rides, buys: buys ?? FIRST.buys, skills: keptSkills(me) };
  } catch { return FIRST; }
}
/** Every character has skills of its own. */
function keptSkills(me: string): Skills {
  const { hero, pet } = JSON.parse(localStorage.getItem(`${KEPT}-skills-${me}`) ?? "{}") as Partial<Skills>;
  return { hero: hero ?? [], pet: pet ?? [] };
}

export class AutoPanel {
  private box: HTMLElement | undefined;
  private settings: Settings;
  private readonly now = make("p", "auto-now area");
  private readonly log = make("ul", "auto-log scroll");
  private readonly deeds = make("div", "auto-deeds");
  private readonly choices = make("div", "auto-group");
  private readonly care = make("div", "auto-group");
  private readonly fights = make("div", "auto-fights scroll");

  constructor(private readonly auto: Auto, private readonly ui: HTMLElement, private readonly fightSettings: () => void) {
    this.settings = kept(auto.me);
    auto.prefer(this.settings);
    this.now.role = "status";
    auto.changed.add(() => { if (this.box) this.draw(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow("Tự động", SIZE, () => this.close(), make("div", "auto-body",
      make("div", "auto-pages", tabs([{ name: "Việc làm", body: make("div", "auto-page", this.choices, this.care) }, { name: "Trong trận", body: this.fights }])), this.now, this.log, this.deeds));
    this.box.classList.add("auto");
    this.draw();
    showWindow(this.ui, this.box);
  }
  close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  /** The player walks by hand, so the automatic one steps aside. */
  held(): void { this.auto.stepAside(); }
  touched(): void { this.auto.touched(); }

  private change(news: Partial<Settings>): void {
    this.settings = { ...this.settings, ...news };
    const { skills, ...rest } = this.settings;
    localStorage.setItem(KEPT, JSON.stringify(rest));
    localStorage.setItem(`${KEPT}-skills-${this.auto.me}`, JSON.stringify(skills));
    this.auto.prefer(this.settings);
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
    this.care.replaceChildren(make("h3", "", "Thiết lập"), make("label", "auto-heal", "Hồi HP dưới", heal), box("Dùng dịch chuyển", settings.rides, () => this.change({ rides: !settings.rides })), box("Mua đồ bằng bạc", settings.buys, () => this.change({ buys: !settings.buys })));
    this.fights.replaceChildren(make("p", "soft", "Bấm kỹ năng theo thứ tự muốn dùng, bấm lại để bỏ. Thiếu MP hoặc SP thì dùng kỹ năng kế tiếp. Không chọn thì đánh theo bảng Tự động chiến đấu."), button("Bảng Tự động chiến đấu", "plain", this.fightSettings), ...ROWS.map(([row, name, none]) => this.skillRow(row, name, none, idle)));
    this.now.textContent = auto.words;
    this.log.replaceChildren(...auto.log.map((line) => make("li", "", line)));
    const start = button("Bắt đầu", "main", () => auto.start(settings));
    start.disabled = settings.programs.length === 0;
    this.deeds.replaceChildren(...(idle ? [start]
      : [auto.state === "held" ? button("Tiếp tục", "main", () => auto.resume()) : button("Tạm dừng", "plain", () => auto.hold("Đã tạm dừng.")), button("Dừng", "plain", () => auto.stop())]));
  }
  private skillRow(row: Row, name: string, none: string, idle: boolean): HTMLElement {
    const chosen = this.settings.skills[row];
    const known = this.auto.skills(row);
    /** Skills that are gone, as after another pet came, give their number back. */
    const order = chosen.filter((id) => known.some((skill) => skill.id === id));
    const press = (id: number): void => {
      const next = order.includes(id) ? order.filter((other) => other !== id) : [...order, id].slice(0, MOST_SKILLS);
      this.change({ skills: { ...this.settings.skills, [row]: next } });
    };
    const boxes = known.map(({ id, name: words, icon }) => {
      const at = order.indexOf(id);
      const box = make("button", "auto-skill", ...(icon ? [Object.assign(make("img"), { src: icon, alt: "" })] : [make("span", "", words.slice(0, 2))]), ...(at < 0 ? [] : [make("b", "", String(at + 1))]));
      Object.assign(box, { type: "button", title: words, ariaLabel: at < 0 ? words : `${words}, thứ ${at + 1}`, ariaPressed: String(at >= 0), disabled: !idle });
      box.addEventListener("click", () => press(id));
      return box;
    });
    return make("section", "", make("h3", "", name), boxes.length > 0 ? make("div", "auto-skills", ...boxes) : make("p", "soft", none));
  }
}
