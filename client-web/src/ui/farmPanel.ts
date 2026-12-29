/** The manor in the places of the original: sixteen plots on the land, tools below, friends at the right. A tool is taken in hand first, then every press on a plot uses it. */
import "./farmPanel.css";
import { defenceTeam } from "./defenceTeam.ts";
import type { PetTeamPanel } from "./petTeamPanel.ts";
import * as farms from "../game/farm.ts";
import type { Farm, FarmData, Friend, Mineral, Store } from "../game/farm.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { fill, line, press } from "./exact.ts";
import { hueFilter } from "../world/hue.ts";
import { portraitOf as faceOf } from "../world/look.ts";
import { portraitOf, raidsWindow, shopWindow, StoreWindow } from "./farmWindows.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { popMenu } from "./popMenu.ts";
import { isUpright } from "./tables.ts";

/** Where the plots lie on the land of the original. */
const SPOTS = [[283, 140], [226, 172], [173, 205], [121, 236], [338, 176], [283, 208], [230, 241], [176, 271], [395, 212], [340, 244], [287, 277], [233, 308], [451, 248], [396, 280], [343, 313], [289, 343]] as const;
const LAND = { left: 10, top: 35 } as const;
const NAME = "Trang viên Pháp Thuật";
type Hand = "reap" | "clear" | Mineral;
type Small = "shop" | "store" | "raids";
const LOOK_AGAIN = 10_000;
/** The original harvests one plot after the other at this pace. */
const NEXT_PLOT = 500;
const FRIENDS_AGAIN = 60_000;
const LINES = 20;
const FRIENDS_ON_PAGE = 10;
const clock = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });

