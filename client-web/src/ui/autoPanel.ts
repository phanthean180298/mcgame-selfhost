/** The window of the automatic player for quests: what it should do, how careful it is, and what it does now. How to fight is set in autoFightPanel.ts. */
import "./autoPanel.css";
import { NO_BANNER, type Auto, type Settings } from "../auto.ts";
import { PROGRAMS, type Program } from "../game/auto.ts";
import { BANNERS } from "../game/bounties.ts";
import { CLOSED, DUNGEONS, LEVELS, RUNS_A_DAY, type Dungeon } from "../game/sweeps.ts";
import { choiceInput } from "./ask.ts";
import { AutoBar } from "./autoBar.ts";
import { make } from "./dom.ts";
import { button, tabs } from "./frame.ts";
import { dropWindow, originalWindow, showWindow, tick } from "./original.ts";

/** The name players see. The side button carries its first two words (sideMenu.ts). */
export const ASSISTANT = "Trợ Lý Nhiệm Vụ";
const SIZE = { width: 330, height: 550 };
const NAMES: Readonly<Record<Program, string>> = { dungeons: "Phụ bản", main: "Nhiệm vụ chính", side: "Nhiệm vụ phụ", demon: "Trừ Ma (cấp 50)", order: "Trị An (cấp 30)", training: "Tu Luyện (cấp 70)", board: "Nhiệm vụ bảng", pets: "Rèn Luyện Pet (50)", guild: "Bang hội (cấp 30)", long: "200 Vòng (cấp 70)", strong: "Boss cao cấp", handbook: "Boss Sổ Tay", tower: "Ảo Ma Tháp (cấp 60)", corridor: "Hành Lang (cấp 80)", trials: "Đất Rèn Luyện (130)", exchange: "Đổi Kim Phiếu (cấp 40)" };
/** These stand in the second tab. The rest are quests and bosses. */
const CLIMBS: readonly Program[] = ["tower", "corridor", "trials"];
const QUESTS = PROGRAMS.filter((one) => one !== "dungeons" && !CLIMBS.includes(one));
const OPEN = DUNGEONS.filter(({ id }) => id !== CLOSED);
const OFF = "0";
const HEALS = [30, 50, 70] as const;
const KEPT = "auto";
const FIRST: Settings = { programs: ["main"], heal: 0.5, rides: true, buys: false, dungeons: [], banner: NO_BANNER };

/** The choices stay on this device. Whatever does not fit any more is left out. */
function kept(): Settings {
  try {
    const { programs, heal, rides, buys, dungeons, banner } = JSON.parse(localStorage.getItem(KEPT) ?? "{}") as Partial<Settings>;
    return { programs: PROGRAMS.filter((one) => (programs ?? FIRST.programs).includes(one)), heal: HEALS.some((one) => one / 100 === heal) ? heal! : FIRST.heal, rides: rides ?? FIRST.rides, buys: buys ?? FIRST.buys,
      dungeons: OPEN.flatMap(({ id, levels }) => (dungeons ?? []).find((one) => one >= id && one < id + levels.length) ?? []), banner: BANNERS[banner ?? NO_BANNER] ? banner! : NO_BANNER };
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
  private readonly runs = make("div", "auto-group auto-runs");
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
      make("div", "auto-tabs", tabs([{ name: "Nhiệm vụ", body: make("div", "auto-page scroll", this.choices, this.care) },
        { name: "Auto phụ bản", body: make("div", "auto-page scroll", this.runs), shown: () => { if (this.box && this.auto.state === "off") void this.auto.readSweeps(); } }])), this.now, this.log, this.deeds));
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
  /** What to do once the board holds nothing more to take. */
  private bannerInput(idle: boolean): HTMLSelectElement {
    const input = choiceInput("Treo thưởng", [[String(NO_BANNER), "Nhận tất"], ...BANNERS.map(({ colour }, place) => [String(place), `Nhận tất + Lệnh Kỳ ${colour}`] as const)]);
    input.value = String(this.settings.banner);
    input.disabled = !idle;
    input.addEventListener("change", () => this.change({ banner: Number(input.value) }));
    return input;
  }
  private drawRuns(idle: boolean, program: (one: Program) => HTMLElement): void {
    const most = this.auto.sweeps?.most ?? RUNS_A_DAY;
    this.runs.replaceChildren(make("h3", "", `Phụ bản, mỗi nơi tối đa ${most} lần một ngày`), ...OPEN.map((one) => this.runRow(one, idle, most)),
      make("p", "auto-note", "Tự nhận vật phẩm ở Sứ Giả Mở Phụ Bản, chạy phụ bản rồi nhận thưởng. Hết lượt miễn phí thì dùng Sách Tự Động Hoàn Thành Phụ Bản."), make("h3", "", "Tháp và thử thách"), ...CLIMBS.map(program));
  }
  private runRow({ id, name, levels }: Dungeon, idle: boolean, most: number): HTMLElement {
    const mine = this.settings.dungeons.find((one) => one >= id && one < id + levels.length);
    const input = choiceInput(name, [[OFF, "Không đi"], ...levels.map((_, index) => [String(id + index), levels.length > 1 ? LEVELS[index]! : "Đi"] as const)]);
    input.value = String(mine ?? OFF);
    input.disabled = !idle;
    input.addEventListener("change", () => {
      const others = this.settings.dungeons.filter((one) => one !== mine);
      const dungeons = [...others, ...(input.value === OFF ? [] : [Number(input.value)])].sort((one, other) => one - other);
      this.change({ dungeons, programs: PROGRAMS.filter((one) => (one === "dungeons" ? dungeons.length > 0 : this.settings.programs.includes(one))) });
    });
    return make("label", "auto-run", make("span", "", name), make("span", "auto-count", `${this.auto.sweeps?.runs.get(id) ?? 0}/${most}`), input);
  }
  private draw(): void {
    const { auto, settings } = this;
    const idle = auto.state === "off";
    const box = (words: string, on: boolean, press: () => void): HTMLElement => Object.assign(tick(words, on, press), { disabled: !idle });
    const program = (one: Program): HTMLElement => {
      const on = settings.programs.includes(one);
      return box(NAMES[one], on, () => this.change({ programs: PROGRAMS.filter((other) => (other === one ? !on : settings.programs.includes(other))) }));
    };
    this.choices.replaceChildren(make("h3", "", "Việc sẽ làm, theo thứ tự từ trên xuống"), ...QUESTS.map(program), make("label", "auto-heal auto-wide", "Treo thưởng (Nhiệm vụ bảng)", this.bannerInput(idle)));
    this.drawRuns(idle, program);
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
