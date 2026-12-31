/** The stage of a fight: two sides on 20 places over the darkened map, and the rounds played one after the other. */
import { pause } from "../clock.ts";
import { Container, Graphics, type Ticker } from "pixi.js";
import { dict, isOurs, missed, spreads, walksUp, type Deed, type Fighter, type Opening, type Script, type Standing } from "../game/battle.ts";
import { effectOf, looksOf, medicineEffect, type Effect, type Layer, type Placed, type Shot, type SkillKinds } from "../game/effects.ts";
import { runsOn, withoutDetours } from "../game/followUp.ts";
import { fightLook, FighterView, PACE, playedOn, type Lasting } from "./fighter.ts";
import { facing } from "./ground.ts";
import { sheetOf } from "./look.ts";
import { loadSheet } from "./sheet.ts";
import { SkillBoard } from "./skillBoard.ts";

const [WIDTH, HEIGHT] = [900, 570];
const BIGGEST = 1.5;
/** On a screen this low the order bar gets its own strip below the fighters. */
const LOW = 480;
const BAR_ROOM = 60;
/** The places of the original, in dots of its 900 by 570 stage: the other side first, then ours. */
export const PLACES: readonly (readonly [number, number])[] = [
  [225, 245], [282, 187], [168, 302], [347, 133], [111, 359], [306, 283], [364, 225], [249, 347], [431, 166], [184, 410],
  [685, 406], [628, 458], [744, 347], [567, 518], [810, 292], [602, 370], [546, 424], [663, 313], [491, 474], [728, 259],
];
/** Dots a second: the steps of the original at its 24 pictures a second. */
const FAST = 1392;
const WALK = 240;
const SHIFT = 360;
const FLEE = 72;
/**
 * The original jumps aside and back without anything between (`EnterFrameMove`): two of its 24 pictures a second stand aside, and one more
 * passes at home before the next deed. One jump is one whole step of the battle pace, 58 points aslant, though the script asks for 30 by 30.
 */
const Dodge = { step: 58 * Math.SQRT1_2, aside: 2 / 24, after: 1 / 24 } as const;
/** The whole field jumps with a critical hit, one of these for each picture. */
const SHAKE = [3, -2, 1] as const;
const SHAKE_STEP = 1 / 24;
const START_TITLE = "Bắt Đầu";
/** Somebody who stands up again: from this to that, in this time, then whole. */
const Rising = { from: 0.8, to: 0.4, seconds: 0.8 } as const;
const CLOSE = 60;
const STEP_ASIDE = 30;
const FADE = 1;
/** On an upright phone the orders lie below, so the field stands higher. */
const UPRIGHT = 0.4;
/** The next blow of a chain is told at most this many rounds after the one before. */
const NEXT_BLOW = 3;
/** Bolts drawn anew fly slower than those of the original, so that they are seen. The owner chose the number. */
const AIMED_SLOWER = 1.8;
/**
 * One more blow of a chain, in milliseconds: the name stands alone for `named`, the cast, and `lands` later the blow or its bolt.
 * `first` and `next` are how long the picture of the first and of a further blow is waited for when a chain follows.
 * `rest` is the breath after a skill, before the name of the next one. The owner asked for it.
 */
export const Beat = { named: 320, lands: 70, first: 600, next: 420, rest: 220 } as const;
/** The ribbon from the struck back to the caster: when it leaves, in milliseconds, and how much slower than a bolt it flies. */
const Returning = { after: 260, slower: 9 } as const;
/** Where on the way to the other a ghost stays behind, as parts of it. */
const LEFT_BEHIND = [0.05, 0.35, 0.65, 0.95] as const;
/** Where the mouth of a gun is while it is raised, from the feet, for those who look to the upper left and to the lower right. The sky it shoots at is this far on. */
const Muzzle = { left: [-69, -86], right: [74, -16], sky: [-150, -230] } as const;
/** Where a shot is aimed on somebody, the length of the drawn aiming line, and the highest middle under something that hangs in the sky. */
const [CHEST, LINE, UNDER_SKY] = [-42, 100, 240] as const;
/** What came before the blow stays this many seconds longer, until the picture of the blow is there. */
const STAYS = 0.09;
/** The dimmed field of the great skills: how dark, and how fast it comes and goes. */
const Night = { alpha: 0.5, speed: 5 } as const;
const HURRY = 3;
/** A picture that does not load must not hold the fight for ever, in milliseconds. */
const LONGEST_WAIT = 4000;
/** What a fighter does, by the numbers of the original. */
const Act = {
  stand: 0, runFast: 1, run: 2, attack: 3, dead: 4, hurt: 5, defend: 6, magic: 7, back: 10080, turnBack: 10100, turnTo: 10110, die: 10120, escape: 10130, dodge: 10140, dodgeCool: 10150,
  caught: 10160, escaped: 10170, relive: 12000, position: 14000, recall: 15000, summon: 16000, recalled: 17000, summoned: 18000, defended: 19000, beside: 11500,
} as const;
/** The others whom a skill without blows is on: the server tells them beside its cast. */
const besides = (cast: Deed, round: readonly Deed[]): readonly Deed[] => round.filter((one) => one.act === Act.beside && one.from === cast.from && !one.source.bullet);
/** What the server also tells of the dead, and what nobody does lying on the ground. */
const NOT_LYING: ReadonlySet<number> = new Set([Act.turnBack, Act.turnTo, Act.hurt, Act.defend]);

export interface Looked { readonly about: Fighter; readonly hp: number; readonly mp: number; readonly sp: number; readonly x: number; readonly y: number }

export interface Report { readonly about: Fighter; readonly hp: number; readonly mp: number; readonly sp: number; readonly states: readonly Lasting[] }

