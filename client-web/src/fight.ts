/** Runs a fight: asks the player for orders, sends them, plays the answer, and shows what the fight brought. */
import { askRevive, BattleBar, type Choice, type Plain } from "./ui/battle.ts";
import { number, potions } from "./ui/data.ts";
import { wordsOf } from "./ui/dom.ts";
import { see } from "./ui/itemView.ts";
import { portraitOf } from "./world/look.ts";
import { medicines, reserves, type Potions } from "./game/aids.ts";
import { numberOf } from "./game/hero.ts";
import { idOf, looksOf, nameOf, skillPlaces, whyNotFight } from "./game/pets.ts";
import type { Arena } from "./world/arena.ts";
import type { Scene } from "./world/scene.ts";
import { Action, anyEnemy, isOurs, mayAim, NOBODY, type Fighter, type Opening, type Order, type Script, type Skill, type Standing } from "./game/battle.ts";
import type { FightEvents, Learned, Session } from "./game/session.ts";

/** The player has 25 seconds, as in the original; the server itself waits for 30. */
const THINKING = 25;
const AUTO_PAUSE = 400;
const FOR_SELF = new Set([1, 2, 3]);
const USABLE = 1;
type SkillRow = readonly [name: string, icon: string, kind: number, target: number, mp: number];
type StateRow = readonly [name: string, icon: string];
interface Words { readonly skills: Readonly<Record<string, SkillRow>>; readonly states: Readonly<Record<string, StateRow>> }
const NO_WORDS: Words = { skills: {}, states: {} };
/** What an actor does when the automatic mode is on: the last order given by hand. */
type Habit = Pick<Order, "action" | "id" | "level">;
const DRINK = 7;
const STAY: Order = { tid: NOBODY, action: Action.defend, id: NOBODY, level: NOBODY };
interface Drink { readonly place: number; readonly thing: number }
const PLAIN_BLOW: Habit = { action: Action.attack, id: NOBODY, level: NOBODY };

export async function loadWords(): Promise<Words> {
  const [skills, states] = await Promise.all(["skills", "states"].map(async (name) => {
    const answer = await fetch(`/art/data/${name}.json`);
    if (!answer.ok) throw new Error(`Chưa có dữ liệu ${name}.`);
    return answer.json() as Promise<unknown>;
  }));
  return { skills: skills as Words["skills"], states: states as Words["states"] };
}

export class Fight implements FightEvents {
  private words = NO_WORDS;
  private arena: Arena | undefined;
  private bar: BattleBar | undefined;
  private guest = false;
  private orders: readonly Order[] = [];
  private actor: Fighter | undefined;
  private aiming: Skill | "catch" | undefined;
  private auto = false;
  private medicine: Potions = {};
  private drinks: readonly Drink[] = [];
  private timer = 0;
  private readonly habits = new Map<Fighter["kind"], Habit>();

  constructor(private readonly session: Session, private readonly scene: Scene, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    loadWords().then((words) => { this.words = words; }, (error: unknown) => console.warn(wordsOf(error)));
    potions().then((all) => { this.medicine = all; }, (error: unknown) => console.warn(wordsOf(error)));
  }

  start(opening: Opening): void {
    this.stop();
    this.guest = opening.guest;
    /** As in the original, a character fights in the figure it has on the map. */
    const fighters = opening.fighters.map((one) => {
      const known = one.kind === "hero" ? this.scene.aboutOf(one.id) : undefined;
      return known ? { ...one, look: known.look, hue: known.hue ?? 0 } : one;
    });
    const arena = this.scene.openArena({ ...opening, fighters }, (id) => this.stateIcon(id));
    arena.onPick = (place) => this.pick(place);
    this.arena = arena;
    this.bar = new BattleBar(this.ui, { skill: (skill) => this.choose(skill), plain: (action) => this.plain(action), auto: (on) => this.setAuto(on) });
    this.bar.setAuto(this.auto);
    this.newRound();
  }
  script(script: Script): void {
    const { arena } = this;
    if (!arena) return;
    this.rest();
    this.countDrinks(script);
    arena.run(script).then(() => {
      if (this.arena !== arena) return undefined;
      if (script.ended) return this.finish(arena);
      if (arena.idle) this.newRound();
      return undefined;
    }).catch((error: unknown) => { this.stop(); this.tell(wordsOf(error)); });
  }

