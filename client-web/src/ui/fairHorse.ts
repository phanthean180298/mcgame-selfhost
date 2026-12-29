/** "Đua Ngựa": two commands a round, over a track of three lanes, in the places of the original. */
import { dict } from "../game/battle.ts";
import { DOWN, eatenOf, FASTER, FLIGHT, GOAL, horseOf, horseSteps, isOver, JUMP, RADISH, SLOWER, UP, type Horse, type HorseStep } from "../game/fair.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { drawing, FairGame, NOTE, OVER, photo, picture } from "./fairGame.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

const [CELL, MAPS, MAP_WIDTH, FRAMES] = [50, 8, 800, 9];
const [GALLOP, PER_CELL, SHORTEST, SIGN, REST] = [70, 110, 350, 900, 120];
const LANE = (lane: number): number => 13 + CELL * lane;
const COMMANDS: readonly { readonly kind: number; readonly name: string; readonly art: string; readonly icon: string; readonly spot: Spot }[] = [
  { kind: UP, name: "Lên", art: "btn_up", icon: "up", spot: [60, 391, 25, 25] }, { kind: DOWN, name: "Xuống", art: "btn_down", icon: "down", spot: [60, 439, 25, 25] },
  { kind: SLOWER, name: "Giảm tốc", art: "btn_minus", icon: "slower", spot: [40, 411, 25, 25] }, { kind: FASTER, name: "Tăng tốc", art: "btn_add", icon: "faster", spot: [88, 411, 25, 25] },
  { kind: JUMP, name: "Nhảy", art: "btn_jump", icon: "jump", spot: [118, 407, 50, 50] },
];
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
    this.chosen = [...this.chosen, kind];
    this.draw();
  }
  private start(): void {
    if (!this.game || this.isRunning) return;
    if (this.game.isOver) return this.tell(OVER);
    if (this.chosen.length < 2) return this.tell("Hãy chọn đủ 2 lệnh trước.");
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
    this.sure("Xác nhận dùng 50 vàng để xung kích thẳng 10 ô?", () => this.ask(async () => {
      await this.session.ask("horseCrash");
      this.game = horseOf(await this.session.ask("summerGameHorseRace"));
      this.lay();
      this.stand(SHORTEST);
    }));
  }
  private take(): void { this.ask(async () => { await this.session.askUnless(NOTE, "horseRaceGetAward"); if (this.game) this.game = { ...this.game, isPaid: true }; }); }
  protected inside(): readonly Node[] | undefined {
    const { game, chosen } = this;
    if (!game) return undefined;
    const commands = COMMANDS.map(({ kind, name, art, spot }) => {
      const button = at(make("button", "fair-command", picture(drawing(art))), ...spot);
      Object.assign(button, { type: "button", ariaLabel: name });
      button.addEventListener("click", () => this.pick(kind));
      return hint(button, name);
    });
    const picked = [0, 1].flatMap((index) => {
      const command = COMMANDS.find(({ kind }) => kind === chosen[index]);
      const left = index === 0 ? 43 : 98;
      return [at(make("div", "well", ...(command ? [picture(photo(command.icon), command.name)] : [])), left, 337, 40, 40), line(`Lệnh ${index + 1}`, [left - 8, 316, 56, 18], { align: "center" }), line(command?.name ?? "", [left - 8, 377, 56, 16], { align: "center", size: 11 })];
    });
    const end = game.isOver && !this.isRunning ? [at(make("div", "fair-result", make("b", "", `Lượt：${game.rounds}`), make("b", "", `Điểm：${game.score}`), ...(game.isPaid ? [make("span", "", "Đã nhận thưởng")] : [at(press("Nhận thưởng", [285, 150, 95, 26], "plain", () => this.take()), 285, 150)])), 18, 43, 665, 220)] : [];
    return [at(make("div", "fair-track", this.road, at(this.horse, 100, 0, CELL, CELL), at(this.bubble, 60, 0, 55, 35), at(this.sign, 140, 0, 57, 39)), 18, 43, 665, 220), ...end,
      at(make("div", "well"), 18, 267, 180, 205), line(`Lượt：${game.rounds}`, [28, 274, 70, 20], { color: "#4fd8ff" }), line(`${Math.min(game.cell, GOAL)}/${GOAL} ô`, [100, 274, 90, 20], { align: "right" }), ...picked,
      ...commands, press("Bắt đầu", [142, 332, 52, 23], "plain", () => this.start()), press("Hủy bỏ", [142, 357, 52, 23], "plain", () => { if (!this.isRunning) { this.chosen = []; this.draw(); } }), press("Xung kích", [122, 296, 70, 22], "plain", () => this.crash()),
      at(picture(photo("horseCover")), 200, 267, 280, 205), at(make("div", "well"), 483, 267, 200, 205), this.rules(this.data.rules.horse, [488, 272, 190, 195])];
  }
}