/** The green ground of a fight with its ring of square spirals. */
const [CIRCLE, RING, FLAT, SPIRALS] = [290, 27, 0.5, 34];
function fightCircle(): Graphics {
  const drawing = new Graphics().circle(0, 0, CIRCLE).fill({ color: "#0a7a5e", alpha: 0.42 });
  /** One spiral in a square of side 1, from the inner edge outwards. */
  const spiral = [[0, 0], [0, 1], [0.8, 1], [0.8, 0.25], [0.3, 0.25], [0.3, 0.65], [0.52, 0.65]] as const;
  for (let index = 0; index < SPIRALS; index += 1) {
    const at = (along: number, out: number): readonly [number, number] => {
      const turn = ((index + along) / SPIRALS) * Math.PI * 2;
      const far = CIRCLE + 6 + out * RING;
      return [Math.cos(turn) * far, Math.sin(turn) * far];
    };
    spiral.forEach(([along, out], step) => (step === 0 ? drawing.moveTo(...at(along, out)) : drawing.lineTo(...at(along, out))));
    drawing.moveTo(...at(0.8, 0)).lineTo(...at(1, 0));
  }
  drawing.stroke({ color: "#0b4a4a", alpha: 0.55, width: 6 });
  drawing.scale.y = FLAT;
  drawing.position.set(WIDTH / 2, HEIGHT * 0.56);
  return drawing;
}

/** The colours of the original for whom an order reaches, and for whom it may not be given (FILTER_ALLOW_SELECTED, FILTER_NOALLOW_SELECTED). */
const MAY = "#00ffff";
const MAY_NOT = "#ff0000";
interface Spot { readonly x: number; readonly y: number }
export class Arena extends Container {
  private readonly dark = new Graphics().rect(0, 0, 1, 1).fill({ color: "#04141c", alpha: 0.28 });
  private readonly field = new Container({ sortableChildren: true });
  private readonly circle = fightCircle();
  private readonly night = new Graphics().rect(-WIDTH * 2, -HEIGHT * 2, WIDTH * 5, HEIGHT * 5).fill("#03050e");
  private isNight = false;
  private readonly title = new SkillBoard();
  private readonly fighters = new Map<number, FighterView>();
  private lit: readonly FighterView[] = [];
  private shaking = SHAKE.length * SHAKE_STEP;
  private middle: readonly [number, number] = [0, 0];
  private wide: readonly (NonNullable<Awaited<ReturnType<typeof playedOn>>> & { age: number; done: () => void; readonly stays?: number })[] = [];
  private queue: Promise<void> = Promise.resolve();
  private waiting = 0;
  private open = true;
  /** What each fighter is casting. The hits of a skill come without its name. */
  private readonly casting = new Map<number, Effect>();
  /** Which blow of its skill each fighter strikes now, from 0, and whether another one follows. */
  private readonly blows = new Map<number, { readonly index: number; readonly last: boolean }>();
  /** Whom the skill of each fighter is aimed at. The blows on several do not tell it. */
  private readonly aims = new Map<number, number>();
  /** The last picture taken by chance for each fighter. */
  private readonly chances = new Map<number, number>();
  /** Whoever went out by itself for a blow on several, and the picture that turns round it. */
  private away: FighterView | undefined;
  private turning: Promise<void> | undefined;
  /** The blows played now are further ones of a chain. */
  private beating = false;
  /** A chain follows the blow played now. */
  private chaining = false;
  onPick: (place: number) => void = () => undefined;
  /** Whom an order aimed at a place would reach: nobody when it may not go there, undefined while no order is asked for. */
  reachOf: (place: number) => readonly number[] | undefined = () => undefined;
  /** The states on somebody changed. */
  onStates: (who: Fighter, states: readonly Lasting[]) => void = () => undefined;

  constructor(private readonly opening: Opening, private readonly ticker: Ticker, private readonly stateIcon: (id: string) => string | undefined, private readonly kinds: SkillKinds) {
    super();
    this.circle.zIndex = -1;
    this.night.zIndex = -0.5;
    this.night.alpha = 0;
    this.field.addChild(this.circle, this.night);
    this.addChild(this.dark, this.field, this.title);
    opening.fighters.forEach((one) => this.add(one));
    ticker.add(this.update, this);
    this.say(START_TITLE);
  }
  /** Before the orders of a round everybody stands and looks at the other side. */
  settle(): void {
    for (const view of this.fighters.values()) view.passRound();
    for (const view of this.fighters.values()) if (view.alive) { view.stand(); view.dir = this.homeDir(view.fighter.place); } else view.layDown();
  }

  get idle(): boolean { return this.waiting === 0; }
  get standing(): readonly Standing[] { return [...this.fighters.values()].map(({ fighter, alive }) => ({ about: fighter, alive })); }
  /** Everybody with what is left of them, for the information window. */
  get report(): readonly Report[] { return [...this.fighters.values()].filter(({ gone }) => !gone).map(({ fighter, hp, mp, sp, lasting }) => ({ about: fighter, hp, mp, sp, states: lasting })); }
  powerOf(place: number): { readonly mp: number; readonly sp: number } { const { mp, sp } = this.fighters.get(place) ?? { mp: 0, sp: 0 }; return { mp, sp }; }
  lifeOf(place: number): number { return this.fighters.get(place)?.hp ?? 0; }
  mark(places: readonly number[]): void { for (const [place, view] of this.fighters) view.marked = places.includes(place); }

