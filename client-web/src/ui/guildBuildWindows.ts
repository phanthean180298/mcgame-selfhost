/** Windows of the places on the land of a guild, as in the original: what may be built there, what a building in work still asks for, and what a building brings. The people at the places open them. */
import "./guildLand.css";
import type { Guilds } from "../game/guild.ts";
import { costLines, firstKinds, GAINS, isPaid, nextKind, type GuildLand, type Kind, type LandData, type Site } from "../game/guildLand.ts";
import { GuildStore, materialsIn } from "../game/guildStore.ts";
import type { Line } from "../game/tips.ts";
import type { Session } from "../game/session.ts";
import { askBox, showBox } from "./ask.ts";
import { landData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line, press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, placesFor, showWindow } from "./original.ts";
import { GuildSkillWindow } from "./guildSkillWindow.ts";
import { GuildStoreWindow } from "./guildStoreWindow.ts";
import { linesTip } from "./tips.ts";

const [CENTRE, WORK] = ["Trung tâm xây dựng", "Tiến độ công trình"];
const EDGE = 4;
const picture = (kind: Kind): HTMLImageElement => Object.assign(make("img"), { src: kind.picture ? `/art/icons/${kind.picture}` : "", alt: "" });

function kindTip(kind: Kind, { kinds }: LandData): HTMLElement {
  const [money, exp, plain, rare] = kind.costs;
  const lines: readonly Line[] = [
    { words: "Kinh nghiệm bang hội cần: ", value: String(exp) }, { words: "Tiền bang hội cần: ", value: String(money) }, { words: "Vật liệu thường cần: ", value: String(plain) }, { words: "Vật liệu hiếm cần: ", value: String(rare) },
    { words: "Phí duy tu hàng ngày: ", value: String(kind.care) }, ...kind.gains.map(([prop, amount]) => ({ words: `${GAINS[prop] ?? ""}: `, value: String(amount) })),
    ...kind.needs.map((id) => ({ words: "Công trình đặt: ", value: kinds[id]?.name ?? "" })),
  ];
  return linesTip(kind.name, lines);
}

class GuildBuildWindows {
  private box: HTMLElement | undefined;
  private info: HTMLElement | undefined;
  private inWork: Site | undefined;
  private readonly mouse = { x: 0, y: 0 };
  private readonly redraw = (): void => this.drawWork();
  constructor(private readonly land: GuildLand, private readonly guilds: Guilds, private readonly store: GuildStore, session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    const opens = (find: (id: number) => Site | undefined, open: (site: Site) => Promise<void>) => (id: unknown): void => { const site = find(Number(id)); if (site) open(site).catch((error: unknown) => tell(wordsOf(error))); };
    const [byPlace, byBuilding] = [(id: number) => land.siteAt(id), (id: number) => land.siteWith(id)];
    session.listen("onShowNewBuildManager", opens(byPlace, (site) => this.choose(site)));
    session.listen("onShowUpgradeManager", opens(byBuilding, (site) => this.choose(site)));
    session.listen("onShowBuildProgress", opens(byBuilding, (site) => this.showWork(site)));
    session.listen("onShowBuildInfo", opens(byBuilding, (site) => this.showInfo(site)));
    session.listen("onShowExtInfo", opens(byPlace, (site) => this.showInfo(site)));
    addEventListener("pointerdown", ({ clientX, clientY }) => Object.assign(this.mouse, { x: clientX, y: clientY }), { capture: true, passive: true });
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.inWork = undefined;
    this.guilds.changed.delete(this.redraw);
    this.store.changed.delete(this.redraw);
  }

  /** What may stand on an empty place, or the next level of a building. */
  private async choose(site: Site): Promise<void> {
    const data = await landData();
    const isNew = site.building === 0;
    const next = isNew ? undefined : nextKind(data, site.kind);
    const kinds = isNew ? firstKinds(data, site.group) : next ? [next] : [];
    if (kinds.length === 0) return showBox(this.ui, CENTRE, isNew ? "Không có danh sách công trình có thể xây dựng" : "Không có danh sách công trình có thể thăng cấp");
    this.close();
    let chosen: Kind | undefined;
    const start = (words: string, kind: Kind): void => askBox(this.ui, CENTRE, words, () => { this.land.build(site, kind.id); this.close(); });
    const tiles = kinds.map((kind) => {
      const tile = hint(Object.assign(make("button", "land-kind well", picture(kind)), { type: "button", ariaLabel: kind.name, ariaPressed: "false" }), () => kindTip(kind, data));
      tile.addEventListener("click", () => { chosen = kind; for (const one of tiles) one.ariaPressed = String(one === tile); });
      tile.addEventListener("dblclick", () => start("Xác nhận xây dựng, tiêu tốn tiền vàng và vật liệu", kind));
      return tile;
    });
    this.box = originalWindow(CENTRE, { width: 550, height: 380 }, () => this.close(), at(make("div", "well"), 10, 40, 530, 280), at(make("div", "land-kinds scroll", ...tiles), 18, 48, 514, 264),
      press(isNew ? "Xây" : "Thăng cấp", isNew ? [411, 336, 35, 23] : [385, 336, 61, 23], "plain", () => { if (chosen) start("Xác nhận xây dựng?", chosen); else showBox(this.ui, CENTRE, "Vui lòng chọn công trình"); }),
      press("Đóng", [478, 336, 39, 23], "plain", () => this.close()));
    showWindow(this.ui, this.box);
  }