export class FarmPanel {
  private box: HTMLElement | undefined;
  private data: FarmData | undefined;
  private farm: Farm | undefined;
  private store: Store = new Map();
  private friends: readonly Friend[] = [];
  private friendsRead = -FRIENDS_AGAIN;
  private hand: Hand | undefined;
  private storeWindow: StoreWindow | undefined;
  private isBusy = false;
  private timer = 0;
  private readonly small = new Map<Small, HTMLElement>();
  private readonly plots = make("div", "farm-plots");
  private readonly owner = make("div", "farm-owner");
  private readonly tools = make("div", "farm-tools");
  private readonly doors = make("div", "farm-doors");
  private readonly people = make("div", "farm-friends");
  private own: Farm | undefined;
  private page = 0;
  private readonly log = make("ul", "farm-news scroll");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly teams: PetTeamPanel, private readonly tell: (words: string) => void) {
    this.log.role = "status";
    session.listen("addFarmLog", (words) => this.write(String(words ?? "").trim()));
    session.listen("onUpFarmBag", (news) => { this.store = farms.stored(this.store, news); this.storeWindow?.show(this.store); });
  }
  toggle(): void {
    if (this.box) return this.close();
    if (numberOf(this.session.self, "level") < farms.LEAST_LEVEL) return this.tell("Người chơi cấp 20 trở lên mới có thể vào trang viên.");
    void this.open().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async open(): Promise<void> {
    const [data, farm] = await Promise.all([this.data ?? readData(), farms.readFarm(this.session, this.session.me)]);
    if (this.box) return;
    [this.data, this.farm, this.own, this.hand, this.page] = [data, farm, farm, undefined, 0];
    const land = make("div", "farm-land", Object.assign(make("img", "farm-ground"), { src: "/art/farm/land.jpg", alt: "", width: 750, height: 460 }), this.plots);
    this.box = originalWindow(NAME, isUpright() ? { width: 350, height: 640 } : { width: 770, height: 510 }, () => this.close(), land, this.owner, this.log, this.tools, this.doors, this.side());
    this.box.classList.add("farm");
    this.log.replaceChildren();
    this.draw();
    showWindow(this.ui, this.box);
    this.session.selfChanged.add(this.draw);
    this.timer = window.setInterval(this.draw, LOOK_AGAIN);
    void this.readFriends();
  }
  private close(): void {
    clearInterval(this.timer);
    this.session.selfChanged.delete(this.draw);
    for (const name of [...this.small.keys()]) this.shut(name);
    dropWindow(this.box);
    this.box = undefined;
  }
  private shut(name: Small): void {
    dropWindow(this.small.get(name));
    this.small.delete(name);
    if (name === "store") this.storeWindow = undefined;
  }
  private put(name: Small, box: HTMLElement): void {
    this.shut(name);
    if (!this.box) return;
    this.small.set(name, box);
    showWindow(this.ui, box);
  }
  private get isMine(): boolean { return this.farm?.owner === this.session.me; }
  private write(words: string): void {
    if (!words) return;
    this.log.append(make("li", "", words));
    while (this.log.children.length > LINES) this.log.firstElementChild!.remove();
    this.log.scrollTop = this.log.scrollHeight;
  }
  /** One thing at a time, so that every answer changes the newest state. */
  private async act(asked: (farm: Farm) => Promise<Farm>, failed: string): Promise<void> {
    if (this.isBusy || !this.farm) return;
    this.isBusy = true;
    const { owner } = this.farm;
    await attempt(this.session, this.tell, asked(this.farm).then((farm) => { if (this.farm?.owner === owner) this.farm = farm; if (farm.owner === this.session.me) this.own = farm; }), failed);
    this.isBusy = false;
    this.draw();
  }

  private readonly draw = (): void => {
    if (!this.box || !this.farm || !this.data) return;
    this.plots.replaceChildren(...SPOTS.map(([left, top], index) => at(this.plot(this.farm!, index + 1), left - LAND.left, top - LAND.top)));
    if (this.own) this.owner.replaceChildren(this.card(this.own, true), ...(this.isMine ? [] : [this.card(this.farm, false)]));
    this.drawTools();
  };
  private plot(farm: Farm, place: number): HTMLElement {
    const [now, growth] = [Date.now(), farm.growths.get(place)];
    const state = farms.stateOf(farm, place, now);
    const mineral = this.data!.minerals.find(({ id }) => id === growth?.mineral);
    const press = make("button", `farm-plot ${state}`);
    press.type = "button";
    const picture = (name: string, className = ""): HTMLImageElement => Object.assign(make("img", className), { src: `/art/farm/${name}`, alt: "" });
    let words = `Ô ${place}: đất trống`;
    if (state === "ready" && mineral) {
      const grown = picture(mineral.picture, "grown");
      grown.style.filter = hueFilter(mineral.hue);
      press.append(grown);
      words = `${mineral.name}\nSố Tinh Quái: ${farms.yieldWords(mineral)}\nSố lượng sản xuất: ${growth!.count}/${mineral.count}\nThời gian trưởng thành: đã trưởng thành`;
    } else if (state === "rests") {
      press.append(picture("wait.svg"));
      words = `Thời gian trồng lần sau: ${clock.format(growth!.time)}`;
    } else if (state === "next" && this.isMine) {
      press.append(picture("build.svg"));
      words = `Ô ${place}: mở thêm đất`;
    } else if (state !== "open") words = `Ô ${place}: chưa mở`;
    /** The original explains only what grows or rests. */
    if (state === "ready" || state === "rests") press.title = words;
    press.ariaLabel = words;
    press.addEventListener("click", () => this.use(place, state));
    return press;
  }
  private use(place: number, state: farms.PlotState): void {
    const { session, hand, isMine } = this;
    if (!isMine) {
      if (state !== "ready") return this.tell("Ô đất này không có gì để lấy.");
      return void this.act(async (farm) => {
        const [next, raid] = await farms.take(session, farm, place);
        this.write(farms.raidWords(raid, this.data!.minerals.find(({ item }) => item === raid.item)?.product ?? ""));
        return next;
      }, "Chưa lấy được ở ô đất này.");
    }
    if (state === "next") return this.askPlot();
    if (state === "closed") return this.tell("Hãy mở các ô đất trước ô này đã.");
    if (state === "rests") return this.tell("Đất đang trong thời gian chờ.");
    if (state === "open") {
      if (hand === undefined || typeof hand === "string") return void this.openShop();
      return void this.act(async (farm) => {
        const next = await farms.plant(session, farm, place, hand);
        this.write(farms.gainWords(farm.exp, next.exp));
        return next;
      }, "Chưa trồng được ở ô đất này.");
    }
    if (hand !== "clear") return void this.act((farm) => farms.harvest(session, farm, place), "Chưa thu hoạch được ô đất này.");
    askBox(this.ui, "Làm đất", "Xác nhận có muốn loại trừ tinh quái ở vùng đất này không (sẽ không nhận được bất kỳ thu hoạch nào)?", () => void this.act((farm) => farms.clear(session, farm, place), "Chưa dọn được ô đất này."));
  }
  private askPlot(): void {
    const price = farms.plotPrice(this.farm!);
    if (price === undefined) return showBox(this.ui, NAME, "Số lượng đất đã vượt mức, cần thăng cấp trang viên mới có tăng số lượng đất.");
    askBox(this.ui, "Mở rộng", `Muốn tăng số đất cần ${number.format(price)} bạc, xác nhận có muốn tăng không?`, () => void this.act((farm) => farms.addPlot(this.session, farm), "Chưa mở được ô đất này."));
  }
  private async harvestAll(): Promise<void> {
    if (!this.isMine || !this.farm) return;
    const { session } = this;
    const ready = farms.readyPlots(this.farm, Date.now());
    if (ready.length === 0) return this.tell("Chưa có ô đất nào để thu hoạch.");
    await this.act(async (farm) => {
      let now = farm;
      for (const place of ready) {
        if (!this.box) return now;
        now = await farms.harvest(session, now, place);
        if (this.farm?.owner === now.owner) this.farm = now;
        this.draw();
        await new Promise((done) => { setTimeout(done, NEXT_PLOT); });
      }
      return now;
    }, "Chưa thu hoạch được hết.");
  }

  private card({ name, level, exp, face: own }: Farm, isOwn: boolean): HTMLElement {
    const { self } = this.session;
    const { level: size, most, price } = farms.standingOf(exp);
    const bar = at(Object.assign(make("progress"), { max: most, value: Math.min(exp, most), title: `Kinh nghiệm trang viên: ${exp}/${most}`, ariaLabel: "Kinh nghiệm trang viên" }), 60, 49, 122, 6);
    /** At home the own card shows the strength for planting, on a visit the one for taking. */
    const strength = line(!isOwn ? "Lực h.động:--/--" : this.isMine ? `Năng Lượng:${numberOf(self, "actpoint")}/${numberOf(self, "maxActpoint")}` : `Lực h.động:${numberOf(self, "movePnt")}/${numberOf(self, "maxMovePnt")}`, [60, 33, 125, 16]);
    if (isOwn && !this.isMine) strength.title = "Đẳng cấp nhân vật càng cao, lực hành động càng cao.\nMỗi ngày lực hành động sẽ tự làm mới thành 0";
    const face = isOwn ? String(self.iconCode ?? "") : own;
    const raise = isOwn && price !== undefined && this.isMine
      ? [press("Up", [198, 0, 46, 22], "plain", () => askBox(this.ui, "Thăng cấp trang viên", `Để thăng cấp trang viên cần tốn ${number.format(price)} bạc, xác nhận có thăng cấp không?`, () => void this.act((farm) => farms.raise(this.session, farm), "Chưa thăng cấp được trang viên.")))] : [];
    return at(make("section", "farm-card", at(Object.assign(make("img"), { src: faceOf(face) ?? "/art/farm/head.jpg", alt: "" }), 5, 5, 49, 47), at(make("i", "farm-facts"), 60, 20, 127, 37),
      line(`Lv:${level > 0 ? level : "--"}`, [60, 1, 45, 18], { align: "center" }), line(name, [101, 1, 86, 18], { align: "center" }), line(`Cấp độ trang viên:${size}`, [60, 18, 125, 16]), strength, bar, ...raise), 0, isOwn ? 0 : 61, 250, 57);
  }
  private tool(picture: string, name: string, left: number, press: (() => void) | undefined, isHeld = false): HTMLButtonElement {
    const element = at(make("button", "farm-tool", Object.assign(make("img"), { src: `/art/farm/${picture}.svg`, alt: "", width: 58, height: 59 })), left, 0, 58, 59);
    Object.assign(element, { type: "button", ariaLabel: name, title: name, ariaPressed: String(isHeld), disabled: !press });
    if (press) element.addEventListener("click", press);
    return element;
  }
  private drawTools(): void {
    const { hand, isMine } = this;
    const hold = (next: Hand): void => { this.hand = this.hand === next ? undefined : next; this.draw(); };
    const mine = (press: () => void): (() => void) | undefined => (isMine ? press : undefined);
    const seed = typeof hand === "object" ? hand : undefined;
    const plant = this.tool("plant", "Nuôi trồng", 10, mine(() => this.openShop()), seed !== undefined);
    if (seed) plant.append(portraitOf(seed));
    this.tools.replaceChildren(plant, this.tool("reap", "Thu hoạch", 66, () => hold("reap"), hand === "reap"), this.tool("all", "Nhận toàn bộ", 123, mine(() => void this.harvestAll())),
      this.tool("clear", "Làm đất", 181, mine(() => hold("clear")), hand === "clear"), this.tool("events", "Sự kiện trang viên", 239, () => void this.openRaids()));
    const guard = this.tool("guard", "Canh giữ", 200, () => this.setGuards());
    const doors = [this.tool("manor", "Trang viên của tôi", 0, () => this.visit(this.session.me)), this.tool("shop", "Cửa hàng", 66, mine(() => this.openShop())), this.tool("store", "Nhà kho", 132, () => void this.openStore()), guard];
    (["manor", "shop", "store", "guard"] as const).forEach((name, index) => { doors[index]!.dataset.door = name; });
    (this.tools.lastElementChild as HTMLElement).dataset.door = "raids";
    this.doors.replaceChildren(...doors);
  }
  /** The same pets stand for their owner in a duel against a raider. */
  private setGuards(): void {
    if (this.session.pets.size === 0) return showBox(this.ui, NAME, "Bạn không có pet, không thể thiết lập pet bảo vệ trang viên. Hãy mau đi bắt 1 con về nuôi đi nhé!");
    this.teams.open(defenceTeam(this.session, false));
  }
  /** The friends at the right, with the tab that pushes them out of sight. */
  private side(): HTMLElement {
    const hide = at(make("button", "farm-hide"), 0, 96, 22, 78);
    const board = make("div", "farm-board", hide, this.people);
    const set = (isAway: boolean): void => {
      board.classList.toggle("away", isAway);
      this.people.toggleAttribute("inert", isAway);
      hide.ariaExpanded = String(!isAway);
    };
    Object.assign(hide, { type: "button", ariaLabel: "Bạn bè" });
    hide.addEventListener("click", () => set(!board.classList.contains("away")));
    set(isUpright());
    return make("div", "farm-side", board);
  }

  private openShop(): void {
    if (this.small.has("shop")) return this.shut("shop");
    this.put("shop", shopWindow(this.data!, (mineral) => { this.hand = mineral; this.shut("shop"); this.draw(); this.tell(`Hãy bấm vào ô đất trống để nuôi ${mineral.name}.`); }, () => this.shut("shop")));
  }
  private async openStore(): Promise<void> {
    if (this.small.has("store")) return this.shut("store");
    const { session } = this;
    await attempt(session, this.tell, farms.readStore(session).then((store) => {
      this.store = store;
      const takeOut = (call: string, ...args: readonly number[]): void => void attempt(session, this.tell, session.ask(call, ...args), "Chưa lấy được vật phẩm này.");
      const shown = new StoreWindow(store, (place) => takeOut("getFromFarmBag", place, -1), () => takeOut("getFarmBagAll"), () => this.shut("store"));
      this.put("store", shown.box);
      this.storeWindow = shown;
    }), "Chưa mở được kho lương.");
  }
  private async openRaids(): Promise<void> {
    if (this.small.has("raids")) return this.shut("raids");
    const { session } = this;
    const shut = (): void => this.shut("raids");
    /** A saved or deleted fight changes the second page. */
    const change = (tab: number, call: string, failed: string, ...args: readonly string[]): void => void attempt(session, this.tell, session.ask(call, ...args).then(() => show(tab)), failed);
    const show = async (tab: number): Promise<void> => {
      const [raids, replays] = await Promise.all([farms.readRaids(session), farms.readReplays(session)]);
      this.put("raids", raidsWindow(raids, replays, this.data!, tab, {
        save: ({ name, fight }) => change(0, "saveReplay", "Chưa lưu được clip.", name, fight),
        play: () => this.tell("Xem lại trận đấu chưa có trong bản mới."),
        more: ({ id }, x, y) => popMenu(this.ui, x, y, [["Xóa Clip", () => change(1, "delReplay", "Chưa xóa được clip.", id)]]),
        close: shut,
      }));
    };
    await attempt(session, this.tell, show(0), "Chưa tải được sự kiện trang viên.");
  }
  private visit(owner: string): void {
    void this.act(() => farms.readFarm(this.session, owner).then((farm) => { this.farm = farm; this.hand = undefined; this.drawFriends(); if (owner !== this.session.me) this.write(`Trang viên của ${farm.name}: bấm vào tinh quái đã lớn để khiêu chiến, mỗi lần tốn ${farms.TAKE_COST} điểm hành động.`); return farm; }), "Chưa vào được trang viên này.");
  }
  private async readFriends(): Promise<void> {
    if (Date.now() - this.friendsRead < FRIENDS_AGAIN) return this.drawFriends();
    this.friendsRead = Date.now();
    await attempt(this.session, this.tell, farms.readFriends(this.session).then((friends) => { this.friends = friends; }), "Chưa tải được danh sách bạn bè.");
    this.drawFriends();
  }
  private drawFriends(): void {
    const pages = Math.max(1, Math.ceil(this.friends.length / FRIENDS_ON_PAGE));
    this.page = Math.min(this.page, pages - 1);
    const lines = this.friends.slice(this.page * FRIENDS_ON_PAGE, (this.page + 1) * FRIENDS_ON_PAGE).map(({ id, name, level, canTake }, index) => {
      const row = at(make("button", canTake ? "farm-friend take" : "farm-friend"), 7, 12 + 22 * index, 128, 18);
      fill(row, name, 100);
      Object.assign(row, { type: "button", title: `${name}, cấp ${level}${canTake ? ", có thể khiêu chiến" : ""}`, ariaCurrent: String(id === this.farm?.owner) });
      row.addEventListener("click", () => this.visit(id));
      return row;
    });
    const turn = (name: string, className: string, left: number, step: number): HTMLElement => {
      const element = at(make("button", className), left, 245, 13, 14);
      Object.assign(element, { type: "button", ariaLabel: name, disabled: this.page + step < 0 || this.page + step >= pages });
      element.addEventListener("click", () => { this.page += step; this.drawFriends(); });
      return element;
    };
    const again = at(make("button", "farm-again"), 121, 239, 19, 21);
    Object.assign(again, { type: "button", ariaLabel: "Tải lại danh sách bạn bè", title: "Tải lại danh sách bạn bè" });
    again.addEventListener("click", () => { void this.readFriends(); });
    const count = at(make("output", "", `${this.page + 1}/${pages}`), 28, 244, 50, 16);
    this.people.replaceChildren(...(lines.length > 0 ? lines : [line("Chưa có bạn bè nào.", [7, 12, 136, 18])]), turn("Trang trước", "farm-prev", 10, -1), count, turn("Trang sau", "farm-next", 83, 1), again);
  }
}
let reading: Promise<FarmData> | undefined;
function readData(): Promise<FarmData> {
  reading ??= fetch("/art/data/farm.json").then((answer) => {
    if (!answer.ok) throw new Error("Chưa tải được dữ liệu. Hãy thử lại.");
    return answer.json() as Promise<FarmData>;
  }).catch((error: unknown) => { reading = undefined; throw error; });
  return reading;
}
