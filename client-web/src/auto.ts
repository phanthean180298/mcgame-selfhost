/** Plays quests by itself: plans a step, walks or rides there, fights, hands in, and begins again. Every step is one the player could take by hand, and the server checks it in the same way. */
import { later, pause } from "./clock.ts";
import { Climbing } from "./climbing.ts";
import { freePlace, pagesOf } from "./game/bag.ts";
import { Bosses, canPlay, nextJob, reachFrom, ScrollSteps, THE_BOARD, waresOf, type AutoData, type Job, type Program, type Situation, type Wares } from "./game/auto.ts";
import type { Dict } from "./game/battle.ts";
import { nextBoss } from "./game/handbook.ts";
import { numberOf } from "./game/hero.ts";
import { lying, Places } from "./game/items.ts";
import { BANNERS, DAY_FULL, MOST_QUESTS } from "./game/bounties.ts";
import { dungeonNotes, isUnderWay } from "./game/dungeonRuns.ts";
import { dungeonOf, sweepsOf, type Sweeps } from "./game/sweeps.ts";
import { idOf, looksOf, numbersOf } from "./game/pets.ts";
import { Step, type Ways } from "./game/quests.ts";
import { coinsFor } from "./game/moneyLock.ts";
import { refused, type Session } from "./game/session.ts";
import { fareFor } from "./game/world.ts";
import type { Fight } from "./fight.ts";
import { autoData, questRow, roads, shops } from "./ui/data.ts";
import { wordsOf } from "./ui/dom.ts";
import type { Goal, Scene } from "./world/scene.ts";

export type AutoState = "off" | "running" | "held";
export interface Settings { readonly programs: readonly Program[]; /** Part of the life below which medicine is taken. */ readonly heal: number; readonly rides: boolean; /** Whether missing things may be bought for silver. */ readonly buys: boolean; /** Levels of the dungeons that shall finish by themselves. */ readonly dungeons: readonly number[]; /** The banner that hangs up a new board, by its place among BANNERS, or NO_BANNER. */ readonly banner: number }
export const NO_BANNER = -1;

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
/** Between two looks while only a dungeon is under way. */
const IDLE = 1000;
const HUNT_AGAIN = 45_000;
/** The server drops the same call within 1.1 seconds. */
const CALL_PAUSE = 1300;
const LONGEST_CALL = 8000;
/** The server says nothing when an order went well, so after this long silence means yes. */
const SILENCE = 2000;
const SLOW = 10_000;
/** So many defeats without a quest handed in between them end the run. */
const MOST_FALLS = 5;
const clock = (time: number): string => new Date(time).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
/** Ends the step without blame: the player took over or a fight began. */
class Interrupted extends Error {}
/** Ends the whole run. */
class Finished extends Error {}

export class Auto {
  state: AutoState = "off";
  words = "Chưa chạy.";
  log: readonly string[] = [];
  readonly changed = new Set<() => void>();
  private settings: Settings = { programs: [], heal: 0.5, rides: true, buys: false, dungeons: [], banner: NO_BANNER };
  /** The dungeons that finish by themselves, as the server told last. */
  sweeps: Sweeps | undefined;
  private wares: Wares = new Map();
  /** Pets from before the run. A quest that would take one of them is left to the player. */
  private owned: ReadonlySet<number> = new Set();
  private turn = 0;
  private falls = 0;
  private back: (() => void) | undefined;
  private skipped = new Set<number>();
  private closed = new Set<number>();
  /** Bosses of the handbook that could not be fought in this run. */
  private barred = new Set<number>();
  private climbing = new Climbing();
  private readonly called = new Map<string, number>();
  private readonly fails = new Map<string, number>();
  /** Points of the day, read only for the exchanges that cost them. */
  private points = 0;
  private toldHunt: { readonly quest: number; readonly at: number } | undefined;
  private huntedSince: { readonly key: string; readonly at: number } | undefined;

  constructor(private readonly session: Session, private readonly scene: Scene, private readonly fight: Fight, private readonly tell: (words: string) => void) {}

