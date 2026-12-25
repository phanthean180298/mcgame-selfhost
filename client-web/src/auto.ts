/** Plays quests by itself: plans a step, walks or rides there, fights, hands in, and begins again. Every step is one the player could take by hand, and the server checks it in the same way. */
import { Climbing } from "./climbing.ts";
import { freePlace, pagesOf } from "./game/bag.ts";
import { Bosses, canPlay, nextJob, reachFrom, SCROLL, THE_BOARD, waresOf, type AutoData, type Job, type Program, type Situation, type Wares } from "./game/auto.ts";
import type { Skill } from "./game/battle.ts";
import { nextBoss } from "./game/handbook.ts";
import { numberOf } from "./game/hero.ts";
import { lying, Places } from "./game/items.ts";
import { idOf, looksOf, numbersOf } from "./game/pets.ts";
import { Step, type Ways } from "./game/quests.ts";
import type { Session } from "./game/session.ts";
import { NO_SKILLS, type Row, type Skills } from "./game/tactics.ts";
import type { Fight } from "./fight.ts";
import { autoData, questRow, roads, shops } from "./ui/data.ts";
import { wordsOf } from "./ui/dom.ts";
import type { Goal, Scene } from "./world/scene.ts";

export type AutoState = "off" | "running" | "held";
export interface Settings { readonly programs: readonly Program[]; /** Part of the life below which medicine is taken. */ readonly heal: number; readonly rides: boolean; /** Whether missing things may be bought for silver. */ readonly buys: boolean; /** Skills for the fights, one after the other. */ readonly skills: Skills }

const TICK = 300;
const NEAR = 120;
/** An NPC may stand where nobody can walk. */
const CLOSE_ENOUGH = 260;
/** Standing still this many looks in a row means the walk is over or stuck. */
const STILL = 5;
const LONGEST_WAY = 180_000;
const LONGEST_HUNT = 300_000;
const ARRIVAL = 15_000;
/** So long nothing is touched before a run goes on. */
const REST = 10_000;
const TRIES = 3;
const [STEP, SPREAD] = [250, 450];
const LINES = 30;
const BOARD_LOOKS = 4;
const HUNT_AGAIN = 45_000;
/** The server drops the same call within 1.1 seconds. */
const CALL_PAUSE = 1300;
const LONGEST_CALL = 8000;
const NO_MEDICINE = /^Trong túi không có/;
/** Ends the step without blame: the player took over or a fight began. */
class Interrupted extends Error {}
/** Ends the whole run. */
class Finished extends Error {}
const pause = (time: number): Promise<void> => new Promise((done) => { setTimeout(done, time); });

export class Auto {
  state: AutoState = "off";
  words = "Chưa chạy.";
  log: readonly string[] = [];
  readonly changed = new Set<() => void>();
  private settings: Settings = { programs: [], heal: 0.5, rides: true, buys: false, skills: NO_SKILLS };
  private wares: Wares = new Map();
  /** Pets from before the run. A quest that would take one of them is left to the player. */
  private owned: ReadonlySet<number> = new Set();
  private turn = 0;
  private wasAuto = false;
  private back: ReturnType<typeof setTimeout> | undefined;
  private skipped = new Set<number>();
  private closed = new Set<number>();
  /** Bosses of the handbook that could not be fought in this run. */
  private barred = new Set<number>();
  private climbing = new Climbing();
  private readonly called = new Map<string, number>();
  private readonly fails = new Map<string, number>();
  private toldHunt: { readonly quest: number; readonly at: number } | undefined;
  private huntedSince: { readonly key: string; readonly at: number } | undefined;

  constructor(private readonly session: Session, private readonly scene: Scene, private readonly fight: Fight, private readonly tell: (words: string) => void) {}

