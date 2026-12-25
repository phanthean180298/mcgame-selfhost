/** One fighter: the figure of a map, with bars, states, numbers that fly up, and effects. */
import { Container, Graphics, Sprite, Text, Texture, Assets, Matrix } from "pixi.js";
import type { Fighter as About } from "../game/battle.ts";
import type { Effect } from "../game/effects.ts";
import type { Value } from "../net/channel.ts";
import { Actor } from "./actor.ts";
import { sheetOf } from "./look.ts";
import { loadSheet, middleOf } from "./sheet.ts";

const BAR_WIDTH = 56;
const BAR_HEIGHT = 5;
const BARS_ABOVE = 10;
const HEAD_WHEN_UNKNOWN = -90;
const STATE_SIZE = 20;
const FLOAT_TIME = 1.1;
const FLOAT_HEIGHT = 55;
const RUNG = 24;
const Colors = { hurt: "#ff4a3d", heal: "#5dff5d", mana: "#5cc8ff", said: "#ffe98a" } as const;
const matrix = new Matrix();
interface Moving { readonly view: Container; readonly life: number; age: number; readonly move: (part: number) => void; readonly done?: () => void }

function bar(color: number, y: number): readonly [Container, Graphics] {
  const fill = new Graphics().rect(0, 0, BAR_WIDTH, BAR_HEIGHT).fill(color);
  const view = new Container({ position: { x: -BAR_WIDTH / 2, y } });
  view.addChild(new Graphics().rect(-1, -1, BAR_WIDTH + 2, BAR_HEIGHT + 2).fill({ color: "#10222b", alpha: 0.85 }), fill);
  return [view, fill];
}

export class FighterView extends Actor {
  private readonly over = new Container();
  private readonly ring = new Graphics().ellipse(0, 0, 34, 14).stroke({ color: "#ffe98a", width: 3 });
  private readonly life: Graphics;
  private readonly mana: Graphics;
  private readonly states = new Map<string, Container>();
  private moving: readonly Moving[] = [];
  private high = HEAD_WHEN_UNKNOWN;
  hp: number;
  mp: number;
  sp: number;
  gone = false;

  constructor(public fighter: About, public home: readonly [number, number], dir: number, private readonly stateIcon: (id: string) => string | undefined) {
    super({ id: fighter.id, name: `${fighter.name} (${fighter.level})`, look: fighter.look, x: home[0], y: home[1], dir, hue: fighter.hue, ...(fighter.kind === "creature" ? { creature: fighter.id } : {}) });
    [this.hp, this.mp, this.sp] = [fighter.hp, fighter.mp, fighter.sp];
    const [lifeBar, life] = bar(0xe8423a, 0);
    const [manaBar, mana] = bar(0x3aa0e8, BAR_HEIGHT + 2);
    [this.life, this.mana] = [life, mana];
    this.over.addChild(lifeBar, manaBar);
    this.ring.visible = false;
    this.addChildAt(this.ring, 1);
    this.addChild(this.over);
    this.over.y = this.high;
    this.fill();
  }

  /** Belongs to another place from now on, and walks there with the next step home. */
  settle(place: number, home: readonly [number, number]): void {
    this.fighter = { ...this.fighter, place };
    this.home = home;
  }
  get stateIds(): readonly string[] { return [...this.states.keys()]; }
  get alive(): boolean { return this.hp > 0 && !this.gone; }
  set marked(on: boolean) { this.ring.visible = on; }

