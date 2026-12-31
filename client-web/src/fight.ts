/** Runs a fight: asks the player for orders, sends them, plays the answer, and shows what the fight brought. */
import { stateTip } from "./ui/tips.ts";
import { askRevive, BattleBar, type Command, type Plain, type Side } from "./ui/battle.ts";
import { button } from "./ui/frame.ts";
import { TargetList } from "./ui/targetList.ts";
import { every, later } from "./clock.ts";
import { potions } from "./ui/data.ts";
import { at, make, wordsOf } from "./ui/dom.ts";
import { see } from "./ui/itemView.ts";
import type { FightWindows } from "./ui/forFight.ts";
import { portraitOf } from "./world/look.ts";
import { hueFilter } from "./world/hue.ts";
import { drinkersOf, medicines, reserves, type Medicine, type Potions } from "./game/aids.ts";
import { deedFor, MOST_ROUNDS, planOf, type Lack } from "./game/autoFight.ts";
import { numberOf } from "./game/hero.ts";
import type { SkillKinds } from "./game/effects.ts";
import type { Quick } from "./game/quick.ts";
import { nextMedicine, type Field, type Row } from "./game/tactics.ts";
import type { Owned } from "./game/items.ts";
import { idOf, isFighting, skillPlaces, whyNotFight, type Pet } from "./game/pets.ts";
import type { Arena } from "./world/arena.ts";
import type { Scene } from "./world/scene.ts";
import { Action, anyEnemy, areaOf, dict, goalsOf, isOurs, lackFor, leadsOf, lowerLevel, NOBODY, reaches, type Deed, type Fighter, type Opening, type Order, type Script, type Skill, type Standing } from "./game/battle.ts";
import type { FightEvents, Learned, Session } from "./game/session.ts";

/** The player has 25 seconds, as in the original; the server itself waits for 30. */
const THINKING = 25;
/** The server drops the same call when it comes again this soon. */
const ORDER_PAUSE = 1150;
/** After this many tries the fight is simply won, well before its last round. */
const MOST_THROWS = 12;
/** What the server is told when a fight of others, or a film of an old one, is left. */
const [QUIT, FILM_END] = ["quitWatch", "battleReplayEnd"] as const;
type Leaving = typeof QUIT | typeof FILM_END;
const FOR_SELF = new Set([1, 2, 3]);
const USABLE = 1;
type SkillRow = readonly [name: string, icon: string, kind: number, target: number, mp: number, sp: number, type?: number, area?: number, targets?: number, hp?: number];
type StateRow = readonly [name: string, icon: string];
interface Words { readonly skills: Readonly<Record<string, SkillRow>>; readonly states: Readonly<Record<string, StateRow>>; readonly effects: SkillKinds }
const NO_WORDS: Words = { skills: {}, states: {}, effects: {} };
const LACKS: Readonly<Record<Lack, string>> = { mp: "MP", hp: "HP", both: "HP và MP" };
const DRINK = 7;
/** The last step of who flees: the figure fades away. */
const FLED = 10170;
const STAY: Order = { tid: NOBODY, action: Action.defend, id: NOBODY, level: NOBODY };
interface Drink { readonly place: number; readonly target: number; readonly thing: number }
type Aim = { readonly kind: "skill"; readonly skill: Skill } | { readonly kind: "item"; readonly thing: number; readonly goals: readonly number[] } | { readonly kind: "catch" };
const PLAIN_BLOW = { action: Action.attack, id: NOBODY, level: NOBODY } as const;
const rowOf = ({ kind }: Fighter): Row => (kind === "hero" ? "hero" : "pet");

export async function loadWords(): Promise<Words> {
  const [skills, states, effects] = await Promise.all(["skills", "states", "effects"].map(async (name) => {
    const answer = await fetch(`/art/data/${name}.json`);
    if (!answer.ok) throw new Error(`Chưa có dữ liệu ${name}.`);
    return answer.json() as Promise<unknown>;
  }));
  return { skills: skills as Words["skills"], states: states as Words["states"], effects: effects as SkillKinds };
}