  fit(width: number, height: number): void {
    const room = height <= LOW ? height - BAR_ROOM : height;
    const scale = Math.min(width / WIDTH, room / HEIGHT, BIGGEST);
    this.dark.setSize(width, height);
    this.field.scale.set(scale);
    for (const view of this.fighters.values()) view.drawnAt = scale;
    this.title.size = scale;
    this.title.pass(0);
    this.middle = [(width - WIDTH * scale) / 2, (room - HEIGHT * scale) * (height > width ? UPRIGHT : 0.5)];
    this.field.position.set(...this.middle);
    this.title.position.set(width / 2, this.middle[1] + (HEIGHT / 2) * scale);
  }
  tap(x: number, y: number): void {
    const hit = this.at(x, y);
    if (hit) this.onPick(hit.fighter.place);
  }
  /** Who stands under the mouse, with the place of the feet on the screen. */
  look(x: number, y: number): Looked | undefined { return this.lookAt(this.at(x, y)); }
  /** The same for a fighter whose face in the target list is under the mouse. */
  lookAtPlace(place: number): Looked | undefined { return this.lookAt(this.fighters.get(place)); }
  private lookAt(view: FighterView | undefined): Looked | undefined {
    this.light(view);
    if (!view) return undefined;
    const { x: left, y: top } = view.getGlobalPosition();
    return { about: view.fighter, hp: view.hp, mp: view.mp, sp: view.sp, x: left, y: top };
  }
  /** As in the original: blue round all whom the order would reach, red round somebody it may not go to, otherwise a white rim. */
  private light(view: FighterView | undefined): void {
    const reach = view && this.reachOf(view.fighter.place);
    const reached = (reach ?? []).map((place) => this.fighters.get(place)).filter((one) => one !== undefined);
    const now = !view ? [] : reached.length > 0 ? reached : [view];
    for (const one of this.lit) if (!one.destroyed && !now.includes(one)) one.lit = false;
    for (const one of now) one.glowing = !reach ? undefined : reached.length > 0 ? MAY : MAY_NOT;
    this.lit = now;
  }
  /** Nobody is under the mouse any more. */
  lookAway(): void { this.light(undefined); }
  private at(x: number, y: number): FighterView | undefined {
    return [...this.fighters.values()].filter((view) => view.visible && view.getBounds().containsPoint(x, y)).sort((one, two) => {
      const far = (view: FighterView): number => { const { x: left, y: top } = view.getGlobalPosition(); return Math.hypot(left - x, top - y); };
      return far(one) - far(two);
    })[0];
  }
  /** Plays what the server decided. Rounds that arrive meanwhile wait, and then run faster. */
  run(script: Script): Promise<void> {
    this.waiting += 1;
    this.queue = this.queue.then(async () => {
      this.casting.clear();
      this.blows.clear();
      const rounds = withoutDetours(script.rounds);
      for (const [index, round] of rounds.entries()) if (this.open) await this.round(round, rounds.slice(index + 1));
      if (this.open) this.relax([]);
      this.isNight = false;
      this.waiting -= 1;
    });
    return this.queue;
  }
  close(): void {
    this.open = false;
    this.ticker.remove(this.update, this);
    this.destroy({ children: true });
  }

  private seat(place: number): number { return this.opening.guest ? (place + 10) % PLACES.length : place; }
  private homeDir(place: number): number {
    const ours = this.seat(place) >= PLACES.length / 2;
    const { sneak } = this.opening;
    if (sneak === 0) return ours ? 5 : 1;
    return (sneak > 0) === this.opening.guest ? 1 : 5;
  }
  private add(one: Fighter): FighterView {
    this.fighters.get(one.place)?.destroy({ children: true });
    const view = new FighterView(one, PLACES[this.seat(one.place)] ?? PLACES[0]!, this.homeDir(one.place), this.stateIcon, isOurs(one.place, this.opening.guest));
    view.drawnAt = this.field.scale.x;
    view.onStates = () => this.onStates(view.fighter, view.lasting);
    this.fighters.set(one.place, view);
    this.field.addChild(view);
    if (!view.alive) void view.play(Act.dead);
    return view;
  }
  private update(): void {
    const seconds = Math.min(this.ticker.deltaMS / 1000, 0.1) * (this.waiting > 1 ? HURRY : 1);
    for (const view of this.fighters.values()) view.update(seconds);
    this.shake(seconds * PACE);
    this.moveWide(seconds * PACE);
    this.night.alpha += Math.max(-seconds * Night.speed, Math.min(seconds * Night.speed, (this.isNight ? Night.alpha : 0) - this.night.alpha));
    this.title.pass(seconds * 1000);
  }
  private shake(seconds: number): void {
    if (this.shaking >= SHAKE.length * SHAKE_STEP) return;
    this.shaking += seconds;
    const off = SHAKE[Math.floor(this.shaking / SHAKE_STEP)] ?? 0;
    this.field.position.set(this.middle[0] + off, this.middle[1] + off);
  }
  /** Words in the middle of the field, for a moment. */
  say(words: string, again = false): void { this.title.tell(words, again); }