  get me(): string { return this.session.me; }
  skills(row: Row): readonly Skill[] { return this.fight.usable(row); }
  start(settings: Settings): void {
    if (this.state !== "off") return;
    this.settings = settings;
    this.skipped = new Set();
    this.closed = new Set();
    this.barred = new Set();
    this.climbing = new Climbing();
    this.fails.clear();
    this.owned = new Set(this.session.pets.keys());
    this.huntedSince = undefined;
    this.wasAuto = this.fight.auto;
    this.go("Đang lên kế hoạch…");
  }
  resume(): void { if (this.state === "held") this.go("Tiếp tục…"); }
  /** The player acts by hand. The run goes on by itself once nothing was touched for a while. */
  stepAside(): void {
    if (this.state === "running") this.leave("held", `Nhường bạn điều khiển, sẽ tự chạy tiếp sau ${REST / 1000} giây.`);
    else if (this.back === undefined) return;
    this.wait();
  }
  /** Any other touch only makes the wait longer. */
  touched(): void { if (this.back !== undefined) this.wait(); }
  private wait(): void {
    clearTimeout(this.back);
    this.back = setTimeout(() => { if (this.fight.fighting) this.wait(); else this.resume(); }, REST);
  }
  /** The chosen skills count in every automatic fight. Medicine is only taken during a run. */
  prefer(settings: Settings): void { if (this.state !== "running") this.fight.tactics = { skills: settings.skills, heal: 0 }; }
  hold(words: string): void {
    if (this.state !== "running") return;
    this.leave("held", words);
  }
  /** Without words it is the player who stops, and the fights go back to what they were. */
  stop(words?: string): void {
    if (this.state === "off") return;
    this.leave("off", words ?? "Đã dừng tự động.");
    if (words === undefined && this.fight.auto && !this.wasAuto) this.fight.setAuto(false, false);
  }

  private go(words: string): void {
    this.turn += 1;
    this.state = "running";
    this.fight.tactics = this.settings;
    clearTimeout(this.back);
    this.back = undefined;
    if (!this.fight.auto) this.fight.setAuto(true, false);
    this.say(words);
    void this.run(this.turn);
  }
  private leave(state: AutoState, words: string): void {
    this.turn += 1;
    this.state = state;
    this.fight.wanted = undefined;
    clearTimeout(this.back);
    this.back = undefined;
    this.prefer(this.settings);
    this.stopHunt();
    this.say(words);
    this.tell(words);
  }
  private say(words: string): void {
    if (words === this.words && this.log.length > 0) return;
    this.words = words;
    this.log = [`${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} ${words}`, ...this.log].slice(0, LINES);
    for (const draw of this.changed) draw();
  }