export class Fight implements FightEvents {
  private words = NO_WORDS;
  private arena: Arena | undefined;
  private bar: BattleBar | undefined;
  private targets: TargetList | undefined;
  /** Set while one only looks on. In a film the own pets fight too, and still nobody asks for orders. */
  private watching: Leaving | undefined;
  private leave: HTMLElement | undefined;
  private guest = false;
  private leads: ReadonlySet<number> = new Set();
  private hasFled = false;
  private orders: readonly Order[] = [];
  private actor: Fighter | undefined;
  private aiming: Aim | undefined;
  private isAuto = false;
  private isChosen = false;
  /** The creature the automatic player wants alive, by its number. */
  wanted: number | undefined;
  private throws = 0;
  /** Set while the automatic player sees to a fallen character by itself. */
  standsUp = false;
  /** Set while the assistant for quests runs: the part of the life below which the character takes medicine. Everything else is done as the window "Tự động chiến đấu" says. */
  assistant: { readonly heal: number } | undefined;
  private rounds = 0;
  /** Medicine the character may take by its level. It is looked up before it is needed. */
  private drinkable: ReadonlySet<number> = new Set();
  /** Told when the automatic mode is switched, so every button shows it. */
  onAuto: (on: boolean) => void = () => undefined;
  private medicine: Potions = {};
  private drinks: readonly Drink[] = [];
  private orderedAt = 0;
  private stopClock: () => void = () => undefined;
  /** Who only defends while the fight goes by itself. As in the original this is forgotten when the game is left. */
  guards: Readonly<Record<Row, boolean>> = { hero: false, pet: false };

  constructor(private readonly session: Session, private readonly scene: Scene, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly windows: FightWindows) {
    loadWords().then((words) => { this.words = words; }, (error: unknown) => console.warn(wordsOf(error)));
    potions().then((all) => { this.medicine = all; }, (error: unknown) => console.warn(wordsOf(error)));
  }

