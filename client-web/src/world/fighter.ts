/** One fighter: the figure of a map, with bars, states, numbers that fly up, and effects. */
import { Container, Graphics, Sprite, Text, Texture, Assets } from "pixi.js";
import type { Fighter as About } from "../game/battle.ts";
import type { Effect } from "../game/effects.ts";
import type { Value } from "../net/channel.ts";
import { Actor, FALLEN, STAND } from "./actor.ts";
import { sheetOf } from "./look.ts";
import { loadSheet } from "./sheet.ts";
import { putFrame } from "./frames.ts";

/** The sizes of the original. */
const BAR_WIDTH = 50;
const BAR_HEIGHT = 4;
const NAME_SIZE = 12;
/** On a large screen the field grows, but names, bars and numbers only up to this. */
const BIGGEST_WORDS = 1.1;
const BARS_ABOVE = 10;
const HEAD_WHEN_UNKNOWN = -90;
const STATE_SIZE = 20;
/** Numbers rise 20 dots, those of a critical hit 45, and stay for a moment before they go. */
const FLOAT_TIME = 0.9;
const RISING = 0.55;
const Rise = { plain: 20, big: 45 } as const;
const Size = { plain: 24, big: 36, words: 18 } as const;
const FLOAT_GAP = 22;
const RUNG = 24;
const Colors = { hurt: "#ff4a3d", heal: "#5dff5d", mana: "#5cc8ff", said: "#ffe98a" } as const;
/** The element signs of the Marksman and the chain (states of the data): their name rises over the head as they light. */
const Elements: Readonly<Record<string, string>> = { 2465: "Quang", 2466: "Ám", 2467: "Địa", 2468: "Hỏa", 2469: "Phong", 2470: "Thủy", 1125: "Chuỗi Nguyên Tố" };
const NameColors = { plain: "#ffff00", creature: "#ffffff", boss: "#ff3b30", strong: "#00ff00" } as const;
/** Creature names carry a remark after this sign that the original does not show. */
export const REMARK = "【";
/** Our own side shows life and mana, the player also the weapon points. Of the others only creatures show their life. */
type Bar = "hp" | "mp" | "sp";
function barsOf({ kind }: About, ours: boolean): readonly Bar[] {
  if (!ours) return kind === "creature" ? ["hp"] : [];
  return kind === "pet" ? ["hp", "mp"] : ["hp", "mp", "sp"];
}
const BarColors: Readonly<Record<Bar, number>> = { hp: 0xf02a1c, mp: 0x3f66e8, sp: 0xffe000 };
const colorOf = ({ kind, boss, strong }: About, ours: boolean): string => (strong ? NameColors.strong : boss ? NameColors.boss : kind === "creature" && !ours ? NameColors.creature : NameColors.plain);
export interface Lasting { readonly id: string; readonly rounds: number | undefined }
interface Moving { readonly view: Container; readonly life: number; age: number; readonly move: (part: number) => void; readonly done?: () => void }

function bar(color: number, y: number): readonly [Container, Graphics] {
  const fill = new Graphics().rect(0, 0, BAR_WIDTH, BAR_HEIGHT).fill(color);
  const view = new Container({ position: { x: -BAR_WIDTH / 2, y } });
  view.addChild(new Graphics().rect(-1, -1, BAR_WIDTH + 2, BAR_HEIGHT + 2).fill({ color: "#10222b", alpha: 0.85 }), fill);
  return [view, fill];
}

