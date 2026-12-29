/** "Đua Ngựa": two commands a round, over a track of three lanes, in the places of the original. */
import { dict } from "../game/battle.ts";
import { DOWN, eatenOf, FASTER, FLIGHT, GOAL, horseOf, horseSteps, isOver, JUMP, LANES, RADISH, SLOWER, UP, type Horse, type HorseStep } from "../game/fair.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { line, press, rule, told, type Look, type Spot } from "./exact.ts";
import { CYAN, drawing, FairGame, NOTE, OVER, photo, picture, PLAYED, YELLOW } from "./fairGame.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

const [CELL, MAPS, MAP_WIDTH, FRAMES] = [50, 8, 800, 9];
const [GALLOP, PER_CELL, SHORTEST, SIGN, REST] = [70, 110, 350, 900, 120];
const LANE = (lane: number): number => 13 + CELL * lane;
const COMMANDS: readonly { readonly kind: number; readonly name: string; readonly art: string; readonly icon: string; readonly spot: Spot }[] = [
  { kind: UP, name: "Lên", art: "btn_up", icon: "up", spot: [60, 391, 28, 20] }, { kind: DOWN, name: "Xuống", art: "btn_down", icon: "down", spot: [60, 439, 28, 20] },
  { kind: SLOWER, name: "Giảm tốc", art: "btn_minus", icon: "slower", spot: [40, 411, 20, 28] }, { kind: FASTER, name: "Gia tốc", art: "btn_add", icon: "faster", spot: [88, 411, 20, 28] },
  { kind: JUMP, name: "Nhảy", art: "btn_jump", icon: "jump", spot: [118, 407, 39, 41] },
];
const CENTRE: Look = { align: "center", color: CYAN };
const RESULT: Look = { ...CENTRE, size: 30 };
const wait = (time: number): Promise<void> => new Promise((done) => { setTimeout(done, time); });