  /**
   * Deeds of one round start together. The next round waits for all of them, and for the delay after the first to end.
   * The server tells a cast on one target together with its blow. The arms go up first, as with a skill on several, and then the blow lands.
   */
  private async round(deeds: readonly Deed[], later: readonly (readonly Deed[])[]): Promise<void> {
    await this.playRound(deeds, later);
    /** A breath before the next name. The blows on several belong to the cast before them. */
    if (later[0]?.some(({ source }) => typeof source.skill === "string" && source.skill)) await pause(Beat.rest / (this.waiting > 1 ? HURRY : 1));
  }
  private async playRound(deeds: readonly Deed[], later: readonly (readonly Deed[])[]): Promise<void> {
    this.relax(deeds);
    this.count(deeds, later);
    this.takeAim(deeds, later);
    this.beating = this.beats(deeds);
    this.chaining = later.slice(0, NEXT_BLOW).some((round) => round.some(({ source }) => source.skill) && this.beats(round));
    if (this.beating) return this.beat(deeds, later);
    const back = this.away;
    this.away = undefined;
    await this.lunge(deeds, later);
    const cast = deeds.find((deed) => deed.act === Act.magic && !spreads(deed, later));
    const caster = cast && this.fighters.get(cast.from);
    const own = cast && caster ? this.castOf(cast) : undefined;
    if (own && caster) this.layers(cast!.from, "caster", own, caster, []);
    const arms = cast && caster ? this.act(caster, cast, this.fighters.get(cast.to)) : undefined;
    const raised = arms ? arms.then(() => this.bolts(cast!.from, [cast!, ...besides(cast!, deeds)].filter((deed) => deed.to !== deed.from).map(({ to }) => to))) : this.boltsOf(deeds);
    const ends = deeds.map((deed) => (raised && deed !== cast ? raised.then(() => this.deed(deed, deeds, spreads(deed, later))) : this.deed(deed, deeds, spreads(deed, later), raised)));
    const wait = (deeds.at(-1)?.delay ?? 0) / ((this.waiting > 1 ? HURRY : 1) * PACE);
    await Promise.all([...ends, (raised ?? Promise.race(ends)).then(() => pause(wait))]);
    if (back && !runsOn(back.fighter.place, later)) await this.homeward(back);
  }
  /** The way there tells the skill, and the blows after it come without its name. A chain tells its own number. */
  private count(deeds: readonly Deed[], later: readonly (readonly Deed[])[]): void {
    const following = later.flat();
    for (const { from, act, source } of deeds) {
      if (act !== Act.attack && act !== Act.magic && !source.skill) continue;
      const strikes = act === Act.attack || act === Act.magic;
      const next = following.find((one) => one.from === from && (one.act === Act.attack || one.act === Act.magic || one.act === Act.back || Boolean(one.source.skill)));
      const goesOn = next !== undefined && next.act !== Act.back && (!next.source.skill || Number(next.source.chain ?? 0) > 0);
      this.blows.set(from, { index: !strikes ? -1 : source.skill ? Number(source.chain ?? 0) : (this.blows.get(from)?.index ?? -1) + 1, last: !goesOn });
    }
  }
  /** Whether a round belongs to a further blow of a chain. The blows on several come one round after their cast, and do not say it themselves. */
  private beats(deeds: readonly Deed[]): boolean {
    const cast = deeds.find(({ source }) => typeof source.skill === "string" && source.skill);
    if (cast) return Number(cast.source.chain ?? 0) > 0 && effectOf(this.kinds, String(cast.source.skill), Number(cast.source.element ?? 0))?.beat !== undefined;
    return this.beating && deeds.some(({ act, source }) => act === Act.dodge || source.hHp !== undefined);
  }
  /** A further blow: the name first, then the cast without waiting for the arms, and the next one only when this has landed. */
  private async beat(deeds: readonly Deed[], later: readonly (readonly Deed[])[]): Promise<void> {
    const hurry = this.waiting > 1 ? HURRY : 1;
    const cast = deeds.find(({ act }) => act === Act.magic);
    const caster = cast && this.fighters.get(cast.from);
    const spread = cast !== undefined && spreads(cast, later);
    const thrown = (): Promise<void> | undefined => (cast ? (spread ? undefined : this.bolts(cast.from, [cast, ...besides(cast, deeds)].filter((deed) => deed.to !== deed.from).map(({ to }) => to))) : this.boltsOf(deeds));
    const raise = async (): Promise<void> => {
      if (!cast) return;
      await pause(Beat.named / hurry);
      if (caster && this.open) void this.act(caster, cast, this.fighters.get(cast.to));
      await pause(Beat.lands / hurry);
    };
    const lands = raise().then(thrown);
    await Promise.all(deeds.map((deed) => (deed === cast ? this.deed(deed, deeds, spread, lands) : lands.then(() => this.deed(deed, deeds, false)))));
  }
  /** A skill of the close kind on several is struck beside the first of them. The server tells no way there when it hits several, so it is walked here, and back after the blows. */
  private async lunge(deeds: readonly Deed[], later: readonly (readonly Deed[])[]): Promise<void> {
    const blow = deeds.find((deed) => walksUp(deed, later, effectOf(this.kinds, String(deed.source.skill))?.around));
    const [from, to] = blow ? [this.fighters.get(blow.from), this.fighters.get(blow.to)] : [];
    if (!from || !to || from === to) return;
    await this.approach(from, to, FAST);
    this.away = from;
  }
  private async homeward(view: FighterView): Promise<void> {
    await Promise.race([this.turning, pause(LONGEST_WAIT)]);
    if (view.destroyed || !this.open) return;
    await view.runTo(...view.home, view.hp > 0 ? FAST : SHIFT);
    if (!view.alive) return;
    view.stand();
    view.dir = this.homeDir(view.fighter.place);
  }
  /** The bolts of a skill on several leave together, before the blows. */
  private boltsOf(deeds: readonly Deed[]): Promise<void> | undefined {
    const struck = deeds.filter(({ from, to, source }) => from !== to && source.skillEff && this.casting.get(to)?.bullet);
    return struck[0] && this.bolts(struck[0].to, [...new Set(struck.map(({ from }) => from))]);
  }
  private async bolts(from: number, to: readonly number[]): Promise<void> {
    const effect = this.casting.get(from);
    const { bullet: look, aimed, shot } = effect ?? {};
    const caster = this.fighters.get(from);
    if (!effect || !look || !caster) return;
    const goals = to.map((place) => this.fighters.get(place)).filter((view) => view !== undefined);
    if (shot) return this.fire(effect, shot, look, caster, goals);
    await Promise.race([Promise.all(goals.map((goal) => this.shoot(look, caster, goal, aimed))), pause(LONGEST_WAIT)]);
  }
  /** While the arms go up: the line from the muzzle to the goal, the sign on whom it is aimed at, and the night of the great skills. */
  private takeAim(deeds: readonly Deed[], later: readonly (readonly Deed[])[]): void {
    this.isNight = this.isNight && deeds.some(({ to, source }) => source.skillEff && this.casting.get(to)?.shot?.dark);
    const cast = deeds.find(({ act }) => act === Act.magic);
    const shot = cast && this.castOf(cast)?.shot;
    const caster = cast && this.fighters.get(cast.from);
    if (!shot || !caster) return;
    this.aims.set(cast.from, cast.to);
    this.isNight = (shot.dark ?? false) && fightLook.effects;
    const places = spreads(cast, later) ? [...new Set((later[0] ?? []).filter(({ to, source }) => to === cast.from && source.skillEff).map(({ from }) => from))] : [cast.to];
    const goals = places.map((place) => this.fighters.get(place)).filter((view) => view !== undefined);
    if (goals.length === 0) return;
    const mirrored = this.seat(cast.from) < PLACES.length / 2;
    const muzzle = this.muzzle(caster);
    const { line, lock } = shot;
    if (line) for (const goal of this.goalsOf(shot, caster, goals)) void this.place(line, muzzle, HEIGHT, { turned: Math.atan2(goal.y - muzzle.y, goal.x - muzzle.x), long: Math.hypot(goal.x - muzzle.x, goal.y - muzzle.y) / LINE });
    if (lock) for (const goal of shot.goal === "each" ? goals : [this.fighters.get(cast.to) ?? goals[0]!]) void goal.show({ look: lock, mirrored });
  }
  private muzzle(view: FighterView): Spot {
    const [x, y] = this.seat(view.fighter.place) < PLACES.length / 2 ? Muzzle.right : Muzzle.left;
    return { x: view.x + x, y: view.y + y };
  }
  private middleOf(goals: readonly FighterView[]): Spot {
    const mean = (values: readonly number[]): number => values.reduce((sum, one) => sum + one, 0) / Math.max(1, values.length);
    return { x: mean(goals.map(({ home }) => home[0])), y: mean(goals.map(({ home }) => home[1])) };
  }
  private goalsOf({ goal }: Shot, caster: FighterView, goals: readonly FighterView[]): readonly Spot[] {
    const chest = ({ x, y }: Spot): Spot => ({ x, y: y + CHEST });
    const muzzle = this.muzzle(caster);
    const far = ({ x, y }: Spot): number => Math.hypot(x - muzzle.x, y - muzzle.y);
    switch (goal) {
      case "each": return goals.map(chest);
      case "main": return [chest(this.fighters.get(this.aims.get(caster.fighter.place) ?? -1) ?? goals[0]!)];
      case "through": return [goals.map(chest).reduce((one, two) => (far(two) > far(one) ? two : one))];
      case "middle": return [this.middleOf(goals)];
      case "sky": return [{ x: muzzle.x + (this.seat(caster.fighter.place) < PLACES.length / 2 ? -1 : 1) * Muzzle.sky[0], y: muzzle.y + Muzzle.sky[1] }];
    }
  }
  /** The shot of a gun, up to the moment of the blow. */
  private async fire(effect: Effect, shot: Shot, bullet: string, caster: FighterView, goals: readonly FighterView[]): Promise<void> {
    if (goals.length === 0) return;
    const muzzle = this.muzzle(caster);
    const mirrored = this.mirrors(effect, caster.fighter.place);
    const nearest = shot.goal === "through" ? Math.min(...goals.map(({ x, y }) => Math.hypot(x - muzzle.x, y + CHEST - muzzle.y))) : undefined;
    const flights = this.goalsOf(shot, caster, goals).map((goal) => {
      void this.place(shot.flash, muzzle, HEIGHT + 1, { turned: Math.atan2(goal.y - muzzle.y, goal.x - muzzle.x) });
      return this.fly(bullet, muzzle, goal, { turned: true, slower: AIMED_SLOWER, grows: true, ...(nearest === undefined ? {} : { lands: nearest }) });
    });
    await Promise.race([Promise.all(flights), pause(LONGEST_WAIT)]);
    if (this.open) await Promise.race([Promise.all(this.placed(shot.before ?? [], goals, mirrored, STAYS)), pause(LONGEST_WAIT)]);
  }
  private placed(pictures: readonly Placed[], goals: readonly FighterView[], mirrored: boolean, stays = 0): readonly Promise<void>[] {
    const { x, y } = this.middleOf(goals);
    return pictures.flatMap(({ look, middle, sky, under = false }) => (middle ? [this.place(look, { x, y: sky ? Math.max(y, UNDER_SKY) : y }, under ? 0 : HEIGHT + 2, { mirrored, stays })] : goals.map((goal) => goal.show({ look, under, mirrored }))));
  }
  /** One picture on a spot of the field, turned and stretched if asked. */
  private async place(look: string, { x, y }: Spot, depth: number, { mirrored = false, turned = 0, long = 1, stays = 0 }: { readonly stays?: number; readonly mirrored?: boolean; readonly turned?: number; readonly long?: number } = {}): Promise<void> {
    const made = await playedOn({ look, mirrored });
    if (!made) return;
    if (!this.open) { made.view.destroy({ children: true }); return; }
    made.view.position.set(x, y);
    made.view.rotation = turned;
    made.view.scale.x *= long;
    made.view.zIndex = depth;
    this.field.addChild(made.view);
    await new Promise<void>((done) => { this.wide = [...this.wide, { ...made, age: 0, done, stays }]; });
  }
  /** Whoever has nothing to do in this round lets go of the last picture of the deed before. */
  private relax(deeds: readonly Deed[]): void {
    const busy = new Set(deeds.map(({ from }) => from));
    /** Whoever shot keeps the gun up until the blows on several have landed. */
    for (const { to, source } of deeds) if (source.skillEff && this.casting.get(to)?.shot) busy.add(to);
    for (const [place, view] of this.fighters) if (view.held && view.alive && !busy.has(place)) view.stand();
  }
  private async deed(deed: Deed, round: readonly Deed[], spread: boolean, raised?: Promise<void>): Promise<void> {
    if (!this.open) return;
    const [from, to] = [this.fighters.get(deed.from), this.fighters.get(deed.to)];
    if (deed.words) this.say(deed.words);
    const again = Number(deed.source.chain ?? 0) > 0;
    const say = (words: string): void => this.say(words, again && words === deed.source.skill);
    const pictures: (Promise<void> | undefined)[] = [];
    /** A skill on several comes as one cast, and then as one blow for each who is hit, told by the one who suffers it. */
    const suffered = deed.source.skillEff ? this.casting.get(deed.to) : undefined;
    from?.tell(suffered ? { ...deed.source, skillEff: null } : deed.source, say, to);
    if (suffered) this.layers(deed.to, "struck", suffered, from, pictures);
    if (suffered && round.find((one) => one.to === deed.to && one.source.skillEff) === deed) pictures.push(this.showAmong(suffered, round.filter((one) => one.to === deed.to && one.source.skillEff).map((one) => one.from)));
    if (suffered && !suffered.around) {
      /** One picture over the whole field stands for the blows on several, where the original has such a picture. */
      const together = round.filter((one) => one.to === deed.to && one.source.skillEff);
      const wide = together.length < 2 ? undefined : suffered.wide;
      if (!wide || suffered.also) pictures.push(from?.show(this.now(suffered, deed.to)));
      if (wide && together[0] === deed) pictures.push(this.showWide(wide));
      if (suffered.shot && together[0] === deed) {
        const struck = together.map((one) => this.fighters.get(one.from)).filter((view) => view !== undefined);
        pictures.push(...this.placed(suffered.shot.after ?? [], struck, this.mirrors(suffered, deed.to)));
        this.lands(suffered, deed.to);
      }
    }
    if (!from && typeof deed.source.skill === "string") say(deed.source.skill);
    if (from && to && deed.source.bullet) void this.shoot(String(deed.source.bullet), from, to);
    const cast = this.castOf(deed);
    if (from && deed.act === Act.turnTo && deed.source.skill) this.gather(from, this.casting.get(deed.from));
    if (!this.open) return;
    const shown = spread ? undefined : cast;
    const miss = !spread && missed(deed, round, this.opening.guest, this.casting.has(deed.from));
    /** A sweep on several names its skill, and has nothing for the one it is aimed at. */
    const own = cast ?? (deed.source.skill ? this.casting.get(deed.from) : undefined);
    if (from && own && (deed.act === Act.attack || (deed.act === Act.magic && !raised))) this.layers(deed.from, "caster", own, from, []);
    const done = raised ?? (from ? this.act(from, deed, to) : Promise.resolve());
    if (raised) await raised;
    if (!this.open) return;
    if (deed.source.cri || deed.target.cri) this.shaking = 0;
    const dodged = miss && to?.alive ? this.dodge(to) : undefined;
    to?.tell({ ...deed.target, ...(shown ? { skillEff: null } : {}), ...(miss ? { attackEff: null } : {}) }, say, from);
    const turned = deed.act === Act.attack ? this.casting.get(deed.from) : undefined;
    /** On several, the blows land while the picture still turns. */
    if (turned?.around && spread && deed.source.skill) this.turning = from?.show(this.now(turned, deed.from));
    else if (turned?.around && shown) pictures.push(from?.show(this.now(turned, deed.from)));
    else if (shown) pictures.push(to?.show(this.now(shown, deed.from)));
    if (shown) { this.layers(deed.from, "struck", shown, to, pictures); this.lands(shown, deed.from); }
    if (shown && deed.act !== Act.beside) pictures.push(this.showAmong(shown, [deed.to, ...besides(deed, round).map(({ to }) => to)]));
    if (shown?.shot?.after && to) pictures.push(...this.placed(shown.shot.after, [to], this.mirrors(shown, deed.from)));
    if (shown && from && to && from !== to) this.returning(shown, to, from);
    /** Somebody else took a part of the blow. */
    const shared = dict(deed.target.hSh);
    if (shared.hp !== undefined) this.fighters.get(Number(shared.sid))?.tell({ hHp: shared.hp }, say, undefined);
    for (const one of deed.arrivals) void this.add(one).fade(0, 1, FADE);
    await done;
    await dodged;
    /** The picture of a skill is seen to its end before anybody goes on, falls, or the fight closes. */
    if (pictures.length > 0) await Promise.race([Promise.all(pictures), pause(this.chaining ? (this.beating ? Beat.next : Beat.first) / (this.waiting > 1 ? HURRY : 1) : LONGEST_WAIT)]);
  }
  /** The part of a picture that this blow shows. */
  private now(effect: Effect, caster: number): Effect {
    return { ...effect, look: effect.blows?.[this.turn(effect.blows.length, caster)] ?? effect.look, mirrored: this.mirrors(effect, caster), ...(this.beating && effect.beat !== undefined ? { from: effect.beat } : {}) };
  }
  /** Which of so many pictures belongs to the blow of now. The last one is kept for the last of several blows. */
  private turn(many: number, caster: number): number {
    const { index = 0, last = true } = this.blows.get(caster) ?? {};
    return index > 0 && last ? many - 1 : Math.min(Math.max(index, 0), Math.max(0, many - 2));
  }
  private chance(many: number, caster: number): number {
    const before = this.chances.get(caster);
    const drawn = Math.floor(Math.random() * (before === undefined ? many : many - 1));
    const taken = before !== undefined && drawn >= before ? drawn + 1 : drawn;
    this.chances.set(caster, taken);
    return taken;
  }
  /** Pictures with layers were drawn for a blow from the lower right. The others are the same from both sides, as in the original. */
  private mirrors({ layers, blows, shot }: Effect, caster: number): boolean { return (layers !== undefined || blows !== undefined || shot !== undefined) && this.seat(caster) < PLACES.length / 2; }
  private layers(caster: number, on: Layer["on"], effect: Effect, view: FighterView | undefined, pictures: (Promise<void> | undefined)[]): void {
    const { index = 0, last = true } = this.blows.get(caster) ?? {};
    const mirrored = this.mirrors(effect, caster);
    for (const one of effect.layers ?? []) {
      if (one.on !== on || (one.final && !(index > 0 && last))) continue;
      const all = one.any ?? one.blows ?? [one.look];
      const taken = one.any ? this.chance(all.length, caster) : this.turn(all.length, caster);
      pictures.push(view?.show({ look: (mirrored ? one.far?.[taken] : undefined) ?? all[taken] ?? one.look, under: one.under ?? false, mirrored }));
    }
  }
  private lands({ heavy }: Effect, caster: number): void { if (heavy && (this.blows.get(caster)?.last ?? true)) this.shaking = 0; }
  /** Ghosts that stay behind on the way to the other. The run itself keeps its time. */
  private leaves(view: FighterView, other: FighterView | undefined, speed: number): void {
    const { place } = view.fighter;
    const effect = this.casting.get(place);
    const ways = effect?.layers?.filter(({ on }) => on === "way") ?? [];
    if (!effect || !other || other === view || ways.length === 0) return;
    const [x, y] = [view.x, view.y];
    const [dx, dy] = [other.x - x, other.y - y];
    const far = Math.hypot(dx, dy) - CLOSE;
    if (far <= 0) return;
    const part = far / (far + CLOSE);
    const mirrored = this.mirrors(effect, place);
    for (const { look, far: front } of ways) for (const [index, at] of LEFT_BEHIND.entries()) void this.leave((mirrored ? front?.[0] : undefined) ?? look, mirrored, [x + dx * part * at, y + dy * part * at - index * 0.01], ((far * at) / speed / PACE) * 1000);
  }
  private async leave(look: string, mirrored: boolean, [x, y]: readonly [number, number], after: number): Promise<void> {
    const made = await playedOn({ look, mirrored });
    await pause(after);
    if (!made || !this.open) { made?.view.destroy({ children: true }); return; }
    made.view.position.set(x, y);
    made.view.zIndex = y - 1;
    this.field.addChild(made.view);
    await new Promise<void>((done) => { this.wide = [...this.wide, { ...made, age: 0, done }]; });
  }
  /** One picture for all who are struck, in the middle of them. The rows of both sides run the same way, so it is not mirrored. */
  private async showAmong(effect: Effect, struck: readonly number[]): Promise<void> {
    const views = struck.map((place) => this.fighters.get(place)).filter((view) => view !== undefined);
    const looks = effect.layers?.filter(({ on }) => on === "middle") ?? [];
    if (views.length === 0 || looks.length === 0) return;
    const at = (["x", "y"] as const).map((way) => views.reduce((sum, view) => sum + view[way], 0) / views.length) as [number, number];
    await Promise.all(looks.map(async ({ look }) => {
      const made = await playedOn({ look });
      if (!made || !this.open) { made?.view.destroy({ children: true }); return; }
      made.view.position.set(...at);
      made.view.zIndex = HEIGHT * 2;
      this.field.addChild(made.view);
      await new Promise<void>((done) => { this.wide = [...this.wide, { ...made, age: 0, done }]; });
    }));
  }
  /** What was taken from the struck flows back to the caster. */
  private returning(effect: Effect, struck: FighterView, caster: FighterView): void {
    for (const { on, look } of effect.layers ?? []) if (on === "back") void pause(Returning.after).then(() => { if (this.open && !struck.destroyed && !caster.destroyed) void this.shoot(look, struck, caster, true, Returning.slower); });
  }
  /** The picture on the caster goes with the way to the other, and nobody waits for it: whoever has a skill starts to run at once, like everybody else (Phan, 31 Dec 2026). What lies on the ground stays where the run began. */
  private gather(view: FighterView, effect: Effect | undefined): void {
    if (!effect) return;
    const { place } = view.fighter;
    const mirrored = this.mirrors(effect, place);
    const put = (look: string, under: boolean): void => void (under ? this.leave(look, mirrored, [view.x, view.y], 0) : view.show({ look, mirrored }));
    if (effect.own) put((mirrored && effect.ownFar) || effect.own, effect.ownUnder ?? false);
    for (const { on, look, far, under } of effect.layers ?? []) if (on === "before") put((mirrored ? far?.[0] : undefined) ?? look, under ?? false);
  }
  /** A picture made for the whole stage of the original, over everybody. */
  private async showWide(look: string): Promise<void> {
    const made = await playedOn({ look });
    if (!made || !this.open) return;
    made.view.zIndex = HEIGHT * 2;
    this.field.addChild(made.view);
    await new Promise<void>((done) => { this.wide = [...this.wide, { ...made, age: 0, done }]; });
  }
  private moveWide(seconds: number): void {
    for (const one of this.wide) {
      one.age += seconds;
      if (one.age < one.life) { one.move(one.age / one.life); continue; }
      one.done();
      if (one.age < one.life + (one.stays ?? 0)) one.move(1);
      else one.view.destroy({ children: true });
    }
    this.wide = this.wide.filter(({ view }) => !view.destroyed);
  }
  /** The picture of a skill on the one it reaches: with every hit, and once for a skill without damage. */
  private castOf({ from, act, source, target }: Deed): Effect | undefined {
    if (typeof source.skill === "string" && source.skill) {
      const effect = effectOf(this.kinds, source.skill, Number(source.element ?? 0));
      if (effect) this.casting.set(from, effect);
      else this.casting.delete(from);
      for (const look of effect ? looksOf(effect) : []) {
        const name = sheetOf(look);
        if (name) loadSheet(name).catch((error: unknown) => console.warn(String(error)));
      }
    }
    /** The other targets of a skill without blows are told beside its cast. */
    const beside = act === Act.beside && !source.bullet;
    if (!target.skillEff && act !== Act.magic && !beside) return undefined;
    return this.casting.get(from) ?? (act === Act.magic ? medicineEffect(target) : undefined);
  }
  /** Away from the other side. */
  private aside(view: FighterView, far = STEP_ASIDE): readonly [number, number] {
    const way = isOurs(view.fighter.place, this.opening.guest) ? far : -far;
    return [view.x + way, view.y + way];
  }
  private async dodge(view: FighterView, cool = false): Promise<void> {
    if (cool) view.alpha = 0.3;
    view.position.set(...this.aside(view, Dodge.step));
    await pause(Dodge.aside * 1000);
    if (view.destroyed) return;
    view.position.set(...view.home);
    view.alpha = 1;
    await pause(Dodge.after * 1000);
  }
  private async rise(view: FighterView): Promise<void> {
    view.gone = false;
    view.visible = true;
    await view.fade(Rising.from, Rising.to, Rising.seconds);
    view.alpha = 1;
    view.stand();
  }
  private act(view: FighterView, { act, source }: Deed, other: FighterView | undefined): Promise<void> {
    /** The server tells points that come back as a blow at oneself, and an order whose target is gone as a blow at nobody. */
    if (act === Act.attack && (!other || other === view) && !source.skill) { if (view.alive) view.stand(); return Promise.resolve(); }
    if (view.fallen && NOT_LYING.has(act)) return Promise.resolve();
    switch (act) {
      case Act.stand: if (view.alive) view.stand(); return Promise.resolve();
      case Act.runFast: case Act.run: this.leaves(view, other, act === Act.run ? WALK : FAST); return this.approach(view, other, act === Act.run ? WALK : FAST);
      case Act.attack: case Act.hurt: case Act.magic: case Act.defend: case Act.dead: return view.play(act);
      case Act.recall: case Act.summon: return view.play(Act.magic);
      case Act.back: return view.runTo(...view.home, view.hp > 0 ? FAST : SHIFT);
      case Act.turnBack: view.stand(); view.dir = this.homeDir(view.fighter.place); return Promise.resolve();
      case Act.turnTo: view.stand(); if (other && other !== view) view.dir = facing(other.x - view.x, other.y - view.y, view.dir); return Promise.resolve();
      case Act.die: case Act.caught: case Act.escaped: case Act.recalled: void this.vanish(view); return Promise.resolve();
      case Act.escape: return view.hp > 0 ? view.runTo(...this.aside(view), FLEE) : Promise.resolve();
      case Act.dodge: case Act.dodgeCool: return this.dodge(view, act === Act.dodgeCool);
      case Act.defended: view.position.set(...this.aside(view, Dodge.step)); return Promise.resolve();
      case Act.relive: return this.rise(view);
      /** The newcomer faded in when its master called it. */
      case Act.summoned: return Promise.resolve();
      case Act.position: return this.swap(view, other);
      default: return Promise.resolve();
    }
  }
  /** Master and pet trade places. Everything the server says later names the new ones. */
  private async swap(one: FighterView, two: FighterView | undefined): Promise<void> {
    if (!two || two === one) return;
    const [first, second] = [{ place: one.fighter.place, home: one.home }, { place: two.fighter.place, home: two.home }];
    one.settle(second.place, second.home);
    two.settle(first.place, first.home);
    this.fighters.set(second.place, one).set(first.place, two);
    const far = Math.hypot(one.x - two.x, one.y - two.y);
    await Promise.all([one, two].map((view) => view.glide(view.home, far / SHIFT)));
    for (const view of [one, two]) view.dir = this.homeDir(view.fighter.place);
  }
  private async approach(view: FighterView, other: FighterView | undefined, speed: number): Promise<void> {
    if (!other || other === view) return;
    const [dx, dy] = [other.x - view.x, other.y - view.y];
    const far = Math.hypot(dx, dy);
    if (far <= CLOSE) return;
    const part = (far - CLOSE) / far;
    await view.runTo(view.x + dx * part, view.y + dy * part, speed);
  }
  private async vanish(view: FighterView): Promise<void> {
    view.gone = true;
    await view.fade(1, 0, FADE);
    view.visible = !view.gone;
  }
  private shoot(look: string, from: FighterView, to: FighterView, aimed = false, slower = aimed ? AIMED_SLOWER : 1): Promise<void> {
    return this.fly(look, { x: from.x, y: from.y - 30 }, { x: to.x, y: to.y - 30 }, { turned: aimed, slower });
  }
  /** A bolt from here to there. `grows` lets it come out of the muzzle, and `lands` ends the wait after this many dots, while it flies on. */
  private async fly(look: string, from: Spot, goal: Spot, { turned = false, slower = 1, grows = false, lands }: { readonly turned?: boolean; readonly slower?: number; readonly grows?: boolean; readonly lands?: number }): Promise<void> {
    const made = await playedOn({ look });
    if (!made || !this.open) return;
    const { view, life, move } = made;
    view.position.set(from.x, from.y);
    view.zIndex = HEIGHT;
    if (turned) view.rotation = Math.atan2(goal.y - from.y, goal.x - from.x);
    let age = 0;
    let length = 0;
    /** A bird that flies to the left is turned over, or it would lie on its back. */
    if (grows) { move(0); length = view.getLocalBounds().width; view.scale.set(0, goal.x < from.x ? -1 : 1); }
    this.field.addChild(view);
    let landed = (): void => undefined;
    const flight = new Promise<void>((done) => { landed = done; });
    const fly = (): void => {
      if (view.destroyed) { this.ticker.remove(fly); landed(); return; }
      const passed = (this.ticker.deltaMS / 1000) * PACE;
      age += passed;
      move((age % life) / life);
      const [dx, dy] = [goal.x - view.x, goal.y - view.y];
      const step = (FAST * passed) / slower;
      const far = Math.hypot(dx, dy);
      if (far <= step) { this.ticker.remove(fly); view.destroy(); landed(); return; }
      view.position.set(view.x + (dx / far) * step, view.y + (dy / far) * step);
      const gone = Math.hypot(view.x - from.x, view.y - from.y);
      if (grows) view.scale.x = Math.min(1, gone / length);
      if (lands !== undefined && gone >= lands) landed();
    };
    this.ticker.add(fly);
    await flight;
  }
}
