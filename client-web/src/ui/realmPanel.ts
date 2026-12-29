/** "Mạo Hiểm Bí Cảnh" in the places of the original (SecretTreasureHuntPanel): the whole screen is a board, with dice below and ranks at the left. */
import "./realmPanel.css";
import { numberOf } from "../game/hero.ts";
import { FIGHT, isChest, lineAbout, LUCKY, PLAIN, SecretRealm, START_AGAIN, TRAPPED, WON, LOST, type RealmData, type Stop } from "../game/secretRealm.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number, realmData } from "./data.ts";
import { make } from "./dom.ts";
import { line } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { Figure, FOOT } from "./figure.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at } from "./original.ts";
import { RealmAuto } from "./realmAuto.ts";
import { askMany, askOneMore, tellEnd } from "./realmBoxes.ts";
import { RealmSide } from "./realmSide.ts";

const NAME = "Mạo Hiểm Bí Cảnh";
/** The die rolls for so long before the walker goes, and each step takes its time. */
const [WIDTH, HEIGHT, STEP, ROLL, SECOND] = [1500, 877, 200, 1200, 1000];
const [ONE, WALKER] = [{ width: 180, height: 180 }, { width: 160, height: 170 }] as const;
/** The words about each trap. */
const TRAP_WORDS: Readonly<Record<number, number>> = { 14: 25, 15: 26, 16: 28, 17: 27 };
/** The words about each stop: a portal, money, experience, a spring. */
const STOP_WORDS: Readonly<Record<number, number>> = { 9: 23, 10: 19, 12: 18, 13: 24 };
const [BUSY, HELD, NO_ANSWER, AUTO] = [7, 11, "Chưa lắc được xí ngầu.", 16];
const LUCKY_BUSY = "Kết thúc lượt này mới mở lượt sau!";
const GOLD = { color: "#ffff00" };
const rest = (time: number): Promise<void> => new Promise((done) => { setTimeout(done, time); });
const picture = (name: string, className = ""): HTMLImageElement => Object.assign(make("img", className), { src: `/art/icons/${name}`, alt: "" });