export class HorseGame extends FairGame {
  private game: Horse | undefined;
  private chosen: readonly number[] = [];
  private isRunning = false;
  private gallop: ReturnType<typeof setInterval> | undefined;
  private readonly horse = picture(drawing("horse-1"), "Ngựa", "fair-horse");
  private readonly bubble = make("div", "fair-speed");
  private readonly sign = picture(drawing("mc_stone"), "", "fair-sign");
  private readonly road = make("div", "fair-road");
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) {
    super("Đua Ngựa", { width: 700, height: 500 }, session, ui, tell);
    this.hear("onHorseRaceGo", (news) => void this.run(news));
  }
  protected begin(): void { [this.chosen, this.isRunning] = [[], false]; this.load(); }
  protected override stop(): void { clearInterval(this.gallop); }
  private load(): void {
    this.ask(async () => {
      this.game = horseOf(await this.session.ask("summerGameHorseRace"));
      this.lay();
      this.stand();
      if (this.game.isPaid) this.notice(PLAYED);
    });
  }
  /** The road with all that lies on it, without the carrots that were eaten. */
  private lay(): void {
    const { game } = this;
    const lanes = game && this.data.tracks[game.track - 1];
    if (!lanes) return;
    this.road.replaceChildren(...Array.from({ length: MAPS }, (_, index) => at(picture(drawing(`map${index + 1}`)), index * MAP_WIDTH, 0, MAP_WIDTH, 220)),
      ...lanes.flatMap((lane, index) => Object.entries(lane).filter(([cell, thing]) => thing !== RADISH || !game.eaten[index]?.has(Number(cell))).map(([cell, thing]) => at(picture(drawing(`item${thing}`)), CELL * (Number(cell) - 1) + 150, CELL * index + 70, CELL, CELL))));
  }
  private stand(time = 0): void {
    const { game } = this;
    if (!game) return;
    for (const { style } of [this.road, this.horse, this.bubble]) style.transitionDuration = `${time}ms`;
    this.road.style.transform = `translateX(${-CELL * game.cell}px)`;
    this.horse.style.transform = `translateY(${LANE(game.lane)}px)`;
    this.bubble.style.transform = `translateY(${LANE(game.lane) - 10}px)`;
    this.sign.style.transform = `translateY(${LANE(game.lane) - 10}px)`;
    this.bubble.textContent = String(game.speed);
  }
  private pick(kind: number): void {
    if (this.game?.isOver) return this.tell(OVER);
    if (this.isRunning || this.chosen.length >= 2) return;
    if (this.chosen.length === 0 && this.game?.lane === 1 && kind === UP) return this.tell("Đã vượt qua!");
    if (this.chosen.length === 0 && this.game?.lane === LANES && kind === DOWN) return this.tell("Đã đến cuối đường!");
    this.chosen = [...this.chosen, kind];
    this.draw();
  }
  private start(): void {
    if (!this.game || this.isRunning) return;
    if (this.game.isOver) return this.tell(OVER);
    if (this.chosen.length < 2) return this.tell("Chọn 2 lệnh");
    this.isRunning = true;
    this.session.sendOnly("horseRaceGo", this.chosen);
  }
  private async run(news: Value | undefined): Promise<void> {
    const { steps, state, score, eats } = dict(news ?? null);
    if (this.game && steps) {
      let frame = 0;
      clearInterval(this.gallop);
      this.gallop = setInterval(() => { frame = (frame + 1) % FRAMES; this.horse.src = drawing(`horse-${frame + 1}`); }, GALLOP);
      for (const step of horseSteps(steps)) await this.move(step);
      clearInterval(this.gallop);
      this.horse.src = drawing("horse-1");
      this.game = { ...this.game, rounds: this.game.rounds + 1, isOver: isOver(state), score: Number(score) || 0, eaten: eatenOf(eats) };
      this.lay();
    }
    [this.chosen, this.isRunning] = [[], false];
    this.draw();
  }
  private async move(step: HorseStep): Promise<void> {
    if (!this.game || !this.box) return;
    const time = Math.max(SHORTEST, step.cells * PER_CELL);
    this.game = { ...this.game, cell: Math.min(GOAL, this.game.cell + step.cells), lane: step.to, speed: step.speed };
    this.horse.classList.toggle("leaping", step.kind === JUMP || step.kind === FLIGHT);
    this.horse.style.animationDuration = `${time}ms`;
    this.stand(time);
    await wait(time);
    this.horse.classList.remove("leaping");
    const met = step.isStone ? "mc_stone" : step.isPit ? "mc_pit" : step.isRadish ? "mc_radish" : undefined;
    if (!met) return wait(REST);
    this.sign.src = drawing(met);
    this.sign.classList.add("shown");
    await wait(SIGN);
    this.sign.classList.remove("shown");
  }
  private crash(): void {
    if (this.game?.isOver) return this.tell(OVER);
    if (this.isRunning) return;
    this.sure("Xác nhận tiêu phí 50 Vàng Chạy Nước Rút?", () => this.ask(async () => {
      await this.session.ask("horseCrash");
      this.game = horseOf(await this.session.ask("summerGameHorseRace"));
      this.lay();
      this.stand(SHORTEST);
    }));
  }
  private take(): void { this.ask(async () => { await this.session.askUnless(NOTE, "horseRaceGetAward"); if (this.game) this.game = { ...this.game, isPaid: true }; }); }
  private back(): void { if (!this.isRunning) { this.chosen = this.chosen.slice(0, -1); this.draw(); } }
  private command(name: string, art: string, spot: Spot, done: () => void): HTMLButtonElement {
    const button = at(make("button", "fair-command", picture(drawing(art))), ...spot);
    Object.assign(button, { type: "button", ariaLabel: name });
    button.addEventListener("click", done);
    return button;
  }
  protected inside(): readonly Node[] | undefined {
    const { game, chosen } = this;
    if (!game) return undefined;
    const charge = at(make("button", "fair-charge"), 154, 407, 39, 41);
    Object.assign(charge, { type: "button", ariaLabel: "Xung Kích" });
    charge.addEventListener("click", () => this.crash());
    const commands = [at(picture(drawing("btn_middle")), 60, 411, 28, 28), ...COMMANDS.map(({ kind, name, art, spot }) => { const button = this.command(name, art, spot, () => this.pick(kind)); return kind === JUMP ? button : hint(button, name); }),
      this.command("Bắt đầu", "btn_start", [138, 332, 50, 23], () => this.start()), this.command("Hủy bỏ", "btn_cancel", [138, 357, 50, 23], () => this.back()), charge];
    const picked = [0, 1].flatMap((index) => {
      const command = COMMANDS.find(({ kind }) => kind === chosen[index]);
      const left = index === 0 ? 43 : 98;
      return [at(slot(undefined), left, 337, 34, 34), ...(command ? [at(picture(photo(command.icon), command.name), left + 1, 338, 32, 32)] : []), line(`Lệnh ${index + 1}`, [left - 5, 317, 45, 16], { color: CYAN }), line(command?.name ?? "", [left - 5, 372, 45, 16], CENTRE)];
    });
    const end = game.isOver && !this.isRunning ? [line(`Lượt：${game.rounds}`, [18, 100, 665, 35], RESULT), line(`Điểm：${game.score}`, [18, 135, 665, 35], RESULT), press("Nhận", [331, 181, 38, 23], "plain", () => this.take())] : [];
    return [at(make("div", "fair-track", this.road, at(this.horse, 100, 0, CELL, CELL), at(this.bubble, 60, 0, 55, 35), at(this.sign, 140, 0, 57, 39)), 18, 43, 665, 220), ...end,
      at(make("div", "well"), 18, 267, 180, 205), at(make("p", "line center", ...coloured(`{${YELLOW}|Lượt：}{${CYAN}|${game.rounds}}`)), 18, 274, 180, 16), rule(33, 294, 150), line("Thiết lập", [18, 299, 180, 16], { align: "center" }), ...picked, ...commands,
      at(picture(photo("horseCover")), 200, 267, 280, 205), at(make("div", "well"), 483, 267, 200, 205), told(this.data.rules.horse, [488, 272, 190, 195])];
  }
}