  private async run(turn: number): Promise<void> {
    try {
      const [data, { ways, hunts }] = await Promise.all([autoData(), roads()]);
      this.wares = this.settings.buys ? waresOf(await shops(), data.sellers) : new Map();
      await this.readQuests();
      while (turn === this.turn) {
        if (this.fight.fighting) { this.say("Đang chiến đấu…"); await this.afterFight(turn); if (this.fight.wanted !== undefined) await this.readQuests(); continue; }
        if (!this.scene.overview) { await pause(TICK); continue; }
        await this.stayWell();
        const now = this.situation(data, ways);
        const job = nextJob(now, data, hunts);
        if (!job) throw new Finished(this.skipped.size > 0 ? `Đã làm hết việc tự làm được. Bỏ qua ${this.skipped.size} nhiệm vụ cần tự tay làm.` : "Đã làm hết việc tự làm được. Nhiệm vụ còn lại cần tự tay làm.");
        this.fight.wanted = job.act === "catch" ? job.target : undefined;
        if (job.act !== "catch") this.stopHunt();
        if (job.act === "board") { await this.askBoard((id) => canPlay(id, data, hunts, now), turn); continue; }
        if (job.act === "handbook") { await this.askHandbook(job.quest, data, turn); continue; }
        await this.attempt(job, data, ways, turn);
      }
    } catch (error) {
      if (turn !== this.turn || error instanceof Interrupted) return;
      this.stop(wordsOf(error));
    }
  }
  /** The board shows other quests every time, so it is read a few times before giving up. */
  private async askBoard(good: (quest: number) => boolean, turn: number): Promise<void> {
    this.say("Đang xem bảng nhiệm vụ…");
    for (let tries = 0; tries < BOARD_LOOKS; tries += 1) {
      const all = await this.ask("board", () => this.session.boardQuests());
      if (turn !== this.turn) throw new Interrupted();
      const place = all.findIndex(good);
      if (place < 0) continue;
      try {
        await this.ask("board take", () => this.session.takeFromBoard(place));
        return await this.until(() => this.session.quests.has(all[place]!), 3000, turn, false, "Bảng nhiệm vụ chưa giao nhiệm vụ.");
      } catch (error) {
        if (error instanceof Interrupted) throw error;
        this.skipped.add(all[place]!);
      }
    }
    this.closed.add(THE_BOARD);
  }
  /** One boss at a time. The marks are read again before each, so the server alone counts. */
  private async askHandbook(kind: number, data: AutoData, turn: number): Promise<void> {
    this.say("Đang xem Sổ Tay Ma Thú…");
    const { session } = this;
    const marks = await this.ask("handbook", () => session.handbook());
    if (turn !== this.turn) throw new Interrupted();
    const boss = nextBoss(data.handbook, marks, kind === Bosses.strong, numberOf(session.self, "level"), this.barred);
    if (!boss) { this.closed.add(kind); return; }
    const [id, , , name] = boss;
    this.say(`Khiêu chiến Sổ Tay: ${name}`);
    try {
      await this.ask("handbook fight", () => session.fightHandbook(id));
      await this.until(() => this.fight.fighting, 5000, turn, false, `Không mở được trận với ${name}.`, true);
    } catch (error) {
      if (error instanceof Interrupted) throw error;
      this.barred.add(id);
      this.say(`${wordsOf(error)} Bỏ qua ${name}.`);
      return;
    }
    await this.afterFight(turn);
  }
  private situation(data: AutoData, ways: Ways): Situation {
    const { session, scene } = this;
    return {
      map: scene.mapId, self: session.self, quests: session.quests.values(), done: session.done, skipped: this.skipped, closed: this.closed, programs: this.settings.programs,
      countOf: (item) => this.countOf(item),
      reach: this.reach(data, ways), wares: this.wares, pay: session.pay,
    };
  }
  /** Only the bag counts: with a scroll elsewhere the server would take gold. */
  private get hasScroll(): boolean { return [...lying(this.session.things, Places.bag).values()].some(({ template, equipment }) => !equipment && template === SCROLL); }
  private countOf(item: number): number { return [...this.session.things.values()].reduce((sum, { template, equipment, count }) => sum + (!equipment && template === item ? count : 0), 0); }
  private reach(data: AutoData, ways: Ways): ReturnType<typeof reachFrom> {
    const { self, pay } = this.session;
    return reachFrom(ways, this.settings.rides ? data.rides : {}, this.scene.mapId, numberOf(self, pay.silver), this.settings.rides && this.hasScroll ? data.flights : []);
  }

  /** Leaves the server the time it wants between two calls of the same kind, and does not wait for ever. */
  private async ask<Answer>(name: string, call: () => Promise<Answer>): Promise<Answer> {
    const wait = (this.called.get(name) ?? 0) + CALL_PAUSE - Date.now();
    if (wait > 0) await pause(wait);
    this.called.set(name, Date.now());
    return Promise.race([call(), pause(LONGEST_CALL).then((): never => { throw new Error("Máy chủ chưa trả lời."); })]);
  }
  private readQuests(): Promise<void> { return this.ask("quests", () => this.session.loadQuests()); }