  private get all(): readonly Standing[] { return this.arena?.standing ?? []; }
  private mine(kind: Fighter["kind"]): Standing | undefined {
    const { me } = this.session;
    return this.all.find(({ about, alive }) => alive && about.kind === kind && (kind === "hero" ? about.id : about.owner) === me);
  }
  private newRound(): void {
    this.orders = [];
    this.drinks = [];
    const [hero, pet] = [this.mine("hero"), this.mine("pet")];
    if (!hero && !pet) return;
    this.countDown(THINKING);
    if (hero) return this.ask(hero.about);
    this.orders = [STAY];
    this.ask(pet!.about);
  }
  private ask(actor: Fighter): void {
    this.actor = actor;
    this.aiming = undefined;
    const mana = this.arena!.manaOf(actor.place);
    this.bar!.turn({ who: actor.name, skills: this.skillsOf(actor), mana, hero: actor.kind === "hero" });
    this.arena!.mark(this.all.filter(({ about, alive }) => alive && !isOurs(about.place, this.guest)).map(({ about }) => about.place));
    if (this.auto) setTimeout(() => { if (this.auto && this.actor === actor) this.repeat(actor); }, AUTO_PAUSE);
  }
  private skillsOf(actor: Fighter): readonly Skill[] {
    const pet = actor.kind === "pet" ? this.session.pets.get(Number(actor.id)) : undefined;
    const learned: readonly Learned[] = actor.kind === "hero" ? this.session.learned : pet ? skillPlaces(pet).filter((id) => id > 0).map((id) => ({ id, level: 1 })) : this.session.petLearned;
    return learned.flatMap(({ id, level }) => {
      const row = this.words.skills[id];
      return row && row[2] === USABLE ? [{ id, level, name: row[0], icon: row[1] ? `/art/icons/${row[1]}` : "", target: row[3], mp: row[4] }] : [];
    });
  }

  private choose(skill: Skill): void {
    const { actor } = this;
    if (!actor) return;
    const goals = this.all.filter((other) => mayAim(skill.target, actor, other, this.guest)).map(({ about }) => about.place);
    if (FOR_SELF.has(skill.target)) return this.order({ tid: goals[0] ?? actor.place, action: Action.skill, id: skill.id, level: skill.level });
    this.aiming = skill;
    this.arena?.mark(goals);
    this.bar?.ask(`${skill.name}: chọn mục tiêu`, skill.id);
  }
  private plain(action: Plain): void {
    if (action === "item") return void this.offerMedicines().catch((error: unknown) => this.tell(wordsOf(error)));
    if (action === "pet") return this.offerPets();
    if (action === "catch") {
      this.aiming = "catch";
      this.bar?.ask("Chọn quái muốn bắt");
      return;
    }
    const tid = action === "attack" ? anyEnemy(this.all, this.guest) : NOBODY;
    this.order({ tid, action: Action[action], id: action === "escape" ? 0 : NOBODY, level: NOBODY });
  }
  private async offerMedicines(): Promise<void> {
    const { actor, session } = this;
    if (!actor) return;
    const level = numberOf(session.self, "level");
    const taken = this.orders.length > 0 ? this.drinks : [];
    const all = await Promise.all(medicines(session.things, this.medicine, level).map(async ({ thing, life, mana }): Promise<Choice> => {
      const { item, row } = await see(thing);
      const left = thing.count - taken.filter((one) => one.thing === thing.id).length;
      const note = row[3] > level ? `Cấp ${row[3]}` : life > 0 ? `+${number.format(life)} HP` : `+${number.format(mana)} MP`;
      return { ...item, count: left, note, barred: row[3] > level || left < 1, choose: () => this.drink(thing.id) };
    }));
    if (this.actor !== actor) return;
    this.aiming = undefined;
    this.arena?.mark([]);
    this.bar?.offer(all.length > 0 ? "Chọn thuốc để dùng" : "Trong túi không có thuốc dùng được trong trận", all, () => this.ask(actor));
  }
  private drink(thing: number): void {
    const { actor } = this;
    if (!actor) return;
    this.drinks = [...this.drinks, { place: actor.place, thing }];
    this.order({ tid: actor.place, action: Action.item, id: thing, level: NOBODY });
  }
  /** The bag is counted down only when the medicine really worked. */
  private countDrinks({ rounds }: Script): void {
    for (const { place, thing } of this.drinks) {
      const worked = rounds.flat().some(({ from, to, act, target }) => act === DRINK && from === place && to === place && (Number(target.rHp ?? 0) > 0 || Number(target.rMp ?? 0) > 0));
      if (worked) this.session.tookMedicine(thing);
    }
    this.drinks = [];
  }
  private offerPets(): void {
    const { actor, session } = this;
    if (!actor) return;
    const [level, now] = [numberOf(session.self, "level"), this.mine("pet")];
    const choices = reserves(session.pets).map((pet): Choice => ({
      name: nameOf(pet), note: `Cấp ${numberOf(pet, "level")}`, picture: portraitOf(String(looksOf(pet).iconCode ?? "")) ?? "", quality: "common", count: 1,
      barred: whyNotFight(pet, level) !== "", choose: () => this.swap(idOf(pet)),
    }));
    this.aiming = undefined;
    this.arena?.mark([]);
    this.bar?.offer(choices.length > 0 ? (now ? "Chọn pet vào thay" : "Chọn pet ra trận") : "Không có pet nào khác để ra trận", choices, () => this.ask(actor));
  }
  /** The pet on the field leaves in this round, so it only stands by. The server still waits for a word for it. */
  private swap(pet: number): void {
    if (!this.actor) return;
    this.actor = undefined;
    this.orders = [...this.orders, { tid: NOBODY, action: Action.pet, id: pet, level: NOBODY }, ...(this.mine("pet") ? [STAY] : [])];
    this.send();
  }
  private pick(place: number): void {
    const { actor, aiming } = this;
    const other = this.all.find(({ about }) => about.place === place);
    if (!actor || !other) return;
    if (aiming && aiming !== "catch") {
      if (mayAim(aiming.target, actor, other, this.guest)) this.order({ tid: place, action: Action.skill, id: aiming.id, level: aiming.level });
      return;
    }
    if (isOurs(place, this.guest) || !other.alive) return;
    this.order({ tid: place, action: aiming === "catch" ? Action.catch : Action.attack, id: NOBODY, level: NOBODY });
  }
  /** Does the last thing again; a plain blow when the mana or the target is missing. */
  private repeat(actor: Fighter): void {
    const habit = this.habits.get(actor.kind) ?? PLAIN_BLOW;
    const skill = this.skillsOf(actor).find(({ id }) => habit.action === Action.skill && id === habit.id);
    const goals = skill ? this.all.filter((other) => mayAim(skill.target, actor, other, this.guest)).map(({ about }) => about.place) : [];
    const enemy = anyEnemy(this.all, this.guest);
    if (!skill || skill.mp > this.arena!.manaOf(actor.place) || goals.length === 0) return this.order({ ...PLAIN_BLOW, tid: enemy });
    this.order({ ...habit, tid: goals.includes(enemy) ? enemy : goals.includes(actor.place) ? actor.place : goals[0]! });
  }

