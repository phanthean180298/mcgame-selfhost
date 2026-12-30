/** "Thú Cưỡi": the forms one has, feeding the mount for levels, raising its rank, and the forms one could buy. The places are those of the original window. */
import "./mountPanel.css";
import type { Dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import { learnRates } from "../game/liveRates.ts";
import * as mounts from "../game/mount.ts";
import { BOTTLES, FOR_EVER, MANY, NOT_RIDING, NUMBER_NAMES, type Form, type Mount, type MountData, type MountNumbers } from "../game/mount.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showBox, showRules } from "./ask.ts";
import { mountData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line, link, press, tabsAt, type Look, type Spot } from "./exact.ts";
import { tabs } from "./frame.ts";
import { Grid } from "./grid.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";

interface Layout { readonly size: { readonly width: number; readonly height: number }; readonly page: Spot; readonly list: Spot; readonly form: Spot; readonly whole: Spot; readonly part: Spot; readonly grown: Spot; readonly levels: Spot; readonly food: Spot; readonly ranks: Spot; readonly gains: Spot; readonly luck: Spot; readonly shop: Spot }
const WIDE: Layout = {
  size: { width: 500, height: 410 }, page: [10, 60, 480, 340], list: [16, 72, 100, 320], form: [118, 72, 197, 320], whole: [320, 72, 165, 155], part: [320, 235, 165, 155],
  grown: [16, 72, 190, 318], levels: [208, 72, 272, 180], food: [208, 260, 272, 130], ranks: [20, 72, 460, 170], gains: [20, 245, 212, 150], luck: [240, 245, 240, 150], shop: [20, 72, 460, 318],
};
/** On an upright phone the numbers stand below the animal. */
const TALL: Layout = {
  size: { width: 330, height: 670 }, page: [6, 60, 318, 600], list: [14, 72, 100, 320], form: [118, 72, 197, 320], whole: [14, 396, 149, 155], part: [166, 396, 149, 155],
  grown: [70, 72, 190, 262], levels: [29, 338, 272, 180], food: [29, 522, 272, 130], ranks: [12, 72, 306, 170], gains: [12, 246, 306, 150], luck: [12, 400, 306, 150], shop: [12, 72, 306, 318],
};
const TABS = [["Thông tin", 65, 3], ["Trưởng thành", 91, -1], ["Tiến hóa", 65, 3], ["Đổi Th.Cưỡi", 65, 0]] as const;
const [HEAD, CYAN, RED, GREEN] = ["#e6a84d", "#1deefb", "#ff0000", "#00ff00"] as const;
const [LARGE, STEP] = [14, 20] as const;
/** So much more the lucky feeding gives. */
const LUCKY = 10;
const GAIN_TIME = 1400;
/** The names of up to this many letters have two more dots of room behind them. */
const SHORT = 4;

const pane = (spot: Spot, ...inside: readonly (Node | undefined)[]): HTMLElement => at(make("div", "outline", ...inside.filter((one) => one !== undefined)), ...spot);
const head = (words: string, top: number, [, , width]: Spot): HTMLElement => line(words, [0, top, width - 2, 20], { size: LARGE, color: HEAD, align: "center" });
const exact = (value: number): string => String(Math.round(value * 1e4) / 1e4);
const grows = (index: number, value: number, end = ""): string => `${NUMBER_NAMES[index]}${NUMBER_NAMES[index]!.length <= SHORT ? "  " : ""} +${exact(value)}${end}`;
const NOTHING: MountNumbers = NUMBER_NAMES.map(() => 0);
const picture = (form: Form | undefined, spot: Spot): HTMLElement | undefined => form && at(Object.assign(make("img", "mount-picture"), { src: `/art/icons/${form.picture}`, alt: form.name }), ...spot);
/** The end of a form as the original writes it. Minutes have no nought before them there either. */
const dayOf = (end: number): string => { const day = new Date(end); return `ngày${day.getDate()}/${day.getMonth() + 1}/${day.getFullYear()}`; };
const untilWords = (end: number): string => { const day = new Date(end); return `Hết hạn: ${day.getHours()} : ${day.getMinutes()} ${dayOf(end)}`; };

export class MountPanel {
  private box: HTMLElement | undefined;
  private mount: Mount | undefined;
  private data: MountData | undefined;
  private chosen = 0;
  private isBusy = false;
  private layout = WIDE;
  private readonly list = new Grid("Danh sách", [0, 44, 98, 230], [["", 96]], () => { this.chosen = Number(this.list.chosen); this.draw(); });
  private readonly pages = TABS.map(([name]) => ({ name, body: make("div", "mount-page") }));
  private readonly draw = (): void => this.redraw();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    void this.show().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async show(): Promise<void> {
    const [data, mount] = await Promise.all([mountData(), mounts.readMount(this.session)]);
    if (!mount) return this.tell("Chỉ có người chơi chuyển sinh và sở hữu thú cưỡi mới mở được chức năng này");
    if (this.box) return;
    [this.data, this.mount] = [data, mount];
    this.chosen = mount.forms.has(mount.riding) ? mount.riding : ([...mount.forms.keys()][0] ?? 0);
    this.layout = innerWidth < innerHeight && innerWidth < WIDE.size.width ? TALL : WIDE;
    const heads = tabsAt(tabs(this.pages).firstElementChild as HTMLElement, this.layout.page[0], 38, TABS.map(([, width]) => width));
    TABS.forEach(([, , gap], index) => { (heads.children[index] as HTMLElement).style.marginRight = `${gap}px`; });
    this.box = originalWindow("Thú Cưỡi", this.layout.size, () => this.close(), heads, at(make("div", "well"), ...this.layout.page), ...this.pages.map(({ body }) => body));
    this.box.classList.add("mount-box");
    this.session.thingsChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
    void learnRates(this.session, this.draw);
  }
  close(): void {
    this.session.thingsChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }

  private redraw(): void {
    const { mount, data, pages } = this;
    if (!mount || !data) return;
    pages[0]!.body.replaceChildren(...this.forms(mount, data));
    pages[1]!.body.replaceChildren(...this.growth(mount, data));
    pages[2]!.body.replaceChildren(...this.ranks(mount, data));
    pages[3]!.body.replaceChildren(this.shop(data));
  }
  /** Does something on the server and shows what came of it. */
  private act(asked: () => Promise<void>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    void attempt(this.session, this.tell, asked(), failed).finally(() => { this.isBusy = false; this.draw(); });
  }
  private take(news: Dict): void { this.mount = mounts.changed(this.mount!, news); }
  private press(words: string, spot: Spot, done: () => void): HTMLElement {
    const one = press(words, spot, "plain", done);
    one.disabled = this.isBusy;
    return one;
  }
  private rides(form: number, mount: Mount, left: number, rest: number, top: number): readonly HTMLElement[] {
    const act = (asked: () => Promise<unknown>, riding: number, failed: string): void => this.act(async () => { await asked(); this.mount = { ...mount, riding }; }, failed);
    return [
      this.press("Cưỡi", [left, top, 55, 20], () => act(() => mounts.getOn(this.session, form), form, "Chưa cưỡi được thú này.")),
      this.press("Nghỉ", [rest, top, 55, 20], () => act(() => mounts.getOff(this.session), NOT_RIDING, "Chưa xuống thú cưỡi được.")),
    ];
  }
  private guide(words: string, left: number, top: number, look: Look = { bold: false }): HTMLElement { return link("Cách chơi", [left, top, 72, 22], () => showRules(this.ui, words, "Cách chơi"), look); }
  private bar(name: string, value: number, most: number, [left, top, width, height]: Spot): HTMLElement {
    const filled = make("i");
    filled.style.width = `${most > 0 ? Math.min(100, (value / most) * 100) : 0}%`;
    return at(make("div", "mount-bar", filled, line(`${name}:${value}/${most}`, [0, -4, width, 20], { align: "center" })), left, top, width, height);
  }

  private forms(mount: Mount, data: MountData): readonly HTMLElement[] {
    const { list, form: middle, whole, part } = this.layout;
    const end = mount.forms.get(this.chosen) ?? FOR_EVER;
    const form = data.forms[this.chosen];
    this.list.chosen = String(this.chosen);
    this.list.fill([...mount.forms.keys()].flatMap((id) => { const one = data.forms[id]; return one ? [{ id: String(id), cells: [mount.riding === id ? `Đang cưỡi ${one.name}` : one.name] }] : []; }));
    const more = mounts.formNumbers(mount, data);
    const numbers = (all: MountNumbers | undefined, added: MountNumbers, spot: Spot, end = ""): readonly HTMLElement[] =>
      (all ?? NOTHING).map((value, index) => line(`${grows(index, value, end)}(+${exact(added[index] ?? 0)}${end})`, [15, 30 + index * STEP, spot[2] - 17, 20], { color: CYAN }));
    return [
      pane(list, head("Danh sách", 10, list), this.list.element),
      pane(middle, head("Tổng quan", 10, middle), line(`Lv.${mount.level}`, [10, 42, 175, 20]), ...(end === FOR_EVER ? [] : [line(untilWords(end), [10, 62, 185, 20], { color: GREEN }), this.press("Gia hạn", [70, 288, 50, 20], () => { if (form && form.gold > 0) this.askRenew(form); })]),
        picture(form, [10, 86, 180, 180]), ...this.rides(this.chosen, mount, 20, 120, 288)),
      pane(whole, head("Thuộc tính cơ bản", 10, whole), ...numbers(mounts.levelNumbers(mount.level, data), more.whole, whole)),
      pane(part, head("Thuộc tính gia tăng", 10, part), ...numbers(mounts.rankNumbers(mount.rank, data), more.part, part, "%")),
    ];
  }
  private askRenew({ name, gold }: Form): void {
    const id = this.chosen;
    askBox(this.ui, "Gia hạn", `Xác nhận tiêu phí ${gold} vàng gia hạn ${name} tiếp trong 1 tháng?`, () => this.act(async () => {
      const { time } = await mounts.renew(this.session, id);
      if (!time) throw new Error("Chưa gia hạn được.");
      const day = new Date(Number(time));
      this.mount = { ...this.mount!, forms: new Map([...this.mount!.forms, [id, Number(time)]]) };
      this.tell(`Gia hạn thành công, hết hạn:${day.getMinutes()}:${day.getHours()} ${dayOf(Number(time))}`);
    }, "Chưa gia hạn được."));
  }

  private growth(mount: Mount, data: MountData): readonly HTMLElement[] {
    const { grown, levels, food } = this.layout;
    const feed = (count: number): void => {
      if (mounts.isFull(mount, data)) return showBox(this.ui, "Thú Cưỡi", "Đã tiến hóa tối đa");
      if (mounts.haveOf(this.session.things, BOTTLES.feed) < count) return showBox(this.ui, "Thú Cưỡi", "Không đủ Dược Thủy Nuôi Dưỡng Thú Cưỡi");
      this.act(async () => { const news = await mounts.feed(this.session, count); this.take(news); this.gain(numberOf(news, "addExp")); }, "Chưa nuôi được thú cưỡi.");
    };
    const feeder = (words: string, spot: Spot, count: number): HTMLElement => Object.assign(this.press(words, spot, () => feed(count)), { title: `Cần ${count} Dược Thủy Nuôi Dưỡng Thú Cưỡi` });
    const numbers = (level: number, left: number): readonly HTMLElement[] => (mounts.levelNumbers(level, data) ?? NOTHING).map((value, index) => line(grows(index, value), [left, 38 + index * STEP, 116, 20], { color: CYAN }));
    return [
      pane(grown, head("Tổng quan", 10, grown), line(`Lv.${mount.level}`, [0, 30, 175, 20]), picture(data.forms[this.chosen], [6.5, 67, 175, 160]), ...this.rides(this.chosen, mount, 30, 100, grown[3] - 42)),
      pane(levels, line("Thuộc tính hiện tại", [8, 10, 125, 20], { color: HEAD }), line("Thuộc tính cấp sau", [137, 10, 125, 20], { color: HEAD }), ...numbers(mount.level, 20), ...numbers(mount.level + 1, 152)),
      pane(food, line(`Exp ${mount.exp}`, [30, 20, 200, 20]), this.bar("Exp", mount.exp, data.levels[mount.level]?.exp ?? 0, [30, 40, 222, 14]), feeder("N.dưỡng", [40, 70, 86, 20], 1), feeder("Nuôi nhanh", [144, 70, 108, 20], MANY),
        line(`D.Thủy N.Dưỡng T.Cưỡi:${mounts.haveOf(this.session.things, BOTTLES.feed)}`, [13, 98, 185, 20], { color: RED }), this.guide(data.guides[0]!, 200, 98)),
    ];
  }
  /** What a feeding gave rises over the bar. */
  private gain(points: number): void {
    if (points <= 0) return;
    const [left, top] = this.layout.food;
    const words = line(`+${points === LUCKY ? "May mắn" : ""}${points} điểm kinh nghiệm${points === LUCKY ? "!" : ""}`, [left + 16, top - 4, 300, 26], { size: 18, bold: true, color: GREEN, align: "center" });
    words.classList.add("gain-words");
    this.box?.append(words);
    setTimeout(() => words.remove(), GAIN_TIME);
  }

  private ranks(mount: Mount, data: MountData): readonly HTMLElement[] {
    const { ranks, gains, luck } = this.layout;
    const formOf = (rank: number): Form | undefined => { const one = data.ranks[rank]; return one && data.forms[one.form]; };
    const [now, after] = [mounts.rankNumbers(mount.rank, data) ?? NOTHING, mounts.rankNumbers(mount.rank + 1, data)];
    const need = mounts.riseNeed(mount, data);
    const size = Math.min(175, (ranks[2] - 34) / 2);
    const right = ranks[2] - 22 - size;
    const table = new Grid("Thuộc tính", [9, 5, 194, 140], [["Loại", 74], ["Hiện tại", 60], ["Cấp sau", 60]]);
    table.element.classList.add("middle");
    table.fill(NUMBER_NAMES.map((name, index) => ({ id: name, cells: [name, `${now[index] ?? 0}%`, after ? `${after[index]}%` : ""] })));
    const rise = (): void => {
      if (!need) return showBox(this.ui, "Thú Cưỡi", "Đã tiến hóa tối đa");
      if (mounts.haveOf(this.session.things, need.item) < need.count) return showBox(this.ui, "Thú Cưỡi", "Dược Thủy không đủ");
      this.act(async () => {
        const news = await mounts.rise(this.session);
        this.take(news);
        if (news.upLv !== undefined) this.mount = await mounts.readMount(this.session) ?? this.mount;
      }, "Chưa tiến hóa được thú cưỡi.");
    };
    const have = (item: number): number => mounts.haveOf(this.session.things, item);
    return [
      pane(ranks, picture(formOf(mount.rank), [10, 5, size, 160]), picture(formOf(mount.rank + 1), [right, 5, size, 160]), line(`${mount.rank}Cấp`, [20, 10, 50, 20]), after && line(`${mount.rank + 1}Cấp`, [right + 12, 10, 50, 20])),
      pane(gains, table.element),
      pane(luck, line(`Điểm may mắn ${mount.luck}`, [10, 25, 200, 20], { color: HEAD }), this.bar("Điểm may mắn", mount.luck, 100 - mounts.bareChance(mount, data), [10, 45, 210, 14]), this.press("Tăng cấp", [170, 80, 60, 20], rise),
        line(`Cần ${data.ranks[mount.rank]?.bottles ?? 0} ${need?.item === BOTTLES.high || !need ? "DT T.Hóa Cao Cấp" : "D.Thủy T.Hóa T.Cưỡi"}`, [3, 81, 166, 20]), line(`D.Thủy T.Hóa T.Cưỡi:${have(BOTTLES.rise)}`, [15, 102, 150, 20], { color: RED }),
        line(`DT T.Hóa Cao Cấp: ${have(BOTTLES.high)}`, [15, 122, 148, 20], { color: RED }), this.guide(data.guides[1]!, 163, 118)),
    ];
  }
  /** The original only counts the forms one could buy here and shows none of them. */
  private shop(data: MountData): HTMLElement {
    const { shop } = this.layout;
    const pages = pager(() => undefined);
    pages.show(0, 1);
    return pane(shop, at(pages.view, (shop[2] - 159) / 2, 270, 159, 21), this.guide(data.guides[2] ?? "", shop[2] - 79, shop[3] - 29));
  }
}