/** What the player wants to see of a fight: "Đóng hiệu ứng" and "Đóng mẫu" of the settings. Figures count for those who come after the change, as in the original. */
export const fightLook = { effects: true, figures: true };
/** The pictures of an effect, ready to be put somewhere. `move` shows the part from 0 to 1 of the time they take. */
export async function playedOn({ look, times = 1, from = 0, mirrored }: Effect): Promise<Pick<Moving, "view" | "life" | "move"> | undefined> {
  if (!fightLook.effects) return undefined;
  const name = sheetOf(look);
  const sheet = name && await loadSheet(name).catch((error: unknown) => void console.warn(String(error)));
  if (!sheet || sheet.frames.length === 0) return undefined;
  const view = new Container();
  if (sheet.blend) view.blendMode = sheet.blend;
  if (mirrored) view.scale.x = -1;
  const { length } = sheet.frames;
  const first = Math.floor(length * from);
  const shown = length * times - first;
  let drawn = -1;
  const move = (part: number): void => {
    const frame = Math.min(length * times - 1, first + Math.floor(part * shown)) % length;
    if (frame === drawn) return;
    drawn = frame;
    putFrame(view, sheet, frame);
  };
  return { view, life: shown / (sheet.rate || RUNG), move };
}

/** How many times as fast as the original the deeds of a fight play: steps, blows, skills and their pictures (Phan, 29 Dec 2026). Standing and dodging keep the pace of the original. */
export const PACE = 1.25;

export class FighterView extends Actor {
  protected override holds = true;
  private readonly over = new Container();
  private readonly ring = new Graphics().ellipse(0, 0, 34, 14).stroke({ color: "#ffe98a", width: 3 });
  private readonly bars = new Map<Bar, Graphics>();
  private readonly states = new Map<string, Container>();
  /** How many rounds each state still lasts, where the server told it. */
  private readonly rounds = new Map<string, number>();
  onStates: () => void = () => undefined;
  private moving: readonly Moving[] = [];
  private floats: readonly Container[] = [];
  private high = HEAD_WHEN_UNKNOWN;
  hp: number;
  mp: number;
  sp: number;
  gone = false;
  private words = 1;

  constructor(public fighter: About, public home: readonly [number, number], dir: number, private readonly stateIcon: (id: string) => string | undefined, ours: boolean) {
    super({ id: fighter.id, name: fighter.kind === "creature" ? fighter.name.split(REMARK)[0]! : fighter.name, look: fighter.look, x: home[0], y: home[1], dir, hue: fighter.hue, ...(fighter.gear ? { gear: fighter.gear } : {}), ...(fighter.kind === "creature" ? { creature: fighter.id } : {}) });
    [this.hp, this.mp, this.sp] = [fighter.hp, fighter.mp, fighter.sp];
    barsOf(fighter, ours).forEach((kind, index) => {
      const [view, fill] = bar(BarColors[kind], index * (BAR_HEIGHT + 1));
      this.bars.set(kind, fill);
      this.over.addChild(view);
    });
    this.tag.style.fontSize = NAME_SIZE;
    this.tag.style.fill = colorOf(fighter, ours);
    this.ring.visible = false;
    this.body.renderable = fightLook.figures;
    this.addChildAt(this.ring, 1);
    this.addChild(this.over);
    this.over.y = this.high;
    this.fill();
  }

  /** The words shrink a little when the field is drawn large, so they do not cover the figures. */
  set drawnAt(scale: number) { this.words = Math.min(1, BIGGEST_WORDS / scale); this.tag.scale.set(this.words); this.over.scale.set(this.words); }
  /** Belongs to another place from now on, and walks there with the next step home. */
  settle(place: number, home: readonly [number, number]): void {
    this.fighter = { ...this.fighter, place };
    this.home = home;
  }
  get lasting(): readonly Lasting[] { return [...this.states.keys()].map((id) => ({ id, rounds: this.rounds.get(id) })); }
  passRound(): void { for (const [id, left] of this.rounds) this.rounds.set(id, Math.max(0, left - 1)); if (this.rounds.size > 0) this.onStates(); }
  get alive(): boolean { return this.hp > 0 && !this.gone; }
  /** Lies on the ground without life. */
  get fallen(): boolean { return this.action === FALLEN && this.hp <= 0; }
  /** The server lets the dead turn round and go home like everybody else. They stay on the ground, and slide home lying. */
  override stand(): void { if (!this.fallen) super.stand(); }
  override runTo(x: number, y: number, speed: number): Promise<void> {
    return this.fallen ? this.glide([x, y], Math.hypot(x - this.x, y - this.y) / speed) : super.runTo(x, y, speed);
  }
  /** Lays down whoever has no life left, when nothing else did. */
  layDown(): void { if (this.hp <= 0 && !this.gone && !this.fallen) void this.play(FALLEN); }
  set marked(on: boolean) { this.ring.visible = on; }