  /** One step of the plan. A quest that keeps failing is left out of this run. */
  private async attempt(job: Job, data: AutoData, ways: Ways, turn: number): Promise<void> {
    const key = `${job.act} ${job.quest}`;
    try {
      if (job.map !== this.scene.mapId) await this.approach(job, data, ways, turn);
      else if (await this.work(job, data, turn)) this.fails.delete(key);
    } catch (error) {
      if (error instanceof Interrupted) { if (turn !== this.turn) throw error; return; }
      if (error instanceof Finished || turn !== this.turn) throw error;
      const fails = (this.fails.get(key) ?? 0) + 1;
      this.fails.set(key, fails);
      this.say(`${wordsOf(error)} (lần ${fails}/${TRIES})`);
      if (fails < TRIES) return pause(1000);
      if (job.act === "loop" || job.act === "climb") this.closed.add(job.quest);
      else this.skipped.add(job.quest);
    }
  }
  private async approach(job: Job, data: AutoData, ways: Ways, turn: number): Promise<void> {
    const leg = this.reach(data, ways).get(job.map)?.first;
    const { names } = await roads();
    if (!leg) throw new Error(`Chưa có đường đến ${names[job.map] ?? "nơi làm nhiệm vụ"}.`);
    this.say(`Đang đến ${names[job.map] ?? "bản đồ khác"}…`);
    const from = this.scene.mapId;
    if (leg.by === "foot") await this.scene.travel({ map: leg.to });
    else if (leg.by === "scroll") { this.say(`Dùng Tiêu Diêu Phù đến ${names[leg.to] ?? "bản đồ khác"}…`); await this.ask("scroll", () => this.session.fly(leg.to)); }
    else {
      await this.walkTo(data, leg.npc, turn);
      await this.ask("service", () => this.session.service(leg.npc, leg.choice));
    }
    await this.until(() => this.scene.mapId !== from && this.scene.overview !== undefined, LONGEST_WAY, turn, leg.by === "foot");
  }
  /** True when the step is done. Hunting never is: the plan changes once enough was found. */
  private async work(job: Job, data: AutoData, turn: number): Promise<boolean> {
    const { session } = this;
    if (job.act !== "hunt" && job.act !== "catch") this.huntedSince = undefined;
    const name = job.act === "loop" || job.act === "climb" ? "" : (await questRow(job.quest))?.[0] ?? "nhiệm vụ";
    switch (job.act) {
      case "take":
        this.say(`Đi nhận: ${name}`);
        await this.walkTo(data, job.npc, turn);
        await this.ask("take", () => session.takeQuest(job.quest, job.npc));
        await this.until(() => session.quests.has(job.quest), 3000, turn, false, "NPC không giao nhiệm vụ này.");
        return true;
      case "finish":
        this.say(`Đi trả: ${name}`);
        if (freePlace(session.things, pagesOf(session.self), 0) === undefined) throw new Finished("Túi đầy, tự động đã dừng.");
        if (this.wouldGive(job.quest)) { this.skipped.add(job.quest); this.say(`Bỏ qua ${name}: trả nhiệm vụ này sẽ mất pet bạn đang có.`); return true; }
        await this.walkTo(data, job.npc, turn);
        await this.ask("finish", () => session.finishQuest(job.quest, job.npc));
        this.closeLoop(data, data.rounds[job.quest]);
        await this.readQuests();
        return true;
      case "loop":
        this.say("Đi nhận vòng nhiệm vụ mới…");
        await this.walkTo(data, job.npc, turn);
        if (!(await this.ask("loop", () => session.takeLoop(job.quest, job.npc)))) { this.closed.add(job.quest); this.say("Vòng này chưa đến lúc nhận lại."); }
        else await this.readQuests();
        return true;
      case "fight":
      case "boss":
        this.say(`Đi đánh: ${name}`);
        if (job.act === "boss") await this.walk(job.at, turn);
        else await this.walkTo(data, job.npc, turn);
        return this.challenge(job, turn);
      case "summon": {
        const { thing } = session.pileOf(job.order);
        const order = thing ?? [...session.things.values()].find(({ template, equipment }) => !equipment && template === job.order);
        if (!order) throw new Error("Không thấy lệnh bài gọi trùm trong túi nhiệm vụ.");
        this.say(`Gọi và đánh: ${name}`);
        await session.use(order.id, 1, false);
        return this.challenge(job, turn);
      }
      case "buy": {
        this.say(`Đi mua đồ cho: ${name}`);
        await this.walkTo(data, job.npc, turn);
        const before = this.progress(job.quest);
        await this.ask("buy", () => session.buy(job.good[0], job.count, false));
        await this.readQuests();
        /** Never pay twice for the same thing. */
        if (this.progress(job.quest) === before) { this.skipped.add(job.quest); this.say(`Đã mua nhưng nhiệm vụ không nhận, bỏ qua: ${name}`); }
        return true;
      }
      case "catch":
        if (session.pets.size >= numberOf(session.self, "petMaxNum")) throw new Finished("Hết chỗ nuôi pet, tự động đã dừng.");
        await this.tellHunt(job.quest);
        await this.hunt(job, name, turn);
        return false;
      case "hunt":
        await this.hunt(job, name, turn);
        return false;
      case "climb": {
        const scene = this.scene;
        const more = await this.climbing.step(job.climb, {
          session, map: () => scene.mapId, say: (words) => this.say(words), ask: (call, run) => this.ask(call, run), walkTo: (npc) => this.walkTo(data, npc, turn),
          arrive: (from) => this.until(() => scene.mapId !== from && scene.overview !== undefined, ARRIVAL, turn, false),
          fight: async (late) => { await this.until(() => this.fight.fighting, 5000, turn, false, late, true); await this.afterFight(turn); },
        });
        if (!more) this.closed.add(job.quest);
        return true;
      }
      case "board":
      case "handbook":
        return true;
    }
  }
  /** The server takes a pet of the wanted kind by itself, so it must not find one the player had before. */
  private wouldGive(quest: number): boolean {
    const { pets, quests } = this.session;
    const kinds = new Set((quests.get(quest)?.steps ?? []).filter(({ kind }) => kind === Step.pet).map(({ target }) => target));
    return [...pets.values()].some((pet) => this.owned.has(idOf(pet)) && kinds.has(numberOf(looksOf(pet), "id")));
  }
  /** A won fight without progress counts as a failure, so nobody fights for ever. */
  private async challenge({ quest, npc }: Extract<Job, { npc: number }>, turn: number): Promise<boolean> {
    const before = this.progress(quest);
    await this.ask("click", () => this.session.clickNpc(`npc${npc}`));
    await this.until(() => this.fight.fighting, 5000, turn, false, "Không mở được trận.", true);
    await this.afterFight(turn);
    await this.readQuests();
    if (this.progress(quest) === before) throw new Error("Đánh xong nhưng nhiệm vụ không tiến triển.");
    return true;
  }
  private progress(quest: number): number {
    const one = this.session.quests.get(quest);
    return one ? one.state * 1000 + one.steps.reduce((sum, { done }) => sum + done, 0) : 0;
  }
  /** The server forgets the hunt after two minutes, so it is told again in time. */
  private async tellHunt(quest: number): Promise<void> {
    if (this.toldHunt?.quest === quest && Date.now() - this.toldHunt.at < HUNT_AGAIN) return;
    await this.ask("hunt for", () => this.session.huntFor(quest));
    this.toldHunt = { quest, at: Date.now() };
  }
  private stopHunt(): void {
    if (!this.toldHunt) return;
    this.toldHunt = undefined;
    this.session.huntFor(0).catch(() => undefined);
  }
  private async hunt(job: Job, name: string, turn: number): Promise<void> {
    const key = `${job.quest} ${this.progress(job.quest)}`;
    if (this.huntedSince?.key !== key) this.huntedSince = { key, at: Date.now() };
    if (Date.now() - this.huntedSince.at > LONGEST_HUNT) { this.huntedSince = undefined; this.skipped.add(job.quest); this.say(`Săn quá lâu, bỏ qua: ${name}`); return; }
    this.say(job.act === "catch" ? `Đang tìm pet để bắt: ${name}` : `Đang săn quái: ${name}`);
    const { me, width, height } = this.scene.overview!;
    const [angle, far] = [Math.random() * 2 * Math.PI, STEP + Math.random() * SPREAD];
    const inside = (value: number, size: number): number => Math.round(Math.min(size - 20, Math.max(20, value)));
    await this.scene.travel({ map: job.map, at: [inside(me[0] + Math.cos(angle) * far, width), inside(me[1] + Math.sin(angle) * far, height)] });
    await this.settle(turn);
  }
  /** A loop is over once its last round was handed in. */
  private closeLoop(data: AutoData, loop: number | undefined): void {
    if (loop !== undefined && (this.session.loops.get(loop) ?? 0) >= (data.loops[loop]?.[1] ?? Infinity)) this.closed.add(loop);
  }

