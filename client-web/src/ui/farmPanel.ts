/** The manor in the places of the original: sixteen plots on the land, tools below, friends at the right. A tool is taken in hand first, then every press on a plot uses it. */
import "./farmPanel.css";
import * as farms from "../game/farm.ts";
import type { Farm, FarmData, Friend, Mineral, Store } from "../game/farm.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { portraitOf, raidsWindow, shopWindow, StoreWindow } from "./farmWindows.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright } from "./tables.ts";

/** Where the plots lie on the land of the original. */
const SPOTS = [[283, 140], [226, 172], [173, 205], [121, 236], [338, 176], [283, 208], [230, 241], [176, 271], [395, 212], [340, 244], [287, 277], [233, 308], [451, 248], [396, 280], [343, 313], [289, 343]] as const;
const LAND = { left: 10, top: 35 } as const;
type Hand = "reap" | "clear" | Mineral;
type Small = "shop" | "store" | "raids";
const LOOK_AGAIN = 10_000;
/** The original harvests one plot after the other at this pace. */
const NEXT_PLOT = 500;
const FRIENDS_AGAIN = 60_000;
const LINES = 20;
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
  private readonly people = make("div", "farm-friends scroll");
  private readonly log = make("ul", "farm-news");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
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
    [this.data, this.farm, this.hand] = [data, farm, undefined];
    const land = make("div", "farm-land", Object.assign(make("img", "farm-ground"), { src: "/art/farm/land.jpg", alt: "", width: 750, height: 460 }), this.plots);
    this.box = originalWindow("Trang viên Pháp Thuật", isUpright() ? { width: 350, height: 610 } : { width: 770, height: 510 }, () => this.close(), land, this.owner, this.log, this.tools, this.doors, this.people);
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
    this.log.prepend(make("li", "", words));
    while (this.log.children.length > LINES) this.log.lastElementChild!.remove();
  }
  /** One thing at a time, so that every answer changes the newest state. */
  private async act(asked: (farm: Farm) => Promise<Farm>, failed: string): Promise<void> {
    if (this.isBusy || !this.farm) return;
    this.isBusy = true;
    const { owner } = this.farm;
    await attempt(this.session, this.tell, asked(this.farm).then((farm) => { if (this.farm?.owner === owner) this.farm = farm; }), failed);
    this.isBusy = false;
    this.draw();
  }

  private readonly draw = (): void => {
    if (!this.box || !this.farm || !this.data) return;
    this.plots.replaceChildren(...SPOTS.map(([left, top], index) => at(this.plot(this.farm!, index + 1), left - LAND.left, top - LAND.top)));
    this.drawOwner(this.farm);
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
      if (mineral.hue) grown.style.filter = `hue-rotate(${mineral.hue}deg)`;
      press.append(grown);
      words = `${mineral.name}\nSố lượng sản xuất: ${growth!.count}/${growth!.most} ${mineral.product}\nĐã trưởng thành`;
    } else if (state === "rests") {
      press.append(picture("wait.svg"));
      words = `Thời gian trồng lần sau: ${clock.format(growth!.time)}`;
    } else if (state === "next" && this.isMine) {
      press.append(picture("build.svg"));
      words = `Ô ${place}: mở thêm đất`;
    } else if (state !== "open") words = `Ô ${place}: chưa mở`;
    press.title = words;
    press.ariaLabel = words;
    press.addEventListener("click", () => this.press(place, state));
    return press;
  }
  private press(place: number, state: farms.PlotState): void {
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
      return void this.act((farm) => farms.plant(session, farm, place, hand), "Chưa trồng được ở ô đất này.");
    }
    if (hand !== "clear") return void this.act((farm) => farms.harvest(session, farm, place), "Chưa thu hoạch được ô đất này.");
    askBox(this.ui, "Làm đất", "Xác nhận có muốn loại trừ tinh quái ở vùng đất này không (sẽ không nhận được bất kỳ thu hoạch nào)?", "Đồng ý", () => void this.act((farm) => farms.clear(session, farm, place), "Chưa dọn được ô đất này."));
  }
  private askPlot(): void {
    const price = farms.plotPrice(this.farm!);
    if (price === undefined) return this.tell("Số lượng đất đã vượt mức, cần thăng cấp trang viên mới có tăng số lượng đất.");
    askBox(this.ui, "Mở rộng", `Muốn tăng số đất cần ${number.format(price)} ngân phiếu, xác nhận có muốn tăng không?`, "Đồng ý", () => void this.act((farm) => farms.addPlot(this.session, farm), "Chưa mở được ô đất này."));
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

  private drawOwner({ name, level, exp, owner }: Farm): void {
    const { self } = this.session;
    const { level: own, most, price } = farms.standingOf(exp);
    const bar = Object.assign(make("progress"), { max: most, value: Math.min(exp, most), title: `Kinh nghiệm trang viên: ${exp}/${most}`, ariaLabel: "Kinh nghiệm trang viên" });
    const power = owner === this.session.me ? `Năng lượng: ${numberOf(self, "actpoint")}/${numberOf(self, "maxActpoint")}` : `Lực h.động: ${numberOf(self, "movePnt")}/${numberOf(self, "maxMovePnt")}`;
    const raise = price !== undefined && this.isMine
      ? [button("Up", "main", () => askBox(this.ui, "Thăng cấp trang viên", `Để thăng cấp trang viên cần tốn ${number.format(price)} ngân phiếu, xác nhận có thăng cấp không?`, "Đồng ý", () => void this.act((farm) => farms.raise(this.session, farm), "Chưa thăng cấp được trang viên.")))] : [];
    this.owner.replaceChildren(Object.assign(make("img"), { src: "/art/farm/head.jpg", alt: "", width: 47, height: 47 }), make("div", "", make("p", "", make("b", "", name), ` Lv:${level}`), make("p", "", `Cấp độ trang viên: ${own}`), make("p", "", power), bar), ...raise);
  }
  private tool(picture: string, name: string, press: () => void, isHeld = false): HTMLButtonElement {
    const element = make("button", "farm-tool", Object.assign(make("img"), { src: `/art/farm/${picture}.svg`, alt: "", width: 58, height: 59 }));
    Object.assign(element, { type: "button", ariaLabel: name, title: name, ariaPressed: String(isHeld) });
    element.addEventListener("click", press);
    return element;
  }
  private drawTools(): void {
    const { hand, isMine } = this;
    const hold = (next: Hand): void => { this.hand = this.hand === next ? undefined : next; this.draw(); };
    const seed = typeof hand === "object" ? hand : undefined;
    const plant = this.tool("plant", "Nuôi trồng", () => void this.openShop(), seed !== undefined);
    if (seed) plant.append(portraitOf(seed));
    this.tools.replaceChildren(...(isMine
      ? [plant, this.tool("reap", "Thu hoạch", () => hold("reap"), hand === "reap"), this.tool("all", "Nhận toàn bộ", () => void this.harvestAll()), this.tool("clear", "Làm đất", () => hold("clear"), hand === "clear"), this.tool("events", "Sự kiện trang viên", () => void this.openRaids())]
      : [make("p", "", `Bấm vào tinh quái đã lớn để khiêu chiến, mỗi lần tốn ${farms.TAKE_COST} điểm hành động.`)]));
    this.doors.replaceChildren(this.tool("manor", "Trang viên của tôi", () => this.visit(this.session.me)), this.tool("store", "Nhà kho", () => void this.openStore()));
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
    await attempt(this.session, this.tell, farms.readRaids(this.session).then((raids) => this.put("raids", raidsWindow(raids, this.data!, () => this.shut("raids")))), "Chưa đọc được sự kiện trang viên.");
  }
  private visit(owner: string): void {
    void this.act(() => farms.readFarm(this.session, owner).then((farm) => { this.farm = farm; this.hand = undefined; this.drawFriends(); return farm; }), "Chưa vào được trang viên này.");
  }
  private async readFriends(): Promise<void> {
    if (Date.now() - this.friendsRead < FRIENDS_AGAIN) return this.drawFriends();
    this.friendsRead = Date.now();
    await attempt(this.session, this.tell, farms.readFriends(this.session).then((friends) => { this.friends = friends; }), "Chưa tải được danh sách bạn bè.");
    this.drawFriends();
  }
  private drawFriends(): void {
    const lines = this.friends.map(({ id, name, level }) => {
      const line = make("button", "", make("b", "", name), make("span", "soft", `Cấp ${level}`));
      Object.assign(line, { type: "button", ariaCurrent: String(id === this.farm?.owner) });
      line.addEventListener("click", () => this.visit(id));
      return line;
    });
    this.people.replaceChildren(make("h3", "", "Bạn bè"), ...(lines.length > 0 ? lines : [make("p", "soft", "Chưa có bạn bè nào có trang viên.")]));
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