  /** Everything the server says about this fighter in one deed. */
  tell(news: Readonly<Record<string, Value>>, say: (words: string) => void, other: FighterView | undefined): void {
    const big = Boolean(news.cri);
    const number = (key: string): number | undefined => (news[key] === undefined || news[key] === null ? undefined : Number(news[key]));
    const change = (key: string, now: "hp" | "mp", color: string, sign: string): void => {
      const value = number(key);
      if (value === undefined) return;
      const size = Math.round(Math.abs(this[now] - value));
      if (sign === "-" || size > 0) this.float(`${sign}${size}`, color, big);
      this[now] = Math.max(0, value);
    };
    change("hHp", "hp", Colors.hurt, "-");
    change("hMp", "mp", Colors.mana, "-");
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
    for (const key of ["frontEff", "attackEff", "skillEff"]) if (number(key)) void this.show({ look: String(news[key]), size: 1 });
    this.fill();
  }
  private tellStates(news: Readonly<Record<string, Value>>): void {
    const ids = (value: Value | undefined): readonly string[] => (value === undefined || value === null ? [] : typeof value === "object" ? Object.values(value).map(String) : [String(value)]);
    if (news.buffClear) for (const id of this.states.keys()) this.dropState(id);
    for (const id of [...ids(news.buffDel), ...ids(news.buffColDel)]) this.dropState(id);
    const added = news.buffAdd;
    if (added && typeof added === "object" && !Array.isArray(added)) this.addState(String((added as Record<string, Value>).id));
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
    this.states.delete(id);
    this.placeStates();
  }
  private placeStates(): void {
    [...this.states.values()].forEach((view, index, all) => view.position.set((index - all.length / 2) * (STATE_SIZE + 2), -STATE_SIZE - 4));
  }

  float(words: string, color: string, big: boolean): void {
    const view = new Text({ text: words, style: { fontFamily: "Nunito", fontSize: big ? 34 : 24, fontWeight: "900", fill: color, stroke: { color: "#2a0d08", width: 4, join: "round" } }, resolution: 2 });
    view.anchor.set(0.5, 1);
    const from = this.high - 6 - this.moving.length * 6;
    this.addChild(view);
    this.moving = [...this.moving, { view, life: FLOAT_TIME, age: 0, move: (part) => { view.y = from - FLOAT_HEIGHT * Math.sqrt(part); view.alpha = Math.min(1, (1 - part) * 3); } }];
  }
  /** Effects are drawn around the feet, as in the original. */
  async show({ look, size, middle, times = 1 }: Effect): Promise<void> {
    const name = sheetOf(look);
    const sheet = name && await loadSheet(name).catch(() => undefined);
    if (!sheet || this.destroyed) return;
    const view = new Container({ scale: size });
    if (middle) {
      const [x, y] = middleOf(sheet);
      view.position.set(-x * size, this.high / 2 - y * size);
    }
    this.addChild(view);
    const { length } = sheet.frames;
    let drawn = -1;
    const move = (part: number): void => {
      const frame = Math.min(length * times - 1, Math.floor(part * length * times)) % length;
      if (frame === drawn) return;
      drawn = frame;
      view.removeChildren().forEach((child) => child.destroy());
      for (const [picture, a, b, c, d, tx, ty, alpha] of sheet.frames[frame] ?? []) {
        const sprite = new Sprite(sheet.textures[picture]!);
        sprite.setFromMatrix(matrix.set(a, b, c, d, tx, ty));
        sprite.alpha = alpha;
        view.addChild(sprite);
      }
    };
    this.moving = [...this.moving, { view, life: (length * times) / (sheet.rate || RUNG), age: 0, move }];
  }
  /** Fades the figure in or out, and ends when it is done. */
  fade(from: number, to: number, seconds: number): Promise<void> {
    return new Promise((done) => {
      this.moving = [...this.moving, { view: this.body, life: seconds, age: 0, move: (part) => { this.alpha = from + (to - from) * part; }, done }];
    });
  }

  override update(seconds: number): void {
    super.update(seconds);
    const ended: Moving[] = [];
    for (const one of this.moving) {
      one.age += seconds;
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
    this.life.scale.x = Math.min(1, this.hp / this.fighter.hpMax);
    this.mana.scale.x = Math.min(1, this.mp / Math.max(1, this.fighter.mpMax));
  }
}
