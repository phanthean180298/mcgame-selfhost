/** "Mạo Hiểm Bí Cảnh" in the places of the original (SecretTreasureHuntPanel): the whole screen is a board, with dice below and ranks at the left. */
import "./realmPanel.css";
import { numberOf } from "../game/hero.ts";
import { FIGHT, LUCKY, MOST_BOUGHT, PLAIN, PRICES, SecretRealm, START_AGAIN, type RealmData, type RankRow, type Stop } from "../game/secretRealm.ts";
import type { Session } from "../game/session.ts";
import { clock } from "../game/stars.ts";
import { askBox, askChoice, attempt } from "./ask.ts";
import { number, realmData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, stepper, tabsAt } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { Figure, FOOT } from "./figure.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { RealmAuto } from "./realmAuto.ts";
import { table, tabRow } from "./tables.ts";

const NAME = "Mạo Hiểm Bí Cảnh";
const [WIDTH, HEIGHT, STEP, ROLL, SECOND, CALL_AGAIN] = [1500, 877, 250, 900, 1000, 60_000];
const [ONE, WALKER] = [{ width: 90, height: 100 }, { width: 110, height: 130 }] as const;
const HOLD_WORDS: Readonly<Record<number, number>> = { 1: 21, 14: 25, 15: 26, 16: 28, 17: 27 };
const CHESTS: Readonly<Record<number, string>> = { 4: "Bảo rương nhỏ", 5: "Bảo rương trung", 6: "Bảo rương lớn" };
const rest = (time: number): Promise<void> => new Promise((done) => { setTimeout(done, time); });