  /** Everything the server says about this fighter in one deed. */
  tell(news: Readonly<Record<string, Value>>, say: (words: string) => void, other: FighterView | undefined): void {
    const big = Boolean(news.cri);
    const number = (key: string): number | undefined => (news[key] === undefined || news[key] === null ? undefined : Number(news[key]));
    const change = (key: string, now: "hp" | "mp", color: string, sign: string): void => {
      const value = number(key);
      if (value === undefined) return;
      const size = Math.round(Math.abs(this[now] - value));
      if (sign !== "+" || value >= this[now]) this.float(`${sign}${size}`, color, big);
      this[now] = Math.max(0, value);
    };
    /** As in the original, a loss has no sign and a gain has one. */
    change("hHp", "hp", Colors.hurt, "");
    change("hMp", "mp", Colors.mana, "");
    change("rHp", "hp", Colors.heal, "+");
    change("rMp", "mp", Colors.mana, "+");
    if (number("reborn") !== undefined) { this.hp = number("reborn")!; this.float("Miễn tử", Colors.said, true); }
    this.hp = number("uHp") ?? this.hp;
    this.mp = number("uMp") ?? this.mp;
    this.sp = number("uSp") ?? number("rSp") ?? number("hSp") ?? this.sp;
    if (other && news.rtHp !== undefined) other.tell({ rHp: news.rtHp }, say, undefined);
    if (other && news.rtMp !== undefined) other.tell({ rMp: news.rtMp }, say, undefined);
    if (news.catchF) this.float("Bắt hụt", Colors.said, false);
    if (typeof news.skill === "string") say(news.skill);
    this.tellStates(news);
    const { status } = news;
    if (status) this.float(typeof status === "object" && !Array.isArray(status) ? String((status as Record<string, Value>).text ?? "") : String(status), Colors.said, false);
    for (const key of ["frontEff", "attackEff", "skillEff"]) if (number(key)) void this.show({ look: String(news[key]) });
    this.fill();
  }
  private tellStates(news: Readonly<Record<string, Value>>): void {
    const ids = (value: Value | undefined): readonly string[] => (value === undefined || value === null ? [] : typeof value === "object" ? Object.values(value).map(String) : [String(value)]);
    if (news.buffClear) for (const id of this.states.keys()) this.dropState(id);
    for (const id of [...ids(news.buffDel), ...ids(news.buffColDel)]) this.dropState(id);
    const added = news.buffAdd;
    if (added && typeof added === "object" && !Array.isArray(added)) {
      const { id, round } = added as Record<string, Value>;
      this.addState(String(id));
      const element = Elements[String(id)];
      if (element) this.float(element, Colors.hurt, false);
      if (Number(round) > 0) this.rounds.set(String(id), Number(round));
      this.onStates();
    }
  }
  private addState(id: string): void {
    this.dropState(id);
    const icon = this.stateIcon(id);
    if (!icon) return;
    const view = new Container();
    this.states.set(id, view);
    this.over.addChild(view);
    this.placeStates();
    Assets.load<Texture>(icon).then((texture) => {
      if (view.destroyed) return;
      const picture = new Sprite(texture);
      picture.setSize(STATE_SIZE);
      view.addChild(picture);
    }, (error: unknown) => console.warn(String(error)));
  }
  private dropState(id: string): void {
    this.states.get(id)?.destroy({ children: true });
    if (!this.states.delete(id)) return;
    this.rounds.delete(id);
    this.placeStates();
    this.onStates();
  }
  private placeStates(): void {
    [...this.states.values()].forEach((view, index, all) => view.position.set((index - all.length / 2) * (STATE_SIZE + 2), -STATE_SIZE - 4));
  }

