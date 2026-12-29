/** "Thú Cưỡi": the forms one has, feeding the mount for levels, and raising its rank. The places are those of the original window. */
import "./mountPanel.css";
import { dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import * as mounts from "../game/mount.ts";
import { BOTTLES, FOR_EVER, MANY, NOT_RIDING, NUMBER_NAMES, type Form, type Mount, type MountData, type MountNumbers } from "../game/mount.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { mountData, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button, tabs } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow, tipOf } from "./original.ts";

type Box = readonly [x: number, y: number, width: number, height: number];
interface Layout { readonly size: { readonly width: number; readonly height: number }; readonly list: Box; readonly form: Box; readonly whole: Box; readonly part: Box; readonly grown: Box; readonly now: Box; readonly next: Box; readonly food: Box; readonly ranks: Box; readonly gains: Box; readonly luck: Box }
const WIDE: Layout = {
  size: { width: 500, height: 410 }, list: [16, 72, 100, 322], form: [120, 72, 194, 322], whole: [318, 72, 166, 158], part: [318, 236, 166, 158],
  grown: [16, 72, 190, 322], now: [210, 72, 135, 180], next: [349, 72, 135, 180], food: [210, 258, 274, 136], ranks: [16, 72, 468, 170], gains: [16, 248, 222, 146], luck: [242, 248, 242, 146],
};
/** On an upright phone the numbers stand below the animal. */
const TALL: Layout = {
  size: { width: 330, height: 570 }, list: [14, 72, 100, 322], form: [118, 72, 198, 322], whole: [14, 398, 149, 158], part: [167, 398, 149, 158],
  grown: [14, 72, 302, 230], now: [14, 306, 149, 154], next: [167, 306, 149, 154], food: [14, 464, 302, 92], ranks: [14, 72, 302, 170], gains: [14, 246, 302, 150], luck: [14, 400, 302, 156],
};
const BAR = 14;
const picture = (form: Form | undefined, name: string, box: Box): HTMLElement => {
  const image = Object.assign(make("img", "mount-picture"), { src: form ? `/art/icons/${form.picture}` : "", alt: form?.name ?? name });
  image.hidden = !form;
  return at(image, ...box);
};
const word = (words: string, x: number, y: number, width: number, isLeft = false): HTMLElement => at(make("p", isLeft ? "mount-word left" : "mount-word", words), x, y, width);
const day = (end: number): string => new Date(end).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

export class MountPanel {
  private box: HTMLElement | undefined;
  private mount: Mount | undefined;
  private data: MountData | undefined;
  private chosen = 0;
  private isBusy = false;
  private layout = WIDE;
  private readonly pages = ["Thông tin", "Trưởng thành", "Tiến hóa"].map((name) => ({ name, body: make("div", "mount-page") }));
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
    const parts = tabs(this.pages);
    const heads = parts.firstElementChild as HTMLElement;
    [65, 91, 65].forEach((width, index) => { (heads.children[index] as HTMLElement).style.width = `${width}px`; });
    this.box = originalWindow("Thú Cưỡi", this.layout.size, () => this.close(), at(heads, 16, 42), ...this.pages.map(({ body }) => body));
    this.box.classList.add("mount-box");
    this.session.thingsChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  close(): void {
    this.session.thingsChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private explain(words: HTMLElement | undefined, chosen?: Element): void { if (this.box) tipOf(this.box, words, chosen, () => this.explain(undefined)); }

  private redraw(): void {
    const { mount, data, pages } = this;
    if (!mount || !data) return;
    pages[0]!.body.replaceChildren(...this.forms(mount, data));
    pages[1]!.body.replaceChildren(...this.growth(mount, data));
    pages[2]!.body.replaceChildren(...this.ranks(mount, data));
  }
  /** Does something on the server and shows what came of it. */
  private act(asked: () => Promise<string>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.explain(undefined);
    this.draw();
    void attempt(this.session, this.tell, asked().then((words) => { if (words) this.tell(words); }), failed).finally(() => { this.isBusy = false; this.draw(); });
  }
  private press(words: string, press: () => void, [x, y, width]: readonly [number, number, number], isOff = false): HTMLElement {
    const one = button(words, "pay", press);
    one.disabled = isOff || this.isBusy;
    return at(one, x, y, width, 20);
  }
  private numbers(title: string, all: MountNumbers, more: MountNumbers | undefined, end: string, box: Box): HTMLElement {
    const lines = NUMBER_NAMES.map((name, index) => {
      const extra = more?.[index] ?? 0;
      return make("p", "", `${name} +${number.format(all[index] ?? 0)}${end}`, ...(extra ? [make("small", "", ` (+${number.format(extra)}${end})`)] : []));
    });
    return at(make("div", "well mount-numbers", make("h3", "", title), ...lines), ...box);
  }
  private guide(words: string, x: number, y: number): HTMLElement {
    const one = button("Cách chơi", "pay", () => this.explain(make("div", "mount-guide", make("h3", "", "Cách chơi"), make("p", "", words)), one));
    return at(one, x, y, 66, 20);
  }
  private bar(value: number, most: number, words: string, x: number, y: number, width: number): HTMLElement {
    const bar = make("span", "mount-bar", make("i", ""));
    bar.style.setProperty("--part", String(Math.min(1, most > 0 ? value / most : 1)));
    bar.title = words;
    return at(bar, x, y, width, BAR);
  }
  private rideButton(form: number, mount: Mount, place: readonly [number, number, number]): HTMLElement {
    const isOn = mount.riding === form;
    return this.press(isOn ? "Nghỉ" : "Cưỡi", () => this.act(async () => {
      await (isOn ? mounts.getOff(this.session) : mounts.getOn(this.session, form));
      this.mount = { ...mount, riding: isOn ? NOT_RIDING : form };
      return "";
    }, isOn ? "Chưa xuống thú cưỡi được." : "Chưa cưỡi được thú này."), place, !mount.forms.has(form));
  }

  private forms(mount: Mount, data: MountData): readonly HTMLElement[] {
    const { list, form: middle, whole, part } = this.layout;
    const [x, y, width] = middle;
    const form = data.forms[this.chosen];
    const end = mount.forms.get(this.chosen) ?? FOR_EVER;
    const rows = [...mount.forms].flatMap(([id, until]) => {
      const one = data.forms[id];
      if (!one) return [];
      const row = make("button", mounts.isOver(until) ? "over" : "", one.name, ...(mount.riding === id ? [make("small", "", "Đang cưỡi")] : []));
      Object.assign(row, { type: "button", ariaPressed: String(id === this.chosen) });
      row.addEventListener("click", () => { this.chosen = id; this.explain(undefined); this.draw(); });
      return [row];
    });
    const more = mounts.formNumbers(mount, data);
    const renew = form && form.gold > 0 && end !== FOR_EVER ? [this.press("Gia hạn", () => this.askRenew(form), [x + 72, y + 290, 52])] : [];
    return [
      at(make("div", "well mount-list", make("h3", "", "Danh sách"), ...rows), ...list), at(make("div", "well"), ...middle), word("Tổng quan", x, y + 8, width), word(`Lv.${mount.level}`, x, y + 30, width),
      word(end === FOR_EVER ? "Vĩnh viễn" : mounts.isOver(end) ? `Hình ảnh ${form?.name ?? ""} đã quá hạn` : `Hết hạn: ${day(end)}`, x, y + 50, width),
      picture(form, "", [x + 8, y + 76, width - 16, 200]), this.rideButton(this.chosen, mount, [x + 10, y + 290, 55]), ...renew,
      this.press("N.dưỡng", () => { this.box?.querySelectorAll<HTMLElement>("[role=tab]")[1]?.click(); }, [x + width - 65, y + 290, 55]),
      this.numbers("Thuộc tính cơ bản", mounts.levelNumbers(mount.level, data) ?? [], more.whole, "", whole), this.numbers("Thuộc tính gia tăng", mounts.rankNumbers(mount.rank, data) ?? [], more.part, "%", part),
    ];
  }
  private askRenew({ name, gold }: Form): void {
    const id = this.chosen;
    this.explain(make("div", "ask", make("p", "", `Xác nhận tiêu phí ${number.format(gold)} vàng gia hạn ${name} tiếp trong 1 tháng?`), make("div", "row", button("Thôi", "plain", () => this.explain(undefined)), button("Đồng ý", "plain", () => this.act(async () => {
      const { time } = await mounts.renew(this.session, id);
      if (!time) throw new Error("Chưa gia hạn được.");
      this.mount = { ...this.mount!, forms: new Map([...this.mount!.forms, [id, Number(time)]]) };
      return `Gia hạn thành công, hết hạn: ${day(Number(time))}`;
    }, "Chưa gia hạn được.")))));
  }

  private growth(mount: Mount, data: MountData): readonly HTMLElement[] {
    const { grown, now, next, food } = this.layout;
    const [x, y, width, height] = grown;
    const [fx, fy, fw, fh] = food;
    const riding = data.forms[mount.riding] ?? data.forms[this.chosen];
    const isLast = mount.level >= data.levels.length - 1;
    const need = data.levels[mount.level]?.exp;
    const [have, isFull] = [mounts.haveOf(this.session.things, BOTTLES.feed), mounts.isFull(mount, data)];
    const feed = (count: number): void => {
      if (isLast) return this.tell("Thú cưỡi đã đạt cấp cao nhất.");
      if (isFull) return this.tell("Thú cưỡi đã đạt cấp tối đa của bậc này. Hãy tiến hóa để nuôi tiếp.");
      if (have < count) return this.tell("Không đủ Dược Thủy Nuôi Dưỡng Thú Cưỡi");
      this.act(async () => { const news = await mounts.feed(this.session, count); this.take(news); return `Nhận ${numberOf(news, "addExp")} điểm exp Thú cưỡi`; }, "Chưa nuôi được thú cưỡi.");
    };
    const isLow = fh < 100;
    return [
      at(make("div", "well"), ...grown), word("Tổng quan", x, y + 8, width), word(`Lv.${mount.level}`, x, y + 28, width), picture(riding, "", [x + 8, y + 50, width - 16, height - 90]),
      this.rideButton(this.chosen, mount, [x + width / 2 - 28, y + height - 32, 56]),
      this.numbers("Hiện tại", mounts.levelNumbers(mount.level, data) ?? [], undefined, "", now), this.numbers("Cấp sau", mounts.levelNumbers(mount.level + 1, data) ?? mounts.levelNumbers(mount.level, data) ?? [], undefined, "", next),
      at(make("div", "well"), ...food), word(`Exp ${number.format(mount.exp)}${need ? ` / ${number.format(need)}` : ""}`, fx + 14, fy + (isLow ? 5 : 14), fw - 28, true), this.bar(mount.exp, need ?? 0, "Kinh nghiệm", fx + 14, fy + (isLow ? 23 : 36), fw - 28),
      this.press("N.dưỡng", () => feed(1), [fx + 24, fy + (isLow ? 43 : 66), 100]), this.press("Nuôi nhanh", () => feed(MANY), [fx + fw - 124, fy + (isLow ? 43 : 66), 100]),
      word(`D.Thủy N.Dưỡng T.Cưỡi: ${number.format(have)}`, fx + 14, fy + fh - 24, 170, true), this.guide(data.guides[0]!, fx + fw - 78, fy + fh - 27),
    ];
  }
  private take(news: ReturnType<typeof dict>): void { this.mount = mounts.changed(this.mount!, news); }

  private ranks(mount: Mount, data: MountData): readonly HTMLElement[] {
    const { ranks, gains, luck } = this.layout;
    const [x, y, width] = ranks;
    const [lx, ly, lw] = luck;
    const formOf = (rank: number): Form | undefined => { const one = data.ranks[rank]; return one && data.forms[one.form]; };
    const [now, after] = [mounts.rankNumbers(mount.rank, data) ?? [], mounts.rankNumbers(mount.rank + 1, data)];
    const need = mounts.riseNeed(mount, data);
    const size = Math.min(175, (width - 50) / 2);
    const table = make("table", "mount-table", make("thead", "", make("tr", "", ...["Loại", "Hiện tại", "Cấp sau"].map((name) => make("th", "", name)))),
      make("tbody", "", ...NUMBER_NAMES.map((name, index) => make("tr", "", make("th", "", name), make("td", "", `${now[index] ?? 0}%`), make("td", "", after ? `${after[index]}%` : "")))));
    const luckMost = 100 - (data.ranks[mount.rank]?.chance ?? 0);
    const rise = (): void => {
      if (!need) return;
      if (mounts.haveOf(this.session.things, need.item) < need.count) return this.tell("Dược Thủy không đủ");
      this.act(async () => {
        const news = await mounts.rise(this.session);
        this.take(news);
        if (news.upLv === undefined) return `Tiến hóa chưa thành công, nhận ${numberOf(news, "addExp")} điểm may mắn`;
        this.mount = await mounts.readMount(this.session) ?? this.mount;
        return `Thú cưỡi đã lên bậc ${this.mount!.rank}!`;
      }, "Chưa tiến hóa được thú cưỡi.");
    };
    const name = need?.item === BOTTLES.high ? "DT T.Hóa Cao Cấp" : "D.Thủy T.Hóa T.Cưỡi";
    return [
      at(make("div", "well"), ...ranks), word(`${mount.rank} Cấp`, x + 12, y + 8, 60, true), picture(formOf(mount.rank), "", [x + 10, y + 22, size, 142]),
      ...(after ? [at(make("span", "mount-arrow", "➜"), x + width / 2 - 20, y + 62, 40, 40), word(`${mount.rank + 1} Cấp`, x + width - size - 10, y + 8, 60, true)] : []), picture(formOf(mount.rank + 1), "", [x + width - size - 10, y + 22, size, 142]),
      at(make("div", "well mount-numbers", table), ...gains), at(make("div", "well"), ...luck), word(`Điểm may mắn ${mount.luck}`, lx + 12, ly + 12, 140, true), this.bar(mount.luck, luckMost, "Điểm may mắn", lx + 12, ly + 32, lw - 24),
      word(need ? `Cần ${need.count} ${name}` : "Đã tiến hóa tối đa", lx + 12, ly + 60, lw - 90, true), this.press("Tăng cấp", rise, [lx + lw - 74, ly + 58, 62], !need),
      word(`D.Thủy T.Hóa T.Cưỡi: ${number.format(mounts.haveOf(this.session.things, BOTTLES.rise))}`, lx + 12, ly + 92, 160, true), word(`DT T.Hóa Cao Cấp: ${number.format(mounts.haveOf(this.session.things, BOTTLES.high))}`, lx + 12, ly + 114, 160, true),
      this.guide(data.guides[1]!, lx + lw - 78, ly + 110),
    ];
  }
}