export class RealmPanel {
  private box: HTMLElement | undefined;
  private data: RealmData | undefined;
  private tab = 0;
  private isSideOpen = false;
  private isChoosing = false;
  private isMoving = false;
  private place = 1;
  private face = 0;
  private ticking: ReturnType<typeof setInterval> | undefined;
  private readonly calls = new Map<number, number>();
  private readonly realm: SecretRealm;
  private readonly auto: RealmAuto;
  private readonly land = make("div", "realm-land");
  private readonly things = make("div");
  private readonly tools = make("div", "realm-tools");
  private readonly figures = new Map<number, HTMLElement>();
  private readonly me = new Figure(WALKER.width, WALKER.height);

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    const realm = this.realm = new SecretRealm(session);
    this.auto = new RealmAuto(realm, ui, tell);
    realm.changed = () => { if (this.box) this.draw(); };
    realm.noted = (index) => { if (this.data?.words[index]) tell(this.data.words[index]!); };
    realm.stopped = (stop) => void this.stopped(stop);
    realm.held = (hold) => { if (this.box) this.say(this.words(HOLD_WORDS[hold] ?? 21)); };
    realm.thrown = (steps) => void this.move(steps);
    realm.priced = (what, gold) => { if (this.box) (what === "rescue" ? askBox(ui, NAME, `Dùng ${gold} Vàng để giải trừ buff?`, "Mở khóa", () => realm.payRescue()) : askBox(ui, NAME, `Dùng ${gold} Vàng để đi ngay?`, "Nhanh", () => realm.payHurry())); };
    realm.called = (name, id) => askBox(ui, NAME, `${name} xin bạn giúp giải trừ buff`, "Đồng ý", () => realm.answerCall(id, true), () => realm.answerCall(id, false));
    realm.rescued = () => tell("Bạn đã được giải trừ buff");
    addEventListener("resize", () => { if (this.box) this.look(); });
    addEventListener("keydown", ({ key }) => { if (key === "Escape" && this.box && !document.querySelector(".question")) this.close(); });
  }
  private words(index: number): string { return this.data?.words[index] ?? ""; }
  private say(words: string): void { if (this.realm.walk?.isAuto) this.realm.note(words); else this.tell(words); }

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    const [data, isFree] = await Promise.all([realmData(), this.realm.mayEnter()]);
    if (!isFree) return this.tell("Trạng thái nhóm không thể vào");
    if (this.box) return;
    this.data = data;
    this.realm.walk = undefined;
    const walker = make("div", "realm-walker", this.me.view);
    this.land.replaceChildren(Object.assign(make("img"), { src: `/art/icons/${data.ground}`, alt: "" }), this.things, walker);
    this.figures.clear();
    this.things.replaceChildren();
    this.box = make("section", "original realm", this.land, this.tools);
    Object.assign(this.box, { role: "dialog", ariaLabel: NAME, tabIndex: -1 });
    this.me.show(String(this.session.self.resCode ?? ""), numberOf(this.session.self, "colorCode"));
    this.ui.append(this.box);
    this.box.focus({ preventScroll: true });
    this.ticking = setInterval(() => this.tick(), SECOND);
    this.stand(1);
    this.realm.read();
  }
  private close(): void {
    clearInterval(this.ticking);
    this.auto.close();
    this.box?.remove();
    [this.box, this.isMoving, this.isChoosing] = [undefined, false, false];
  }
  private tick(): void {
    const { realm } = this;
    this.auto.draw();
    if (realm.walk?.isAuto && realm.nextAt > 0 && Date.now() >= realm.nextAt && !this.isMoving) realm.nextAuto();
  }
  /** The walker stays in the middle, but the board never leaves the screen. */
  private look(): void {
    const { x, y } = this.data!.places[this.place - 1]!;
    const zoom = Math.max(1, innerWidth / WIDTH, innerHeight / HEIGHT);
    const shift = (spot: number, all: number, screen: number): number => Math.min(0, Math.max(screen - all * zoom, screen / 2 - spot * zoom));
    this.land.style.transform = `translate(${shift(x, WIDTH, innerWidth)}px, ${shift(y, HEIGHT, innerHeight)}px) scale(${zoom})`;
  }
  private stand(place: number): void {
    this.place = place;
    const { x, y } = this.data!.places[place - 1]!;
    const walker = this.land.querySelector<HTMLElement>(".realm-walker");
    if (walker) at(walker, x - WALKER.width / 2, y - WALKER.height * FOOT);
    this.look();
  }
  private draw(): void {
    const { walk } = this.realm;
    if (!walk || !this.data) return;
    if (!this.isMoving) this.stand(walk.at);
    this.data.places.forEach(({ x, y, look, tip }, index) => {
      const [place, before] = [index + 1, this.figures.get(index + 1)];
      const isHere = look !== "" && !walk.gone.has(place);
      if (!isHere) { before?.remove(); this.figures.delete(place); return; }
      if (before) return;
      const figure = new Figure(ONE.width, ONE.height, 1);
      figure.show(look, 0);
      const one = hint(at(make("div", "realm-one", figure.view), x - ONE.width / 2, y - ONE.height * FOOT), () => make("p", "crystal-rules", tip));
      one.style.zIndex = String(Math.round(y));
      one.style.position = "absolute";
      this.figures.set(place, one);
      this.things.append(one);
    });
    this.drawTools();
    this.auto.draw();
  }
  private drawTools(): void {
    const walk = this.realm.walk!;
    const { faces, tray } = this.data!;
    const picture = (name: string, className = ""): HTMLImageElement => Object.assign(make("img", className), { src: `/art/icons/${name}`, alt: "" });
    const die = (words: string, face: number, left: number, done: () => void): HTMLElement => { const one = at(make("button", "realm-die", picture(faces[face]!), words), left, 0, 123, 108); one.type = "button"; one.addEventListener("click", done); return one; };
    const count = (words: string, left: number, kind: number): readonly HTMLElement[] => [at(make("span", "realm-count", words), left, 116), press("+", [left + 128, 116, 24, 22], "main", () => this.buyMany(kind))];
    const dice = make("div", "realm-dice", die("Xí Ngầu", 0, 10, () => this.go(PLAIN)), die("XN May Mắn", 5, 183, () => this.go(LUCKY)), die("Tự động", 2, 356, () => { if (walk.hold && !walk.isAuto) this.tell(this.words(11)); else { this.auto.toggle(); } }),
      ...count(`Xí Ngầu: ${walk.plain}`, 10, PLAIN), ...count(`XN May Mắn: ${walk.lucky}`, 183, LUCKY));
    const choice = make("div", "realm-tray", picture(tray), ...faces.map((face, index) => { const one = at(make("button", "realm-face", picture(face)), 16 + index * 67, 13, 52, 52); Object.assign(one, { type: "button", ariaLabel: `Đi ${index + 1} bước` }); one.addEventListener("click", () => { this.isChoosing = false; void this.throw(LUCKY, index + 1); }); return one; }));
    const fold = press(this.isSideOpen ? "Ẩn" : walk.hold ? "Giải trừ buff" : "Xếp hạng", [0, 0, 104, 24], "main", () => { this.isSideOpen = !this.isSideOpen; if (this.isSideOpen) this.show(walk.hold ? 2 : this.tab); this.draw(); });
    fold.classList.add("realm-fold");
    fold.style.left = fold.style.top = "";
    const exit = press("Thoát", [0, 0, 72, 28], "main", () => this.close());
    exit.classList.add("realm-exit");
    exit.style.left = exit.style.top = "";
    this.tools.replaceChildren(dice, ...(this.isChoosing ? [choice] : []), ...(this.face > 0 ? [picture(faces[this.face - 1]!, `realm-thrown${this.isMoving ? "" : " rolling"}`)] : []), fold, exit, ...(this.isSideOpen ? [this.side()] : []));
  }
  private show(tab: number): void { this.tab = tab; if (tab === 2) this.realm.readFriends(); else this.realm.readRanks(); }
  private side(): HTMLElement {
    const { realm } = this;
    const row = tabRow(NAME, ["Xếp hạng điểm", "Xếp hạng Tốc", "Cầu viện"].map((name) => ({ name })), (index) => { this.show(index); this.draw(); });
    [...row.querySelectorAll("button")].forEach((one, index) => { one.ariaSelected = String(index === this.tab); });
    const ranks = (rows: readonly RankRow[], column: string, words: (value: number) => string): HTMLElement => table(["XH", "Char", column], rows.map((one) => make("tr", "", ...[String(one.rank), one.name, words(one.value)].map((text) => make("td", "", text)))));
    const friends = (): HTMLElement => table(["Char", ""], realm.friends.map(({ id, name }) => { const call = press("Cầu viện", [0, 0, 70, 20], "plain", () => this.call(id)); call.style.position = "static"; return make("tr", "", make("td", "", name), make("td", "", call)); }));
    const body = this.tab === 0 ? ranks(realm.scores, "Điểm", (value) => number.format(value)) : this.tab === 1 ? ranks(realm.speeds, "Thời gian", clock) : friends();
    const hold = realm.walk!.hold;
    const badge = this.data!.holds[hold];
    return make("aside", "realm-side", at(make("div", "well"), 0, 0, 300, 460), tabsAt(row, 10, 12, [74, 74, 60]), press("Làm mới", [224, 12, 64, 22], "plain", () => this.show(this.tab)), at(make("div", "realm-list scroll", body), 14, 44, 272, 300),
      ...(hold ? [...(badge ? [at(Object.assign(make("img"), { src: `/art/icons/${badge}`, alt: "" }), 14, 354, 32, 32)] : []),
        at(make("p", "", hold === 1 ? "Chiến bại, trị thương tại chỗ 2p, có thể dùng Vàng để giải trừ các buff" : "Trúng phải buff bất động trong 5 phút, có thể cầu cứu bạn bè giúp đỡ hoặc dùng vàng để giải trừ"), 56, 354, 228, 64), press("Mở khóa vàng", [100, 426, 104, 24], "main", () => realm.askRescue())] : []));
  }
  private call(id: number): void {
    if (!this.realm.walk?.hold) return this.tell("Không dính buff, không cần giải cứu");
    if (Date.now() - (this.calls.get(id) ?? 0) < CALL_AGAIN) return this.tell("Bạn đã cầu cứu bạn bè, vài giây sau hãy thử lại");
    this.calls.set(id, Date.now());
    this.realm.callFriend(id);
  }
  /** Why the walker may not go now. */
  private refusal(): string | undefined {
    const walk = this.realm.walk;
    return !walk ? this.words(7) : walk.isAuto ? this.words(16) : walk.hold ? this.words(11) : this.isMoving || this.face > 0 ? this.words(7) : undefined;
  }
  private go(die: number): void {
    const [refusal, walk] = [this.refusal(), this.realm.walk!];
    if (refusal) return this.tell(refusal);
    if (die === LUCKY && this.isChoosing) { this.isChoosing = false; return this.draw(); }
    if ((die === PLAIN ? walk.plain : walk.lucky) > 0) {
      if (die === PLAIN) return void this.throw(PLAIN);
      this.isChoosing = true;
      return this.draw();
    }
    if (walk.quiet[die - 1]) return this.realm.buy(die, 1);
    askChoice(this.ui, NAME, this.words(die === PLAIN ? 4 : 5), [["Mua", () => this.realm.buy(die, 1)], ["Mua, không nhắc lại", () => { this.realm.setQuiet(die, true); this.realm.buy(die, 1); }]]);
  }
  private async throw(die: number, face = 0): Promise<void> {
    if (this.refusal()) return;
    [this.face, this.isChoosing] = [1, false];
    this.draw();
    const turning = setInterval(() => { this.face = (this.face % 6) + 1; this.drawTools(); }, 100);
    let steps = 0;
    await attempt(this.session, this.tell, Promise.all([this.realm.throw(die, face), rest(ROLL)]).then(([all]) => { steps = all; }), "Chưa lắc được xí ngầu.");
    clearInterval(turning);
    this.face = steps;
    if (steps > 0) return this.move(steps);
    this.draw();
  }
  private async move(steps: number): Promise<void> {
    if (!this.box || steps < 1) return;
    [this.isMoving, this.face] = [true, steps];
    this.drawTools();
    const from = this.realm.walk!.at;
    for (let step = 1; step <= steps && this.box; step += 1) {
      this.stand(Math.min(this.data!.places.length, from + step));
      await rest(STEP);
    }
    [this.isMoving, this.face] = [false, 0];
    this.realm.arrive(steps);
    if (this.box) this.draw();
  }
  private async stopped({ kind, value }: Stop): Promise<void> {
    if (!this.box) return;
    const chest = CHESTS[kind];
    if (chest) {
      const { item } = await see(sampleOf({ equipment: false, template: value, count: 1, bound: true }));
      this.say(this.realm.walk?.isAuto ? `Bạn đã mở ${chest} nhận: ${item.name}` : `${this.words(17)}${item.name}`);
      if (kind === START_AGAIN && !this.realm.walk?.isAuto) askChoice(this.ui, NAME, `${this.words(8)}: ${item.name}`, [["Chiến lại", () => this.realm.read()], ["Thoát", () => this.close()]]);
      return;
    }
    const words: Readonly<Record<number, string>> = { 7: this.words(value === 1 ? 20 : 21), 9: this.words(23), 10: this.words(19).replace("{num}", number.format(value)), 12: this.words(18).replace("{num}", number.format(value)), 13: this.words(24), 3: this.realm.walk?.isAuto ? "Chuyện gì cũng có thể xảy ra" : "" };
    if (words[kind]) this.say(words[kind]!);
    if (kind === FIGHT) this.realm.read();
  }
  private buyMany(die: number): void {
    const walk = this.realm.walk!;
    if (walk.hold || walk.isAuto) return this.tell(this.words(walk.isAuto ? 16 : 11));
    const left = MOST_BOUGHT - walk.bought;
    let count = Math.min(1, left);
    const close = (): void => dropWindow(box);
    const total = line("", [35, 74, 230, 20], { align: "center", color: "#ffff00" });
    const price = (): void => { total.textContent = `${number.format(count * PRICES[die]!)} vàng`; };
    const box: HTMLElement = originalWindow(die === PLAIN ? "Mua Xí Ngầu" : "Mua XN May Mắn", { width: 300, height: 140 }, close, line(this.words(1), [20, 44, 120, 20]), stepper([145, 40, 70, 26], this.words(1), count, left, (value) => { count = value; price(); }), line(`Còn: ${left}`, [224, 44, 66, 20]), total,
      press("Mua", [110, 102, 80, 24], "main", () => { if (count < 1) return this.tell(this.words(3)); close(); this.realm.buy(die, count); }));
    price();
    showWindow(this.ui, box);
  }
}