  float(words: string, color: string, big: boolean): void {
    const view = new Text({ text: words, style: { fontFamily: "Nunito", fontSize: big ? Size.big : /\d/.test(words) ? Size.plain : Size.words, fontWeight: "900", fill: color, stroke: { color: "#2a0d08", width: 4, join: "round" } }, resolution: 2 });
    view.anchor.set(0.5, 1);
    view.scale.set(this.words);
    const others = this.floats.filter((one) => !one.destroyed);
    this.floats = [...others, view];
    const from = this.high - STATE_SIZE * this.words - others.length * FLOAT_GAP * this.words;
    const rise = (big ? Rise.big : Rise.plain) * this.words;
    this.addChild(view);
    this.moving = [...this.moving, { view, life: FLOAT_TIME, age: 0, move: (part) => { view.y = from - rise * Math.min(1, part / RISING); view.alpha = Math.min(1, (1 - part) * 4); } }];
  }
  /** Effects have their zero at the feet and run to their end. The promise ends with them. */
  async show(effect: Effect): Promise<void> {
    const made = await playedOn(effect);
    if (!made || this.destroyed) return;
    if (effect.under) this.addChildAt(made.view, 0);
    else this.addChild(made.view);
    await new Promise<void>((done) => { this.moving = [...this.moving, { ...made, age: 0, done }]; });
  }
  /** Whoever waits for a picture on this fighter goes on when the fighter is taken away. */
  override destroy(options?: Parameters<Actor["destroy"]>[0]): void {
    const waiting = this.moving.filter(({ view }) => view !== this.body);
    super.destroy(options);
    for (const { done } of waiting) done?.();
  }
  /** Slides to a place without a step, as the original does for dodging and for changing places. */
  glide([x, y]: readonly [number, number], seconds: number): Promise<void> {
    const [left, top] = [this.x, this.y];
    return new Promise((done) => {
      this.moving = [...this.moving, { view: this.body, life: seconds, age: 0, move: (part) => { this.position.set(left + (x - left) * part, top + (y - top) * part); }, done }];
    });
  }
  /** Fades the figure in or out, and ends when it is done. */
  fade(from: number, to: number, seconds: number): Promise<void> {
    return new Promise((done) => {
      this.moving = [...this.moving, { view: this.body, life: seconds, age: 0, move: (part) => { this.alpha = from + (to - from) * part; }, done }];
    });
  }

  override update(seconds: number): void {
    super.update(seconds * (this.action === STAND ? 1 : PACE));
    const ended: Moving[] = [];
    for (const one of this.moving) {
      one.age += seconds * PACE;
      one.move(Math.min(one.age / one.life, 1));
      if (one.age >= one.life) ended.push(one);
    }
    if (ended.length === 0) return;
    this.moving = this.moving.filter((one) => !ended.includes(one));
    for (const { view, done } of ended) {
      if (view !== this.body) view.destroy({ children: true });
      done?.();
    }
  }
  protected override dressed(): void {
    this.high = (this.sheet?.head ?? 0) - (this.sheet?.foot?.[1] ?? -HEAD_WHEN_UNKNOWN) - BARS_ABOVE;
    this.over.y = this.high;
  }
  private fill(): void {
    const { hpMax, mpMax, spMax } = this.fighter;
    const most: Readonly<Record<Bar, number>> = { hp: hpMax, mp: mpMax, sp: spMax };
    for (const [kind, fill] of this.bars) fill.scale.x = Math.max(0, Math.min(1, this[kind] / Math.max(1, most[kind])));
  }
}