  private async showWork(site: Site): Promise<void> {
    if (!this.guilds.mine) await this.guilds.load();
    if (!this.guilds.mine) return showBox(this.ui, WORK, "Bạn không thuộc bang hội nào");
    this.close();
    this.box = originalWindow(WORK, { width: 480, height: 354 }, () => this.close());
    this.inWork = site;
    this.guilds.changed.add(this.redraw);
    this.store.changed.add(this.redraw);
    showWindow(this.ui, this.box);
    this.drawWork();
    await Promise.all([this.guilds.load(), this.store.load()]);
  }
  private drawWork(): void {
    const { box, inWork: site } = this;
    const { mine } = this.guilds;
    if (!box || !site || !mine) return;
    landData().then((data) => {
      const kind = data.kinds[site.next];
      if (!kind || box !== this.box) return;
      const needs = costLines(kind, [mine.money, mine.exp, ...materialsIn(this.store.things)]);
      const finish = press("Xong", [16, 314, 56, 23], "plain", () => { this.land.finish(site); this.close(); });
      finish.disabled = !isPaid(needs);
      const list = make("ul", "land-needs scroll", ...needs.map(({ name, has, needs: cost }) => make("li", "", `${name} `, make("span", has < cost ? "lacking" : "", `(${has}/${cost})`))));
      box.replaceChildren(box.firstElementChild!, at(make("div", "well"), 15, 40, 180, 271), at(picture(kind), 32, 60, 45, 39), line(kind.name, [95, 50, 96, 20]), at(make("div", "well"), 25, 120, 160, 181), at(make("p", "land-words scroll", kind.words), 34, 129, 143, 163),
        at(make("p", "land-ask", "Yêu cầu thăng cấp:"), 199, 60, 58, 40), at(make("div", "well"), 260, 40, 205, 271), at(list, 269, 60, 188, 242),
        finish, press("Bỏ", [103, 314, 56, 23], "plain", () => askBox(this.ui, WORK, "Xác nhận hủy xây?", () => { this.land.giveUp(site); this.close(); })), press("Đóng", [383, 314, 56, 23], "plain", () => this.close()));
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }

  /** A small box beside the mouse. */
  private async showInfo(site: Site): Promise<void> {
    const { kinds } = await landData();
    const kind = kinds[site.kind];
    if (!kind) return;
    this.info?.remove();
    const cross = Object.assign(make("button", "close"), { type: "button", ariaLabel: "Đóng" });
    const info = make("section", "land-info", make("header", "", ...(kind.picture ? [picture(kind)] : [make("i")]), make("h2", "", kind.name)), cross, make("p", "", `Số ngày xây: ${kind.care}`), ...kind.gains.map(([prop, amount]) => make("p", "", `${GAINS[prop] ?? ""} Hỗ trợ : ${amount}`)));
    Object.assign(info, { role: "dialog", ariaLabel: kind.name, tabIndex: -1 });
    const away = (): void => info.remove();
    cross.addEventListener("click", away);
    info.addEventListener("keydown", (event) => { if (event.key === "Escape") { event.stopPropagation(); away(); } });
    this.info = info;
    this.ui.append(info);
    const zoom = placesFor([{ width: 200, height: 200 }], { width: innerWidth, height: innerHeight })[0]!.zoom;
    info.style.zoom = String(zoom);
    const { width, height } = info.getBoundingClientRect();
    Object.assign(info.style, { left: `${Math.max(EDGE, Math.min(this.mouse.x, innerWidth - width - EDGE)) / zoom}px`, top: `${Math.max(EDGE, Math.min(this.mouse.y, innerHeight - height - EDGE)) / zoom}px` });
    info.focus({ preventScroll: true });
  }
}
/** All windows that the people on the land of a guild open. */
export function showGuildLand(land: GuildLand, guilds: Guilds, session: Session, ui: HTMLElement, world: HTMLElement, tell: (words: string) => void): void {
  const store = new GuildStore(session);
  new GuildBuildWindows(land, guilds, store, session, ui, tell);
  new GuildSkillWindow(land, guilds, session, ui, tell);
  new GuildStoreWindow(store, guilds, session, ui, world, tell);
}