  private walkTo(data: AutoData, npc: number, turn: number): Promise<void> {
    const person = data.people[npc];
    if (!person) return Promise.reject(new Error("Không biết NPC này đứng ở đâu."));
    return this.walk([person[1], person[2]], turn);
  }
  private async walk(at: NonNullable<Goal["at"]>, turn: number): Promise<void> {
    const left = (): number => { const me = this.scene.overview?.me; return me ? Math.hypot(me[0] - at[0], me[1] - at[1]) : Infinity; };
    for (let tries = 0; tries < TRIES && left() > NEAR; tries += 1) {
      await this.scene.travel({ map: this.scene.mapId, at });
      await this.settle(turn);
    }
    if (left() > CLOSE_ENOUGH) throw new Error("Bị kẹt đường, chưa đến được nơi.");
  }
  /** Waits until the character stands. */
  private async settle(turn: number): Promise<void> {
    const until = Date.now() + LONGEST_WAY;
    let [still, last] = [0, ""];
    while (still < STILL) {
      await this.look(turn);
      const now = String(this.scene.overview?.me);
      still = now === last ? still + 1 : 0;
      last = now;
      if (Date.now() > until) throw new Finished("Chờ quá lâu, tự động đã dừng.");
    }
  }
  private async until(ready: () => boolean, longest: number, turn: number, walking: boolean, late = "Chờ quá lâu mà chưa đến nơi.", mayFight = false): Promise<void> {
    const end = Date.now() + longest;
    let [still, last] = [0, ""];
    while (!ready()) {
      await this.look(turn, mayFight);
      const now = String(this.scene.overview?.me);
      still = walking && now === last && this.scene.overview ? still + 1 : 0;
      last = now;
      if (Date.now() > end || still > STILL * 4) throw new Error(late);
    }
  }
  private async look(turn: number, mayFight = false): Promise<void> {
    await pause(TICK);
    if (turn !== this.turn || (!mayFight && this.fight.fighting)) throw new Interrupted();
  }
  private async afterFight(turn: number): Promise<void> {
    while (this.fight.fighting) await this.look(turn, true);
    /** The numbers after the fight come a moment later. */
    await pause(TICK * 2);
    if (turn !== this.turn) throw new Interrupted();
    if (numberOf(this.session.self, "currentHp") <= 0) throw new Finished("Bạn đã tử trận, tự động đã dừng.");
  }