  /** A fight of others: nobody here gives orders, and it can be left at any time. */
  watch(opening: Opening): void { this.lookOn(opening, QUIT); }
  /** A fight from before, shown once more (onBattleReplay). */
  replay(opening: Opening): void { this.lookOn(opening, FILM_END); }
  private lookOn(opening: Opening, leaving: Leaving): void {
    this.start(opening, leaving);
    this.bar?.remove();
    this.bar = undefined;
    this.targets?.remove();
    this.targets = undefined;
    this.scene.onLook = () => undefined;
    const away = button("Thoát", "pay", () => { this.session.sendOnly(leaving); this.stop(true); });
    this.leave = make("div", "quit-watch", at(make("b", "", "Thoát"), 0, 10, 127, 18), at(away, 42, 34, 45, 20));
    this.ui.append(this.leave);
  }
  watched(): void { if (this.watching) this.stop(true); }
  start(opening: Opening, leaving?: Leaving): void {
    this.stop();
    this.watching = leaving;
    this.throws = 0;
    this.hasFled = false;
    void this.readMedicines();
    this.guest = opening.guest;
    this.leads = leadsOf(opening.fighters);
    /** As in the original, a character fights in the figure it has on the map. */
    const fighters = opening.fighters.map((one) => {
      const known = one.kind === "hero" ? this.scene.aboutOf(one.id) : undefined;
      return known ? { ...one, look: known.look, hue: known.hue ?? 0 } : one;
    });
    const arena = this.scene.openArena({ ...opening, fighters }, (id) => this.stateIcon(id), this.words.effects);
    arena.onPick = (place) => this.pick(place);
    arena.reachOf = (place) => this.reachOf(place);
    this.arena = arena;
    this.ui.classList.add("in-fight");
    this.bar = new BattleBar(this.ui, { command: (name) => this.command(name), auto: (on) => this.setAuto(on), report: () => this.report() });
    this.bar.setAuto(this.auto, this.rounds);
    this.targets = new TargetList(this.ui, {
      pick: (place) => this.pick(place),
      look: (place) => { if (place === undefined) arena.lookAway(); this.bar?.look(place === undefined ? undefined : arena.lookAtPlace(place)); },
    });
    arena.onStates = (who, states) => {
      if (who.kind !== "hero" || who.id !== this.session.me) return;
      this.bar?.states(states.flatMap(({ id, rounds }) => { const picture = this.stateIcon(id); return picture ? [{ picture, name: this.stateRow(id)![0], tell: () => this.tellState(id, rounds) }] : []; }));
    };
    this.scene.onLook = (who) => this.bar?.look(who);
    this.newRound();
  }
  script(script: Script): void {
    const { arena } = this;
    if (!arena) return;
    this.rest();
    this.countDrinks(script);
    this.tellCatch(script);
    this.hasFled ||= this.fleesFromGroup(script);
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
    this.arena?.settle();
    if (this.watching) return;
    const [hero, pet] = [this.mine("hero"), this.mine("pet")];
    if (!hero && !pet) return;
    if (!this.auto) this.countDown(THINKING);
    if (hero) return this.ask(hero.about);
    this.orders = [STAY];
    this.ask(pet!.about);
  }
  private ask(actor: Fighter): void {
    this.shut();
    this.actor = actor;
    this.aiming = undefined;
    /** As in the original, the automatic player shows no orders. */
    if (this.auto) return this.repeatSoon(actor);
    this.bar!.turn({ who: actor.name, hero: actor.kind === "hero" });
    this.arena!.mark(this.all.filter(({ about, alive }) => alive && !isOurs(about.place, this.guest) && reaches(actor.place, about.place, this.all)).map(({ about }) => about.place));
    this.showTargets();
  }
  /** The faces to choose from. Whom the order may not go to is pale. */
  private showTargets(): void {
    const faces = (this.arena?.report ?? []).map(({ about, hp }) => ({ place: about.place, name: about.name, picture: portraitOf(about.icon ?? ""), tint: hueFilter(about.hue), may: (this.reachOf(about.place) ?? []).length > 0, fallen: hp <= 0 }));
    this.targets?.show(faces, this.guest);
  }
  private repeatSoon(actor: Fighter): void {
    later(() => {
      if (this.actor !== actor) return;
      if (this.auto) return this.repeat(actor);
      this.countDown(THINKING);
      this.ask(actor);
    }, Math.max(0, this.orderedAt + ORDER_PAUSE - Date.now()));
  }
  private skillsOf(actor: Fighter): readonly Skill[] {
    return this.usable(actor.kind === "hero" ? "hero" : "pet", Number(actor.id));
  }
  /** Skills one can use in a fight: of the character, or of a pet, the fighting one unless told otherwise. */
  usable(row: Row, id = this.session.pet): readonly Skill[] {
    const pet = row === "pet" ? this.session.pets.get(id) : undefined;
    const learned: readonly Learned[] = row === "hero" ? this.session.learned : pet ? skillPlaces(pet).filter((one) => one > 0).map((one) => ({ id: one, level: 1 })) : this.session.petLearned;
    return learned.flatMap(({ id, level }) => {
      const row = this.words.skills[id];
      return row && row[2] === USABLE ? [{ id, level, name: row[0], icon: row[1] ? `/art/icons/${row[1]}` : "", target: row[3], mp: row[4], sp: row[5], hp: row[9] ?? 0, type: row[6] ?? 0, close: row[6] === CLOSE, area: row[7] ?? 0, targets: row[8] ?? 1 }] : [];
    });
  }