  get me(): string { return this.session.me; }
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
    this.falls = 0;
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
    this.back?.();
    this.back = later(() => { if (this.fight.fighting) this.wait(); else this.resume(); }, REST);
  }
  hold(words: string): void {
    if (this.state !== "running") return;
    this.leave("held", words);
    this.scene.stand();
  }
  /** Without words it is the player who stops, and the fights go back to what they were. */
  stop(words?: string): void {
    if (this.state === "off") return;
    this.leave("off", words ?? "Đã dừng tự động.");
    this.scene.stand();
    if (words === undefined && this.fight.auto && !this.fight.keepsAuto) this.fight.setAuto(false, false);
  }

  private go(words: string): void {
    this.turn += 1;
    this.state = "running";
    this.fight.assistant = { heal: this.settings.heal };
    this.fight.standsUp = true;
    this.back?.();
    this.back = undefined;
    if (!this.fight.auto) this.fight.setAuto(true, false);
    this.say(words);
    void this.run(this.turn);
  }
  private leave(state: AutoState, words: string): void {
    this.turn += 1;
    this.state = state;
    this.fight.wanted = undefined;
    this.fight.standsUp = false;
    if (this.isDown && !this.fight.fighting) this.fight.askRevive();
    this.back?.();
    this.back = undefined;
    this.fight.assistant = undefined;
    this.stopHunt();
    this.say(words);
    this.tell(words);
  }
  private say(words: string): void {
    if (words === this.words && this.log.length > 0) return;
    this.words = words;
    this.log = [`${clock(Date.now())} ${words}`, ...this.log].slice(0, LINES);
    for (const draw of this.changed) draw();
  }

  private async run(turn: number): Promise<void> {
    try {
      const [data, { ways, hunts }] = await Promise.all([autoData(), roads()]);
      this.wares = this.settings.buys ? waresOf(await shops(), data.sellers) : new Map();
      await this.readQuests();
      await this.readPoints();
      await this.readSweeps();
      let sure = false;
      while (turn === this.turn) {
        /** Not every kill is told, so the quests are read after each fight. */
        if (this.fight.fighting) { this.say("Đang chiến đấu…"); await this.afterFight(turn); await this.readQuests(); continue; }
        if (!this.scene.overview) { await pause(TICK); continue; }
        await this.stayWell(turn);
        if ([...(this.sweeps?.states.values() ?? [])].includes("runs") && Date.now() > this.sweeps!.ends + IDLE) await this.readSweeps();
        const now = this.situation(data, ways);
        const job = nextJob(now, data, hunts);
        /** A thing may come a moment after its quest, so the run only ends when a second look finds nothing either. */
        if (!job && !sure) { sure = true; await pause(CALL_PAUSE); await this.readQuests(); await this.readPoints(); continue; }
        if (!job && isUnderWay(now.dungeons, this.closed)) { this.say(`Phụ bản đang tự hoàn thành, xong lúc ${clock(this.sweeps!.ends)}.`); await pause(IDLE); continue; }
        if (!job) for (const note of dungeonNotes(now)) this.say(note);
        if (!job) throw new Finished(this.skipped.size > 0 ? `Đã làm hết việc tự làm được. Bỏ qua ${this.skipped.size} nhiệm vụ cần tự tay làm.` : "Đã làm hết việc tự làm được. Nhiệm vụ còn lại cần tự tay làm.");
        sure = false;
        this.fight.wanted = job.act === "catch" ? job.target : undefined;
        if (job.act !== "catch") this.stopHunt();
        await this.attempt(job, turn, () => {
          if (job.act === "board") return this.askBoard((id) => canPlay(id, data, hunts, now), turn);
          if (job.act === "handbook") return this.askHandbook(job.quest, data, turn);
          if (job.act === "sweep" || job.act === "claim") return this.runDungeon(job.act, job.sweep, turn);
          return job.map === this.scene.mapId ? this.work(job, data, turn) : this.approach(job, data, ways, turn);
        });
      }
    } catch (error) {
      if (turn !== this.turn || error instanceof Interrupted) return;
      this.stop(wordsOf(error));
    }
  }
  /** Takes everything from the board that can be played to its end. When nothing is left, a banner hangs up a new one, if the player wants that. */
  private async askBoard(good: (quest: number) => boolean, turn: number): Promise<boolean> {
    for (let isFresh = false; ; isFresh = true) {
      this.say("Đang xem bảng nhiệm vụ…");
      const all = await this.ask("board", () => this.session.boardQuests());
      if (turn !== this.turn) throw new Interrupted();
      if (await this.takeAll(all, good, turn)) return true;
      if (isFresh || this.closed.has(THE_BOARD) || !(await this.hangNewBoard(turn))) break;
    }
    this.closed.add(THE_BOARD);
    return true;
  }
  private async takeAll(all: readonly number[], good: (quest: number) => boolean, turn: number): Promise<boolean> {
    const { session } = this;
    let taken = 0;
    for (const [place, quest] of all.entries()) {
      if (!good(quest)) continue;
      if (session.quests.size >= MOST_QUESTS) break;
      try {
        await this.ask("board take", () => session.takeFromBoard(place));
        await this.until(() => session.quests.has(quest), SLOW, turn, false, "Bảng nhiệm vụ chưa giao nhiệm vụ.");
        taken += 1;
      } catch (error) {
        if (error instanceof Interrupted) throw error;
        this.say(wordsOf(error));
        if (wordsOf(error).includes(DAY_FULL)) { this.closed.add(THE_BOARD); break; }
        this.skipped.add(quest);
      }
    }
    if (taken > 0) this.say(`Đã nhận ${taken} nhiệm vụ treo thưởng.`);
    return taken > 0;
  }
  private async hangNewBoard(turn: number): Promise<boolean> {
    const banner = BANNERS[this.settings.banner];
    if (!banner) return false;
    if (this.carried(banner.item, Places.bag) < 1) { this.say(`${banner.missing}.`); return false; }
    this.say("Dùng Đông Huyền Lệnh Kỳ để đổi bảng nhiệm vụ…");
    const refusal = await this.ask("board refresh", () => this.session.refreshBoard(this.settings.banner)).then(() => undefined, wordsOf);
    if (turn !== this.turn) throw new Interrupted();
    if (refusal !== undefined) this.say(refusal);
    return refusal === undefined;
  }
  /** One boss at a time. The marks are read again before each, so the server alone counts. */
  private async askHandbook(kind: number, data: AutoData, turn: number): Promise<boolean> {
    this.say("Đang xem Sổ Tay Ma Thú…");
    const { session } = this;
    const marks = await this.ask("handbook", () => session.handbook());
    if (turn !== this.turn) throw new Interrupted();
    const boss = nextBoss(data.handbook, marks, kind === Bosses.strong, numberOf(session.self, "level"), this.barred);
    if (!boss) { this.closed.add(kind); return true; }
    const [id, , , name] = boss;
    this.say(`Khiêu chiến Sổ Tay: ${name}`);
    try {
      await this.order("handbook fight", () => session.fightHandbook(id));
      await this.until(() => this.fight.fighting, SLOW, turn, false, `Không mở được trận với ${name}.`, true);
    } catch (error) {
      if (error instanceof Interrupted) throw error;
      this.barred.add(id);
      this.say(`${wordsOf(error)} Bỏ qua ${name}.`);
      return true;
    }
    if (!(await this.afterFight(turn))) this.barred.add(id);
    return true;
  }
  private situation(data: AutoData, ways: Ways): Situation {
    const { session, scene } = this;
    return {
      map: scene.mapId, self: session.self, quests: [...session.quests.values()], done: session.done, skipped: this.skipped, closed: this.closed, programs: this.settings.programs,
      countOf: (item) => this.countOf(item), carries: (item) => this.carried(item, Places.bag) + this.carried(item, Places.quest), dungeons: { chosen: this.settings.programs.includes("dungeons") ? this.settings.dungeons : [], sweeps: this.sweeps }, points: this.points,
      materialsOf: (item, color) => [...lying(session.things, Places.bag).values()].reduce((sum, thing) => sum + (!thing.equipment && thing.template === item && thing.color === color ? thing.count : 0), 0),
      reach: this.reach(data, ways), wares: this.wares, pay: session.pay,
    };
  }
  /** Every kind the server takes counts, but only in the bag: without one there it would take gold. */
  private get hasScroll(): boolean { return !fareFor([...lying(this.session.things, Places.bag).values()], false, Date.now(), "").asks; }
  private carried(item: number, where: readonly number[]): number { return [...lying(this.session.things, where).values()].reduce((sum, { template, equipment, count }) => sum + (!equipment && template === item ? count : 0), 0); }
  private countOf(item: number): number { return [...this.session.things.values()].reduce((sum, { template, equipment, count }) => sum + (!equipment && template === item ? count : 0), 0); }
  private reach(data: AutoData, ways: Ways): ReturnType<typeof reachFrom> {
    const { self, pay } = this.session;
    return reachFrom(ways, this.settings.rides ? data.rides : {}, this.scene.mapId, numberOf(self, pay.silver), this.settings.rides && this.hasScroll ? data.flights : [], this.scene.leads || this.scene.follows ? ScrollSteps.grouped : ScrollSteps.alone);
  }

  /** Leaves the server the time it wants between two calls of the same kind, and does not wait for ever. */
  private async ask<Answer>(name: string, call: () => Promise<Answer>): Promise<Answer> {
    await this.queue(name);
    return Promise.race([call(), pause(LONGEST_CALL).then((): never => { throw new Error("Máy chủ chưa trả lời."); })]);
  }
  private async queue(name: string): Promise<void> {
    const wait = (this.called.get(name) ?? 0) + CALL_PAUSE - Date.now();
    if (wait > 0) await pause(wait);
    this.called.set(name, Date.now());
  }
  /** For what the server does without an answer: only a refusal is heard. Goes on at once when a fight or another map opens, or when it is done. */
  private async order(name: string, call: () => Promise<unknown>, done = (): boolean => false): Promise<void> {
    await this.queue(name);
    const [from, end] = [this.scene.mapId, Date.now() + SILENCE];
    let [answered, refusal]: [boolean, unknown] = [false, undefined];
    call().then((answer) => { refused(answer as Parameters<typeof refused>[0]); }).catch((error: unknown) => { refusal = error; }).finally(() => { answered = true; });
    while (!answered && !done() && !this.fight.fighting && this.scene.mapId === from && Date.now() < end) await pause(TICK / 3);
    if (refusal !== undefined) throw refusal;
  }
  /** A late answer is no reason to end a run: what was known before still counts. */
  private readQuests(): Promise<void> { return this.ask("quests", () => this.session.loadQuests()).catch(() => undefined); }

  private async readPoints(): Promise<void> {
    if (!this.settings.programs.includes("exchange")) return;
    this.points = await this.ask("points", () => this.session.ask("getCharDiaryData")).then(({ act }) => Number(act) || 0, () => this.points);
  }

  /** Reads how the dungeons stand. The window asks for it too. */
  async readSweeps(): Promise<void> {
    if (this.state !== "off" && !this.settings.programs.includes("dungeons")) return;
    this.sweeps = await this.ask("dungeons", () => this.session.ask("getAutoTaskData")).then((answer) => sweepsOf(answer, Date.now()), () => this.sweeps);
    for (const draw of this.changed) draw();
  }
  /** Every step is answered with the new queue. A refusal comes as a note the player reads, so the dungeon is left alone after it. */
  private async runDungeon(act: "sweep" | "claim", id: number, turn: number): Promise<boolean> {
    const name = dungeonOf(id)?.dungeon.name ?? "phụ bản";
    this.say(act === "sweep" ? `Bắt đầu phụ bản: ${name}` : `Nhận thưởng phụ bản: ${name}`);
    const news = await this.ask("dungeon step", () => this.session.sendFor("onAutoTaskLogin", "onRedMsg", act === "sweep" ? "autoTaskStart" : "autoTaskGetAward", id));
    if (turn !== this.turn) throw new Interrupted();
    if (news) this.sweeps = sweepsOf(news, Date.now());
    return true;
  }

  /** One step of the plan. A quest that keeps failing is left out of this run. */
  private async attempt(job: Job, turn: number, step: () => Promise<boolean>): Promise<void> {
    const key = `${job.act} ${job.quest}`;
    const before = this.progress(job.quest);
    try {
      if (await step()) this.fails.delete(key);
    } catch (error) {
      if (error instanceof Interrupted) { if (turn !== this.turn) throw error; return; }
      if (error instanceof Finished || turn !== this.turn) throw error;
      /** The server may only have been slow. What it did all the same is no failure. */
      await this.readQuests();
      if (turn !== this.turn) throw new Interrupted();
      if (this.progress(job.quest) !== before) { if (job.act === "finish") this.handedIn(job.quest); return; }
      const fails = (this.fails.get(key) ?? 0) + 1;
      this.fails.set(key, fails);
      this.say(`${wordsOf(error)} (lần ${fails}/${TRIES})`);
      if (fails < TRIES) return pause(1000);
      if (["loop", "climb", "board", "handbook", "sweep", "claim"].includes(job.act)) this.closed.add(job.quest);
      else this.skipped.add(job.quest);
    }
  }
  private async approach(job: Job, data: AutoData, ways: Ways, turn: number): Promise<boolean> {
    const leg = this.reach(data, ways).get(job.map)?.first;
    const { names } = await roads();
    if (!leg) throw new Error(`Chưa có đường đến ${names[job.map] ?? "nơi làm nhiệm vụ"}.`);
    const goal = names[job.map] ?? "bản đồ khác";
    const from = this.scene.mapId;
    if (leg.by === "foot") {
      this.say(this.settings.rides && !this.hasScroll ? `Trong túi không có Tiêu Diêu Phù, đi bộ đến ${goal}…` : `Đang đi bộ đến ${goal}…`);
      await this.scene.travel({ map: leg.to });
    }
    else if (leg.by === "scroll") { this.say(`Dùng Tiêu Diêu Phù đến ${names[leg.to] ?? "bản đồ khác"}…`); await this.order("scroll", () => this.session.fly(leg.to)); }
    else {
      this.say(`Nhờ NPC đưa đến ${goal}…`);
      await this.walkTo(data, leg.npc, turn);
      await this.order("service", () => this.session.service(leg.npc, leg.choice));
    }
    await this.until(() => this.scene.mapId !== from && this.scene.overview !== undefined, leg.by === "foot" ? LONGEST_WAY : ARRIVAL, turn, leg.by === "foot");
    return false;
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
        await this.order("take", () => session.takeQuest(job.quest, job.npc), () => session.quests.has(job.quest));
        await this.until(() => session.quests.has(job.quest), SLOW, turn, false, "NPC không giao nhiệm vụ này.");
        /** What the giver hands over counts too, and it comes after the quest. */
        await this.readQuests();
        return true;
      case "finish":
        this.say(`Đi trả: ${name}`);
        if (freePlace(session.things, pagesOf(session.self), 0) === undefined) throw new Finished("Túi đầy, tự động đã dừng.");
        if (this.wouldGive(job.quest)) { this.skipped.add(job.quest); this.say(`Bỏ qua ${name}: trả nhiệm vụ này sẽ mất pet bạn đang có.`); return true; }
        await this.walkTo(data, job.npc, turn);
        await this.ask("finish", () => session.finishQuest(job.quest, job.npc));
        this.closeLoop(data, data.rounds[job.quest]);
        this.handedIn(job.quest);
        await this.readQuests();
        await this.readPoints();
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
        await session.unlock(coinsFor(job.good, session.pay)).catch(() => { throw new Finished("Tiền dùng để mua đang khóa, tự động đã dừng."); });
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
          session, map: () => scene.mapId, say: (words) => this.say(words), ask: (call, run) => this.ask(call, run), order: (call, run) => this.order(call, run), walkTo: (npc) => this.walkTo(data, npc, turn),
          arrive: (from) => this.until(() => scene.mapId !== from && scene.overview !== undefined, ARRIVAL, turn, false),
          fight: async (late) => { await this.until(() => this.fight.fighting, SLOW, turn, false, late, true); await this.afterFight(turn); },
        });
        if (!more) this.closed.add(job.quest);
        return true;
      }
      case "board":
      case "handbook":
      case "sweep":
      case "claim":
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
    await this.order("click", () => this.session.clickNpc(`npc${npc}`));
    await this.until(() => this.fight.fighting, SLOW, turn, false, "Không mở được trận.", true);
    const stands = await this.afterFight(turn);
    await this.readQuests();
    if (!stands) throw new Error("Thua trận này.");
    if (this.progress(quest) === before) throw new Error("Đánh xong nhưng nhiệm vụ không tiến triển.");
    return true;
  }
  private progress(quest: number): number {
    const one = this.session.quests.get(quest);
    return one ? one.state * 1000 + one.steps.reduce((sum, { done }) => sum + done, 0) : -1;
  }
  /** The next round may bring the same quest, so nothing is held against it. */
  private handedIn(quest: number): void {
    this.falls = 0;
    this.skipped.delete(quest);
    for (const key of [...this.fails.keys()]) if (key.endsWith(` ${quest}`)) this.fails.delete(key);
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
    if (!(await this.reachHeight(this.scene.fightsAloft(job.map), turn))) { this.skipped.add(job.quest); this.say(`Bỏ qua ${name}: quái ở đây chỉ gặp khi bay, cần cấp 50 và trang bị phi hành.`); return; }
    this.say(job.act === "catch" ? `Đang tìm pet để bắt: ${name}` : `Đang săn quái: ${name}`);
    const { me, width, height } = this.scene.overview!;
    const [angle, far] = [Math.random() * 2 * Math.PI, STEP + Math.random() * SPREAD];
    const inside = (value: number, size: number): number => Math.round(Math.min(size - 20, Math.max(20, value)));
    await this.scene.travel({ map: job.map, at: [inside(me[0] + Math.cos(angle) * far, width), inside(me[1] + Math.sin(angle) * far, height)] });
    await this.settle(turn);
  }
  /** Monsters of the air are met only in flight, those of the ground only on foot. */
  private async reachHeight(aloft: boolean, turn: number): Promise<boolean> {
    if (this.scene.flying === aloft) return true;
    this.scene.changeFlight();
    for (const end = Date.now() + SLOW; this.scene.flying !== aloft && Date.now() < end;) await this.look(turn);
    return this.scene.flying === aloft;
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
  private get isDown(): boolean { return this.session.isDown; }
  /** Gets a fallen character up at the safe place of the map, which costs nothing. */
  private async standUp(turn: number): Promise<void> {
    this.falls += 1;
    this.say(`Đã gục ngã (lần ${this.falls}): về nơi an toàn rồi đi tiếp.`);
    await this.ask("safe", () => this.fight.goSafe());
    await this.until(() => !this.isDown, SLOW, turn, false, "Chưa hồi sinh được.", true);
    if (this.falls >= MOST_FALLS) throw new Finished(`Thua ${MOST_FALLS} trận mà chưa trả thêm được nhiệm vụ nào, tự động đã dừng.`);
  }
  /** True when the character still stands. */
  private async afterFight(turn: number): Promise<boolean> {
    while (this.fight.fighting) await this.look(turn, true);
    /** The numbers after the fight come a moment later. */
    await pause(TICK * 2);
    if (turn !== this.turn) throw new Interrupted();
    if (!this.isDown) return true;
    await this.standUp(turn).catch((error: unknown) => { throw error instanceof Interrupted || error instanceof Finished ? error : new Finished(`${wordsOf(error)} Tự động đã dừng.`); });
    return false;
  }

  /** Fills life and mana of the character and the fighting pet when one of them runs low, which costs nothing. */
  private async stayWell(turn: number): Promise<void> {
    if (this.isDown) return this.standUp(turn);
    const { session, settings } = this;
    const pet = [...session.pets.values()].find((one) => idOf(one) === session.pet);
    const low = (about: Dict, now: string, most: string): boolean => numberOf(about, most) > 0 && numberOf(about, now) / numberOf(about, most) < settings.heal;
    const isLow = [session.self, pet ? numbersOf(pet) : {}].some((about) => low(about, "currentHp", "finalHp") || low(about, "currentMp", "finalMp"));
    if (!isLow) return;
    this.say("Hồi đầy máu và mana.");
    /** Without it the run still goes on, a fight heals too. */
    await this.ask("heal", () => session.healFull()).catch(() => undefined);
  }
}