export class RealmPanel {
  private box: HTMLElement | undefined;
  private data: RealmData | undefined;
  private side: RealmSide | undefined;
  private isSideOpen = false;
  private isChoosing = false;
  private isMoving = false;
  /** The last chest is open: the dice rest until one starts again. */
  private isOver = false;
  private place = 1;
  private ticking: ReturnType<typeof setInterval> | undefined;
  private readonly realm: SecretRealm;
  private readonly auto: RealmAuto;
  private readonly land = make("div", "realm-land");
  private readonly things = make("div");
  private readonly tools = make("div", "realm-tools");
  private readonly die = make("i", "realm-roll");
  private readonly figures = new Map<number, HTMLElement>();
  private readonly me = new Figure(WALKER.width, WALKER.height, 1);

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    const realm = this.realm = new SecretRealm(session);
    this.auto = new RealmAuto(realm, ui, () => this.data?.words ?? [], tell);
    realm.changed = () => { if (this.box) this.draw(); };
    realm.noted = (index) => { if (this.data?.words[index]) tell(this.data.words[index]!); };
    realm.stopped = (stop) => void this.stopped(stop);
    realm.held = (hold) => { if (this.box) this.trapped(hold); };
    realm.thrown = (steps) => void this.move(steps);
    realm.priced = (what, gold) => { if (this.box) (what === "rescue" ? askBox(ui, NAME, `Dùng ${gold} Vàng để giải trừ buff?`, () => realm.payRescue()) : askBox(ui, NAME, `Xác nhận dùng ${gold} vàng để hoàn thành nhanh?`, () => realm.payHurry())); };
    realm.called = (name, id) => askBox(ui, NAME, `${name} xin bạn giúp giải trừ buff`, () => realm.answerCall(id, true), () => realm.answerCall(id, false));
    realm.rescued = () => tell("Bạn đã được giải trừ buff");
    addEventListener("resize", () => { if (this.box) this.look(); });
    addEventListener("keydown", ({ key }) => { if (key === "Escape" && this.box && !document.querySelector(".question")) this.close(); });
  }
  private words(index: number): string { return this.data?.words[index] ?? ""; }

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    const [data, isFree] = await Promise.all([realmData(), this.realm.mayEnter()]);
    if (!isFree) return this.tell("Trạng thái nhóm không thể vào");
    if (this.box) return;
    this.data = data;
    this.side ??= new RealmSide(this.realm, data, this.tell);
    this.realm.walk = undefined;
    const walker = make("div", "realm-walker", this.me.view);
    this.land.replaceChildren(picture(data.ground), this.things, walker);
    this.figures.clear();
    this.things.replaceChildren();
    this.die.hidden = true;
    this.box = make("section", "original realm", this.land, this.die, this.tools);
    Object.assign(this.box, { role: "dialog", ariaLabel: NAME, tabIndex: -1 });
    this.ui.append(this.box);
    this.box.focus({ preventScroll: true });
    this.ticking = setInterval(() => this.tick(), SECOND);
    this.stand(1);
    this.read();
  }
  private read(): void { this.isOver = false; this.realm.read(); }
  private close(): void {
    clearInterval(this.ticking);
    this.auto.close();
    this.box?.remove();
    [this.box, this.isMoving, this.isChoosing, this.isSideOpen] = [undefined, false, false, false];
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
    const { x, y, dir = 0 } = this.data!.places[place - 1]!;
    const walker = this.land.querySelector<HTMLElement>(".realm-walker");
    if (walker) at(walker, x - WALKER.width / 2, y - WALKER.height * FOOT);
    this.me.show(String(this.session.self.resCode ?? ""), numberOf(this.session.self, "colorCode"), { dir });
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
      /** Only the middle answers to the mouse, so that figures side by side do not hide each other. */
      const one = at(make("div", "realm-one", figure.view, hint(make("i"), tip)), x - ONE.width / 2, y - ONE.height * FOOT);
      one.style.zIndex = String(Math.round(y));
      this.figures.set(place, one);
      this.things.append(one);
    });
    this.drawTools();
    this.auto.draw();
  }
  private drawTools(): void {
    const walk = this.realm.walk!;
    const { faces, tray } = this.data!;
    const button = (className: string, name: string, done: () => void, isOff = false): HTMLButtonElement => {
      const element = Object.assign(make("button", className), { type: "button", ariaLabel: name, disabled: isOff } as const);
      element.addEventListener("click", done);
      return element;
    };
    const count = (words: string, left: number, wide: number, die: number): readonly HTMLElement[] => [line(words, [left, 126, 73, 18], GOLD), line(String(die === PLAIN ? walk.plain : walk.lucky), [left + wide, 126, 40, 18], GOLD), at(button("add-button", `Mua ${words.replace("：", "")}`, () => this.buyMany(die)), left + 105, 126, 18, 18)];
    const dice = make("div", "realm-dice",
      at(button("realm-die plain", "Đổ xí ngầu", () => this.go(PLAIN), this.isOver), 10, 10, 123, 108), at(button("realm-die lucky", "Xí ngầu may mắn", () => this.go(LUCKY), this.isOver), 183, 10, 123, 108), at(button("realm-die auto", "Tự động tầm bảo", () => this.walkAlone(), this.isOver), 356, 10, 123, 108),
      ...count("Xí Ngầu：", 10, 65, PLAIN), ...count("XN May Mắn：", 183, 73, LUCKY));
    const choice = at(make("div", "realm-tray", picture(tray), ...faces.map((face, index) => { const one = button("realm-face", `Đi ${index + 1} bước`, () => { this.isChoosing = false; void this.throw(LUCKY, index + 1); }); one.append(picture(face)); return at(one, 16 + index * 67, 13, 52, 52); })), 35, -86, 421, 97);
    if (this.isChoosing) dice.append(choice);
    const fold = at(button("fold", this.isSideOpen ? "Ẩn bảng xếp hạng" : "Hiện bảng xếp hạng", () => { this.isSideOpen = !this.isSideOpen; if (this.isSideOpen) this.side!.open(); this.draw(); }), 13, 178, 11, 131);
    fold.ariaExpanded = String(this.isSideOpen);
    this.side!.draw();
    this.tools.replaceChildren(dice, ...(this.isSideOpen ? [this.side!.view] : []), fold, button("realm-exit", "Thoát", () => this.close()));
  }
  /** Why the walker may not go now. */
  private refusal(die = PLAIN): string | undefined {
    const walk = this.realm.walk;
    return !walk ? this.words(BUSY) : walk.isAuto ? this.words(AUTO) : walk.hold ? this.words(HELD) : this.isMoving ? (die === PLAIN ? this.words(BUSY) : LUCKY_BUSY) : undefined;
  }
  private walkAlone(): void {
    const { walk } = this.realm;
    if (walk?.hold && !walk.isAuto) return this.tell(this.words(HELD));
    this.auto.toggle();
  }
  private go(die: number): void {
    if (die === LUCKY && this.isChoosing) { this.isChoosing = false; return this.draw(); }
    const [refusal, walk] = [this.refusal(die), this.realm.walk!];
    if (refusal) return this.tell(refusal);
    if ((die === PLAIN ? walk.plain : walk.lucky) > 0) {
      if (die === PLAIN) return void this.throw(PLAIN);
      this.isChoosing = true;
      return this.draw();
    }
    if (walk.quiet[die - 1]) return this.realm.buy(die, 1);
    askOneMore(this.ui, this.data!.words, this.words(die === PLAIN ? 4 : 5), this.realm, die);
  }
  /** First the answer of the server, then the die rolls, then the walker goes. */
  private async throw(die: number, face = 0): Promise<void> {
    const refusal = this.refusal(die);
    if (refusal) return this.tell(refusal);
    this.isMoving = true;
    this.draw();
    let steps = 0;
    await attempt(this.session, this.tell, this.realm.throw(die, face).then((all) => { steps = all; }), NO_ANSWER);
    if (steps < 1 || steps > this.data!.faces.length) { this.isMoving = false; return; }
    this.die.style.setProperty("--face", String(steps));
    this.die.hidden = false;
    await rest(ROLL);
    await this.move(steps);
  }
  private async move(steps: number): Promise<void> {
    if (!this.box || steps < 1) return;
    this.isMoving = true;
    const from = this.realm.walk!.at;
    for (let step = 1; step <= steps && this.box; step += 1) {
      this.stand(Math.min(this.data!.places.length, from + step));
      await rest(STEP);
    }
    this.isMoving = false;
    this.die.hidden = true;
    this.realm.arrive(steps);
    if (this.box) this.draw();
  }
  private trapped(hold: number): void {
    const words = this.words(TRAP_WORDS[hold] ?? -1);
    if (!words) return;
    this.tell(words);
    if (this.realm.walk?.isAuto) this.realm.note(TRAPPED);
  }
  private async stopped(stop: Stop): Promise<void> {
    if (!this.box) return;
    const { kind, value } = stop;
    const isAuto = this.realm.walk?.isAuto;
    if (isChest(kind)) {
      const { item } = await see(sampleOf({ equipment: false, template: value, count: 1, bound: true }));
      if (isAuto) return this.realm.note(lineAbout(stop, item.name, item.quality));
      if (kind !== START_AGAIN) return this.tell(`${this.words(17)}${item.name}`);
      this.isOver = true;
      this.drawTools();
      return tellEnd(this.ui, this.data!.words, item, () => this.read(), () => this.close());
    }
    if (isAuto) { const told = lineAbout(stop); if (told) this.realm.note(told); return; }
    if (kind === FIGHT) { this.tell(value === 0 ? LOST : WON); return this.read(); }
    const words = this.words(STOP_WORDS[kind] ?? -1).replace("{num}", number.format(value));
    if (words) this.tell(words);
  }
  private buyMany(die: number): void {
    const walk = this.realm.walk!;
    if (walk.hold || walk.isAuto) return this.tell(this.words(walk.hold ? HELD : AUTO));
    askMany(this.ui, this.data!.words, this.realm, die, this.tell);
  }
}