  /** Medicine for the character and the fighting pet. Without any the run ends before somebody falls. */
  private async stayWell(): Promise<void> {
    const { session, settings } = this;
    const low = (now: number, most: number): boolean => most > 0 && now / most < settings.heal;
    const pet = [...session.pets.values()].find((one) => idOf(one) === session.pet);
    const [me, its] = [session.self, pet ? numbersOf(pet) : {}];
    if (numberOf(me, "finalHp") > 0 && numberOf(me, "currentHp") <= 0) throw new Finished("Bạn đã kiệt sức, hãy hồi sinh trước.");
    const refill = (what: "Hp" | "Mp", onPet: boolean): Promise<void> => this.ask(`refill ${what}`, () => session.refill(what, onPet));
    if (low(numberOf(me, "currentHp"), numberOf(me, "finalHp"))) {
      this.say("HP thấp: dùng thuốc hồi HP");
      await refill("Hp", false).catch((error: unknown) => { if (NO_MEDICINE.test(wordsOf(error))) throw new Finished("HP thấp và không còn thuốc, tự động đã dừng."); });
    }
    /** The rest only helps, so a lack of it does not end the run. */
    const others = [["Mp", false, me, "currentMp", "finalMp"], ["Hp", true, its, "currentHp", "finalHp"], ["Mp", true, its, "currentMp", "finalMp"]] as const;
    for (const [what, onPet, about, now, most] of others) if (low(numberOf(about, now), numberOf(about, most))) await refill(what, onPet).catch(() => undefined);
  }
}