  private order(order: Order): void {
    const { actor } = this;
    if (!actor) return;
    if (order.action === Action.attack || order.action === Action.skill) this.habits.set(actor.kind, { action: order.action, id: order.id, level: order.level });
    this.orders = [...this.orders, order];
    this.actor = undefined;
    const pet = actor.kind === "hero" && order.action !== Action.escape ? this.mine("pet") : undefined;
    if (pet) return this.ask(pet.about);
    this.send();
  }
  private send(): void {
    const { orders } = this;
    this.rest();
    this.session.order(orders).catch((error: unknown) => { this.tell(wordsOf(error)); if (this.arena?.idle) this.newRound(); });
  }
  private setAuto(on: boolean): void {
    this.auto = on;
    if (on && this.actor) this.repeat(this.actor);
  }
  private countDown(seconds: number): void {
    clearInterval(this.timer);
    let left = seconds;
    this.bar?.time(left);
    this.timer = window.setInterval(() => {
      left -= 1;
      this.bar?.time(left);
      if (left > 0) return;
      const late: Order = { tid: NOBODY, action: Action.timeout, id: NOBODY, level: NOBODY };
      this.orders = [...this.orders, late, ...(this.orders.length === 0 && this.mine("pet") ? [late] : [])];
      this.send();
    }, 1000);
  }
  private rest(): void {
    clearInterval(this.timer);
    this.actor = undefined;
    this.aiming = undefined;
    this.arena?.mark([]);
    this.bar?.rest();
  }

  private async finish(arena: Arena): Promise<void> {
    const hero = this.all.find(({ about }) => about.kind === "hero" && about.id === this.session.me);
    const fallen = hero !== undefined && arena.lifeOf(hero.about.place) <= 0;
    const prize = await this.session.endFight();
    this.stop(!fallen);
    const number = new Intl.NumberFormat("vi-VN");
    const parts = [prize.exp > 0 && `${number.format(prize.exp)} kinh nghiệm`, prize.money > 0 && `${number.format(prize.money)} tiền`, prize.things > 0 && `${prize.things} vật phẩm`].filter(Boolean);
    if (prize.won) this.tell(parts.length > 0 ? `Thắng trận. Nhận ${parts.join(", ")}.` : "Thắng trận.");
    if (!fallen) return;
    const fail = (error: unknown): void => this.tell(wordsOf(error));
    askRevive(this.ui, () => void this.session.revive().catch(fail), () => void this.session.goSafe().catch(fail));
  }
  private stop(goOn = false): void {
    this.rest();
    this.bar?.remove();
    this.bar = undefined;
    if (this.arena) this.scene.closeArena(goOn);
    this.arena = undefined;
  }
  private stateIcon(id: string): string | undefined {
    const number = Number(id);
    const icon = this.words.states[number > LONG_STATE ? Math.floor(number / 10_000) : number]?.[1];
    return icon ? `/art/icons/${icon}` : undefined;
  }
}
/** Larger numbers carry the turn in their last four digits. */
const LONG_STATE = 10_000_000;