  private choose(skill: Skill): void {
    const { actor } = this;
    if (!actor) return;
    const goals = goalsOf(skill, actor, this.all, this.guest);
    if (FOR_SELF.has(skill.target)) return this.order({ tid: goals[0] ?? actor.place, action: Action.skill, id: skill.id, level: skill.level });
    this.shut();
    this.aiming = { kind: "skill", skill };
    this.arena?.mark(goals);
    this.bar?.ask("skill", `${skill.name}: chọn mục tiêu`);
    this.showTargets();
  }
  private command(name: Command): void {
    this.shut();
    if (name === "skill") return this.offerSkills();
    if (name === "position") {
      if (!this.mine("pet")) { this.showTargets(); return this.tell("Cần có pet trong trận để đổi vị trí."); }
      return this.order({ tid: NOBODY, action: Action.position, id: NOBODY, level: NOBODY });
    }
    this.plain(name);
  }
  private lower(actor: Fighter, id: number): Skill | undefined {
    const row = actor.kind === "hero" ? this.words.skills[id] : undefined;
    return lowerLevel(this.skillsOf(actor), id, row && { name: row[0], target: row[3], mp: row[4], sp: row[5] });
  }
  /** The windows of the original: a press in them chooses for this turn. */
  private offerSkills(): void {
    const { actor } = this;
    if (!actor) return;
    const known = (id: number): Skill | undefined => this.skillsOf(actor).find((skill) => skill.id === id) ?? this.lower(actor, id);
    const why = (id: number): string | undefined => {
      const skill = known(id);
      return skill ? lackFor(skill, this.arena!.powerOf(actor.place)) : "Kỹ năng này không dùng được trong trận.";
    };
    const choice = { why, pick: (id: number): void => this.choose(known(id)!), away: () => this.back(actor) };
    this.aiming = undefined;
    this.bar?.ask("skill", "Chọn kỹ năng");
    if (actor.kind === "pet") this.windows.pets.serveFight(choice, this.skillsOf(actor)); else this.windows.skills.serveFight(choice);
  }
  /** After a window was closed without a choice, the plain blow is ready again, as in the original. */
  private back(actor: Fighter): void { if (this.actor === actor) this.ask(actor); }
  private shut(): void { this.targets?.hide(); for (const one of [this.windows.bag, this.windows.skills, this.windows.pets]) one.leaveFight(); }
  /** A place of the quick bar was pressed. */
  quick(quick: Quick): void {
    const { actor } = this;
    if (!actor) return this.tell("Chưa tới lượt.");
    if (quick.kind === "skill") {
      const skill = this.skillsOf(actor).find(({ id }) => id === quick.id);
      if (!skill) return this.tell(actor.kind === "pet" ? "Đang là lượt của pet." : "Chưa học kỹ năng này.");
      const lack = lackFor(skill, this.arena!.powerOf(actor.place));
      if (lack) return this.tell(lack);
      return this.choose(skill);
    }
    const thing = medicines(this.session.things, this.medicine, 1).find((one) => one.thing.template === quick.id)?.thing;
    if (!thing) return this.tell(this.session.pileOf(quick.id).count > 0 ? "Vật phẩm này không dùng được trong trận." : "Đã hết vật phẩm này.");
    this.take(actor, thing);
  }
  private medicineOf(thing: Owned): Medicine | undefined {
    if (thing.equipment) return undefined;
    const one = medicines(this.session.things, this.medicine, numberOf(this.session.self, "level")).find((other) => other.thing.template === thing.template);
    return one && { ...one, thing };
  }
  private whyNotTake(thing: Owned): string | undefined {
    const one = this.medicineOf(thing);
    if (!one) return "Vật phẩm này không dùng được trong trận.";
    return this.leftOf(one) < 1 ? "Đã hết vật phẩm này." : undefined;
  }
  private take(actor: Fighter, thing: Owned): void {
    const reason = this.whyNotTake(thing);
    if (reason) return this.tell(reason);
    const level = numberOf(this.session.self, "level");
    see(thing).then(({ row }) => { if (this.actor !== actor) return; if (row[3] > level) this.tell(`Cần cấp ${row[3]}.`); else this.drink(this.medicineOf(thing)!); }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  press(name: Command): void { this.bar?.press(name); }
  get fighting(): boolean { return this.arena !== undefined; }
  private leftOf({ thing }: Medicine): number { return thing.count - this.drinks.filter((one) => one.thing === thing.id).length; }
  private report(): readonly Side[] {
    const all = (this.arena?.report ?? []).map((one) => ({ ...one, face: portraitOf(one.about.icon ?? ""), marks: one.states.flatMap(({ id, rounds }) => { const row = this.stateRow(id); return row ? [{ name: row[0], picture: this.stateIcon(id), rounds, tell: () => this.tellState(id, rounds) }] : []; }) }));
    const side = (ours: boolean): Side["lines"] => all.filter(({ about }) => isOurs(about.place, this.guest) === ours);
    return [{ name: "Bên địch", lines: side(false) }, { name: "Bên ta", lines: side(true) }];
  }
  private plain(action: Plain): void {
    if (action === "item") return this.offerThings();
    if (action === "pet") return this.offerPets();
    if (action === "catch") {
      this.aiming = { kind: "catch" };
      this.bar?.ask("catch", "Chọn quái muốn bắt");
      this.showTargets();
      return;
    }
    const tid = action === "attack" ? anyEnemy(this.all, this.guest, this.actor?.place ?? NOBODY) : NOBODY;
    this.order({ tid, action: Action[action], id: action === "escape" ? 0 : NOBODY, level: NOBODY });
  }
  private offerThings(): void {
    const { actor } = this;
    if (!actor) return;
    this.aiming = undefined;
    this.arena?.mark([]);
    this.bar?.ask("item", "Chọn vật phẩm để dùng");
    this.windows.bag.serveFight({ of: "things", why: (thing) => this.whyNotTake(thing), pick: (thing) => this.take(actor, thing), away: () => this.back(actor) });
  }
  /** With one possible drinker nothing is asked, as with only the character on the field. */
  private drink({ thing, on }: Medicine): void {
    if (!this.actor) return;
    const goals = drinkersOf(on, this.all, this.guest);
    if (goals.length === 0) return this.tell(on === "fallen" ? "Không có ai cần hồi sinh." : "Không có ai dùng được vật phẩm này.");
    if (goals.length === 1) return this.give(thing.id, goals[0]!);
    this.shut();
    this.aiming = { kind: "item", thing: thing.id, goals };
    this.arena?.mark(goals);
    this.bar?.ask("item", "Chọn người dùng vật phẩm");
    this.showTargets();
  }
  private give(thing: number, target: number): void {
    const { actor } = this;
    if (!actor) return;
    this.drinks = [...this.drinks, { place: actor.place, target, thing }];
    this.order({ tid: target, action: Action.item, id: thing, level: NOBODY });
  }
  /** The bag is counted down only when the item really worked. A refused one shows an empty deed on its user. */
  private countDrinks({ rounds }: Script): void {
    const deeds = rounds.flat();
    for (const { place, target, thing } of this.drinks) if (deeds.some((deed) => worked(deed, place, target))) this.session.tookMedicine(thing);
    this.drinks = [];
  }
  /** Only the one who threw is told how likely it was, in the words of the original. */
  private tellCatch({ rounds }: Script): void {
    for (const { source } of rounds.flat()) {
      const failed = dict(source.catchF);
      if (String(failed.cid) !== this.session.me) continue;
      const rate = Math.floor(Number(failed.rate));
      if (rate > 0) this.tell(`Bạn có ${rate}% xác suất bắt được pet này, tiếp tục cố gắng nào.`);
      else if (rate === 0) this.tell(`Điểm bắt Pet của bạn là ${Math.floor(Number(failed.selfCatch))}, quá thấp nên không thể bắt Pet.`);
    }
  }
  private offerPets(): void {
    const { actor, session } = this;
    if (!actor) return;
    const level = numberOf(session.self, "level");
    const why = (pet: Pet): string | undefined => (isFighting(pet) ? "Pet này đang chiến đấu." : !reserves(session.pets).includes(pet) ? "Pet này đã hết tuổi thọ." : whyNotFight(pet, level) || undefined);
    this.aiming = undefined;
    this.arena?.mark([]);
    this.bar?.ask("pet", this.mine("pet") ? "Chọn pet vào thay" : "Chọn pet ra trận");
    this.windows.bag.serveFight({ of: "pets", why, pick: (pet) => this.swap(idOf(pet)), away: () => this.back(actor) });
  }
  /** The pet on the field leaves in this round, so it only stands by. The server still waits for a word for it. */
  private swap(pet: number): void {
    if (!this.actor) return;
    this.actor = undefined;
    this.orders = [...this.orders, { tid: NOBODY, action: Action.pet, id: pet, level: NOBODY }, ...(this.mine("pet") ? [STAY] : [])];
    this.send();
  }
  /** Whom the order now being given would reach from this place. Nobody when it cannot be aimed there, nothing when no order is asked for. */
  private reachOf(place: number): readonly number[] | undefined {
    const { actor, aiming, all, guest } = this;
    const other = all.find((one) => one.about.place === place);
    if (!actor || !other || this.auto) return undefined;
    if (aiming?.kind === "skill") return goalsOf(aiming.skill, actor, all, guest).includes(place) ? areaOf(aiming.skill, actor, place, all, guest, this.leads) : [];
    if (aiming?.kind === "item") return aiming.goals.includes(place) ? [place] : [];
    const isFoe = other.alive && !isOurs(place, guest);
    return isFoe && (aiming || reaches(actor.place, place, all)) ? [place] : [];
  }
  private pick(place: number): void {
    const { actor, aiming } = this;
    const other = this.all.find(({ about }) => about.place === place);
    if (!actor || !other) return;
    if (aiming?.kind === "skill") {
      const { skill } = aiming;
      if (goalsOf(skill, actor, this.all, this.guest).includes(place)) return this.order({ tid: place, action: Action.skill, id: skill.id, level: skill.level });
      if (skill.close && !isOurs(place, this.guest) && other.alive && !reaches(actor.place, place, this.all)) this.tell(COVERED);
      return;
    }
    if (aiming?.kind === "item") {
      if (aiming.goals.includes(place)) this.give(aiming.thing, place);
      return;
    }
    if (isOurs(place, this.guest) || !other.alive) return;
    if (aiming && other.about.level - CATCH_ABOVE >= numberOf(this.session.self, "level")) return this.tell("Pet cao hơn bạn 5 cấp, không thể bắt!");
    if (!aiming && !reaches(actor.place, place, this.all)) return this.tell(COVERED);
    this.order({ tid: place, action: aiming ? Action.catch : Action.attack, id: NOBODY, level: NOBODY });
  }
  /** Someone to catch, as long as it is worth trying. */
  private get prey(): number | undefined {
    if (this.wanted === undefined || this.throws >= MOST_THROWS) return undefined;
    return this.all.find(({ about, alive }) => alive && about.kind === "creature" && Number(about.id) === this.wanted)?.about.place;
  }
  /** The character catches while the pet guards itself, so nobody hurts the wanted one. */
  private hunt(actor: Fighter, prey: number): void {
    if (actor.kind !== "hero") return this.order(STAY);
    this.throws += 1;
    this.order({ tid: prey, action: Action.catch, id: NOBODY, level: NOBODY });
  }
  private async readMedicines(): Promise<void> {
    const level = numberOf(this.session.self, "level");
    const all = await Promise.all(medicines(this.session.things, this.medicine, level).map(async ({ thing }) => ((await see(thing)).row[3] <= level ? [thing.template] : [])));
    this.drinkable = new Set(all.flat());
  }
  /** The medicine of the assistant. True when it had an order for this turn. */
  private heals(actor: Fighter, heal: number): boolean {
    const drink = actor.kind === "hero" ? nextMedicine(this.bagNow, heal, actor, this.mine("pet")?.about, this.field) : undefined;
    if (drink) this.give(drink.medicine.thing.id, drink.target);
    return drink !== undefined;
  }
  private get bagNow(): readonly Medicine[] { return this.medicinesNow().filter((one) => this.drinkable.has(one.thing.template) && this.leftOf(one) > 0); }
  /** Every turn of the character takes one of the rounds. The last one is still fought, and the pet waits for a word then, as in the original. */
  private count(): void {
    this.rounds = this.assistant || this.session.fightsWhileStill ? MOST_ROUNDS : this.rounds - 1;
    if (this.rounds > 0) this.bar?.setAuto(true, this.rounds); else this.setAuto(false);
  }
  private repeat(actor: Fighter): void {
    if (actor.kind === "hero") this.count();
    const { prey } = this;
    if (prey !== undefined) return this.hunt(actor, prey);
    if (this.assistant && this.heals(actor, this.assistant.heal)) return;
    this.asPlanned(actor);
  }
  /** As in the original: first the cares of the window "Tự động chiến đấu", then its skill, otherwise a plain blow. */
  private asPlanned(actor: Fighter): void {
    const row = rowOf(actor);
    const settings = this.session.fightSettings(row) ?? {};
    const plan = planOf(settings, row, this.guards[row]);
    const now = (id: number): number => this.skillNow(row, id)?.id ?? id;
    const known = { ...plan, blow: now(plan.blow), cares: plan.cares.map((care) => (care.use?.kind === "skill" ? { ...care, use: { ...care.use, id: now(care.use.id) } } : care)) };
    const deed = deedFor(known, actor, { skills: this.skillsOf(actor), medicines: this.bagNow, field: this.field });
    if (deed.kind === "item") return this.give(deed.thing, deed.target);
    if (deed.kind === "skill") return this.order({ tid: deed.target, action: Action.skill, id: deed.skill.id, level: deed.skill.level });
    if (deed.kind === "strike" && deed.lack) this.tell(`${LACKS[deed.lack]} của ${row === "hero" ? "nhân vật" : "pet"} không đủ, hãy bổ sung!`);
    this.order(deed.kind === "guard" ? STAY : { ...PLAIN_BLOW, tid: anyEnemy(this.all, this.guest, actor.place) });
  }
  private get field(): Field {
    const arena = this.arena!;
    return { all: this.all, guest: this.guest, lifeOf: (place) => arena.lifeOf(place), powerOf: (place) => arena.powerOf(place) };
  }
  /** The skill as it is known now: one that went up a level has another number but the same name. */
  skillNow(row: Row, id: number): Skill | undefined {
    const usable = this.usable(row);
    return usable.find((one) => one.id === id) ?? usable.find(({ name }) => name === this.words.skills[id]?.[0]);
  }
  medicinesNow(): readonly Medicine[] { return medicines(this.session.things, this.medicine, numberOf(this.session.self, "level")); }

  private order(order: Order): void {
    const { actor } = this;
    if (!actor) return;
    this.orders = [...this.orders, order];
    this.actor = undefined;
    this.arena?.lookAway();
    const pet = actor.kind === "hero" && order.action !== Action.escape ? this.mine("pet") : undefined;
    if (pet) return this.ask(pet.about);
    this.send();
  }
  private send(): void {
    const { orders } = this;
    this.rest();
    this.orderedAt = Date.now();
    this.arena?.say("Đang chờ...");
    this.session.order(orders).catch((error: unknown) => { this.tell(wordsOf(error)); if (this.arena?.idle) this.newRound(); });
  }
  get auto(): boolean { return this.isAuto; }
  /** What the player chose, whatever the automatic player switched since. */
  get keepsAuto(): boolean { return this.isChosen; }
  /** As in the original it lasts through turns and fights for 150 rounds, and is forgotten when the game is left. The assistant switches it only for now. */
  setAuto(on: boolean, kept = true): void {
    this.isAuto = on;
    if (kept) this.isChosen = on;
    this.rounds = on ? MOST_ROUNDS : 0;
    this.bar?.setAuto(on, this.rounds);
    this.onAuto(on);
    if (on && this.actor) this.repeat(this.actor);
  }
  private countDown(seconds: number): void {
    this.stopClock();
    let left = seconds;
    this.bar?.time(left);
    this.stopClock = every(() => {
      left -= 1;
      this.bar?.time(left);
      if (left > 0) return;
      const late: Order = { tid: NOBODY, action: Action.timeout, id: NOBODY, level: NOBODY };
      this.orders = [...this.orders, late, ...(this.orders.length === 0 && this.mine("pet") ? [late] : [])];
      this.send();
    }, 1000);
  }
  private rest(): void {
    this.shut();
    this.stopClock();
    this.actor = undefined;
    this.aiming = undefined;
    this.arena?.mark([]);
    this.bar?.rest();
  }

  /** Who flees while others of the group are in the fight leaves the group too, as in the original. */
  private fleesFromGroup(script: Script): boolean {
    const heroes = this.all.filter(({ about }) => about.kind === "hero" && isOurs(about.place, this.guest));
    const own = heroes.find(({ about }) => about.id === this.session.me)?.about.place;
    return !this.watching && heroes.length > 1 && own !== undefined && script.rounds.some((round) => round.some(({ from, act }) => from === own && act === FLED));
  }
  private async finish(arena: Arena): Promise<void> {
    if (this.watching === FILM_END) this.session.sendOnly(FILM_END);
    if (this.watching) return this.stop(true);
    const hero = this.all.find(({ about }) => about.kind === "hero" && about.id === this.session.me);
    const fallen = hero !== undefined && arena.lifeOf(hero.about.place) <= 0;
    const { hasFled } = this;
    await this.session.endFight();
    this.stop(!fallen);
    if (hasFled) await this.session.ask("groupLeave").catch((error: unknown) => console.warn(wordsOf(error)));
    if (fallen && !this.standsUp) this.askRevive();
  }
  /** A character that fell can do nothing before it is on its feet again. */
  askRevive(): void {
    if (this.ui.querySelector(".revive")) return;
    const fail = (error: unknown): void => this.tell(wordsOf(error));
    const again = (error: unknown): void => { fail(error); this.askRevive(); };
    askRevive(this.ui, () => this.session.standIns, () => void this.session.revive().catch(again), () => void this.goSafe().catch(again));
  }
  /** False for a fallen character, which is asked again how it gets up. */
  standing(): boolean {
    if (!this.session.isDown) return true;
    if (!this.fighting && !this.standsUp) this.askRevive();
    return false;
  }
  async goSafe(): Promise<void> {
    this.ui.querySelector(".revive")?.remove();
    this.scene.place(this.session.me, ...await this.session.goSafe());
  }
  private stop(goOn = false): void {
    this.rest();
    this.scene.onLook = () => undefined;
    this.bar?.remove();
    this.bar = undefined;
    this.targets?.remove();
    this.targets = undefined;
    if (this.arena) this.scene.closeArena(goOn);
    this.arena = undefined;
    this.leave?.remove();
    [this.leave, this.watching] = [undefined, undefined];
    this.ui.classList.remove("in-fight");
  }
  private stateNumber(id: string): number { const number = Number(id); return number > LONG_STATE ? Math.floor(number / 10_000) : number; }
  private stateRow(id: string): StateRow | undefined {
    return this.words.states[this.stateNumber(id)];
  }
  /** What a state does and how long it still lasts, in the words of the original. */
  private tellState(id: string, rounds: number | undefined): Promise<HTMLElement> { return stateTip(this.stateNumber(id), rounds === undefined ? "Trong trận này" : `Lượt còn lại: ${rounds}`); }
  private stateIcon(id: string): string | undefined {
    const icon = this.stateRow(id)?.[1];
    return icon ? `/art/icons/${icon}` : undefined;
  }
}
/** A creature this many levels above the player cannot be caught. */
const CATCH_ABOVE = 5;
/** Larger numbers carry the turn in their last four digits. */
/** The type of skills struck by hand. */
const CLOSE = 1;
const COVERED = "Mục tiêu đứng sau con khác, từ hàng sau không đánh tới được.";
const LONG_STATE = 10_000_000;
const SIGNS = ["rSp", "buffAdd", "buffColDel", "hHp", "hMp"] as const;
function worked({ from, to, act, target }: Deed, user: number, goal: number): boolean {
  if (act !== DRINK || from !== user || to !== goal) return false;
  return to !== user || Number(target.rHp ?? 0) > 0 || Number(target.rMp ?? 0) > 0 || SIGNS.some((sign) => Boolean(target[sign]));
}
