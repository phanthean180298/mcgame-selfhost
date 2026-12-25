/** Someone on the map: draws the frames of a sheet, walks along a route and carries a name. */
import { Container, Graphics, Matrix, Sprite, Text } from "pixi.js";
import type { Someone } from "../game/session.ts";
import { lineOf, type WornTitles } from "../game/titles.ts";
import { titleTable } from "../ui/data.ts";
import { facing, type Point } from "./ground.ts";
import { glowFilter } from "./glow.ts";
import { loadSheet, type Sheet } from "./sheet.ts";
import { sheetOf } from "./look.ts";
import { shadeKey, shadeOf } from "./shade.ts";

export const STAND = 0;
const RUN = 1;
const FALLEN = 4;
/** The original moves 10 dots every 40 ms. */
export const SPEED = 250;
/** The original writes every name in yellow, 10 dots under the feet. */
const NAME_DOWN = 10;
const NAME_COLOR = "#ffff00";
/** How long an action lasts when its pictures are missing or late. */
const NO_PICTURE_WAIT = 0.4;
/** One line of words under the feet to the next, as in the original. */
const LINE = 15;
const HALF_WIDTH = 42;
const NAME_ROOM = 28;
/** Riders stand and run in pictures of their own, this many numbers further on. */
const RIDER = 8;
const matrix = new Matrix();
interface Mounted { readonly rider: Sheet; readonly animal: Sheet }

export class Actor extends Container {
  protected readonly body = new Container();
  /** The animal somebody rides, behind the figure. */
  private readonly under = new Container();
  private mounted: Mounted | undefined;
  protected readonly tag: Text;
  private badge: Text | undefined;
  private lines: readonly Text[] = [];
  /** From the feet to the top of the figure. */
  private tall = 90;
  protected sheet: Sheet | undefined;
  /** The keys of the sheets this figure wears, for keeping them in memory. */
  private wearing = "";
  private riding: readonly string[] = [];
  private speed = SPEED;
  private onPlayed: (() => void) | undefined;
  private route: readonly Point[] = [];
  private action = STAND;
  private clock = Math.random() * 1000;
  private drawn = "";
  dir: number;
  onArrive: () => void = () => undefined;

  constructor(public about: Someone) {
    super();
    this.dir = about.dir;
    this.position.set(about.x, about.y);
    this.tag = new Text({ text: about.name, style: { fontFamily: "Nunito", fontSize: 14, fontWeight: "700", fill: NAME_COLOR, stroke: { color: "#10222b", width: 3, join: "round" } }, resolution: 2 });
    this.tag.anchor.set(0.5, 0);
    this.tag.y = NAME_DOWN;
    this.addChild(new Graphics().ellipse(0, 0, 24, 9).fill({ color: "#000000", alpha: 0.28 }), this.under, this.body, this.tag);
    this.dress();
    this.showTitles();
  }
  /** Loads the pictures of the look. The old ones stay until the new ones are there. */
  private dress(): void {
    const { look } = this.about;
    const name = sheetOf(look);
    if (name) this.wear(name).then((sheet) => { if (this.destroyed || look !== this.about.look) return; this.sheet = sheet; this.draw(true); this.dressed(); if (this.about.ride) this.ride(this.about.ride); }, (error: unknown) => console.warn(String(error)));
  }
  get worn(): readonly string[] { return [this.wearing, ...this.riding]; }
  /** Gets on an animal, or off again. Special clothes have no pictures for riding, so they stay on foot as in the original. */
  ride(animal: string | undefined): void {
    const { ride: _, ...rest } = this.about;
    this.about = animal ? { ...rest, ride: animal } : rest;
    const [own, name] = [sheetOf(this.about.look), animal && sheetOf(animal)];
    if (!own || !name) { this.mounted = undefined; this.riding = []; this.draw(true); return; }
    const { look } = this.about;
    this.saddle(own, name).then((mounted) => { if (this.destroyed || look !== this.about.look || animal !== this.about.ride) return; this.mounted = mounted; this.draw(true); }, () => { if (animal === this.about.ride) { this.mounted = undefined; this.draw(true); } });
  }
  private async saddle(own: string, name: string): Promise<Mounted> {
    const shade = await shadeOf(this.about);
    const rider = `${own}-ride`;
    this.riding = [shadeKey(rider, shade), name];
    const [one, animal] = await Promise.all([loadSheet(rider, shade), loadSheet(name)]);
    return { rider: one, animal };
  }
  change(look: string): void {
    if (look === this.about.look) return;
    this.about = { ...this.about, look };
    this.dress();
  }
  /** The figure under the mouse has a white rim. */
  set lit(on: boolean) { this.body.filters = on ? [glowFilter()] : []; }
  /** The place above the head, on the screen. */
  get top(): { readonly x: number; readonly y: number } { return this.toGlobal({ x: 0, y: -this.tall }); }
  set named(on: boolean) { this.tag.visible = on; for (const line of this.lines) line.visible = on; }
  entitle(change: Partial<WornTitles>): void {
    this.about = { ...this.about, titles: { lasting: 0, timed: 0, ...this.about.titles, ...change } };
    this.showTitles();
  }
  /** The lasting title takes the place of the name, which goes one line down. */
  private showTitles(): void {
    const { titles } = this.about;
    if (!titles) return;
    titleTable().then((all) => {
      if (this.destroyed || titles !== this.about.titles) return;
      for (const line of this.lines) line.destroy();
      const [over, under] = [all[titles.lasting], all[titles.timed]];
      this.tag.y = NAME_DOWN + (over ? LINE : 0);
      this.lines = [...(over ? [this.titleLine(lineOf(over), over.color, NAME_DOWN)] : []), ...(under ? [this.titleLine(lineOf(under, titles.own), under.color, this.tag.y + LINE)] : [])];
      for (const line of this.lines) line.visible = this.tag.visible;
      if (this.lines.length > 0) this.addChild(...this.lines);
    }).catch((error: unknown) => console.warn("The titles could not be shown.", error));
  }
  private titleLine(text: string, fill: string, down: number): Text {
    const words = new Text({ text, style: { fontFamily: "Nunito", fontSize: 12, fontWeight: "700", fill, stroke: { color: "#10222b", width: 3, join: "round" } }, resolution: 2 });
    words.anchor.set(0.5, 0);
    words.y = down;
    return words;
  }

  private async wear(name: string): Promise<Sheet> {
    this.wearing = name;
    const shade = await shadeOf(this.about);
    this.wearing = shadeKey(name, shade);
    return loadSheet(name, shade);
  }
  /** A sign over the head, like the "!" of a quest. An empty text takes it away. */
  sign(text: string, color: string): void {
    this.badge?.destroy();
    this.badge = undefined;
    if (!text) return;
    this.badge = new Text({ text, style: { fontFamily: "Nunito", fontSize: 34, fontWeight: "900", fill: color, stroke: { color: "#10222b", width: 5, join: "round" } }, resolution: 2 });
    this.badge.anchor.set(0.5, 1);
    this.badge.y = -this.tall;
    this.addChild(this.badge);
  }
  /** Runs when the pictures are there. */
  protected dressed(): void { /* nobody waits for it on a map */ }
  /** Plays an action once. A fallen fighter stays down, everybody else stands again. */
  play(action: number): Promise<void> {
    this.route = [];
    this.stopPlaying();
    this.action = action;
    this.clock = 0;
    return new Promise((done) => { this.onPlayed = done; });
  }
  /** Stands at once, whatever the figure was doing. */
  stand(): void {
    this.stopPlaying();
    this.go([]);
  }
  /** Runs straight to a place, for fights. */
  runTo(x: number, y: number, speed: number): Promise<void> {
    this.stopPlaying();
    this.speed = speed;
    return new Promise((done) => {
      this.onArrive = () => { this.onArrive = () => undefined; done(); };
      this.go([[x, y]]);
    });
  }
  private stopPlaying(): void {
    const { onPlayed } = this;
    this.onPlayed = undefined;
    onPlayed?.();
  }

  /** Whether a spot on the map lies on this figure. */
  covers(x: number, y: number): boolean { return Math.abs(x - this.x) < HALF_WIDTH && y > this.y - this.tall && y < this.y + NAME_ROOM; }
  get walking(): boolean { return this.route.length > 0; }
  get at(): Point { return [this.x, this.y]; }
  go(route: readonly Point[]): void {
    this.route = route;
    this.action = route.length > 0 ? RUN : STAND;
  }
  place(x: number, y: number): void {
    this.go([]);
    this.position.set(x, y);
  }

  update(seconds: number): void {
    this.clock += seconds;
    if (this.onPlayed && !this.sheet && this.clock > NO_PICTURE_WAIT) this.stopPlaying();
    if (this.route.length > 0) this.step(seconds * this.speed);
    this.zIndex = this.y;
    this.draw(false);
  }

  private step(length: number): void {
    let left = length;
    while (left > 0 && this.route.length > 0) {
      const [x, y] = this.route[0]!;
      const [dx, dy] = [x - this.x, y - this.y];
      const far = Math.hypot(dx, dy);
      this.dir = facing(dx, dy, this.dir);
      if (far > left) {
        this.position.set(this.x + (dx / far) * left, this.y + (dy / far) * left);
        return;
      }
      this.position.set(x, y);
      this.route = this.route.slice(1);
      left -= far;
    }
    this.action = STAND;
    this.onArrive();
  }

  private draw(fresh: boolean): void {
    const rides = this.mounted && this.action <= RUN ? this.mounted : undefined;
    const sheet = rides?.rider ?? this.sheet;
    if (!sheet) return;
    const passed = Math.floor(this.clock * sheet.rate);
    const [frame, count] = this.frameOf(sheet, rides ? this.action + RIDER : this.action, passed);
    if (this.onPlayed && passed >= count) {
      if (this.action !== FALLEN) this.action = STAND;
      this.stopPlaying();
    }
    const key = `${rides ? "on" : ""}${frame}`;
    const [isNew, isOther] = [fresh || key !== this.drawn, fresh || key.startsWith("on") !== this.drawn.startsWith("on")];
    if (!isNew) return;
    this.drawn = key;
    put(this.body, sheet, frame);
    this.under.visible = Boolean(rides);
    if (rides) put(this.under, rides.animal, this.frameOf(rides.animal, this.action + RIDER, passed)[0]);
    if (isOther) this.plant(sheet, rides?.animal);
  }
  private frameOf(sheet: Sheet, action: number, passed: number): readonly [frame: number, count: number] {
    const [first, count] = sheet.parts[`${this.dir}-${action}`] ?? sheet.parts[`${this.dir}-${STAND}`] ?? [0, 1];
    const once = this.onPlayed !== undefined || this.action === FALLEN;
    return [first + (once ? Math.min(passed, count - 1) : passed % Math.max(count, 1)), count];
  }
  /** Puts the feet on the spot where the figure stands. */
  private plant(sheet: Sheet, animal: Sheet | undefined): void {
    const { width = 0, height = 0 } = this.body.getLocalBounds();
    const [x, y] = sheet.foot ?? [width / 2, height];
    this.body.position.set(-x, -y);
    if (animal?.foot) this.under.position.set(-animal.foot[0], -animal.foot[1]);
    this.tall = Math.max(y - this.body.getLocalBounds().y, 40);
    if (this.badge) this.badge.y = -this.tall;
  }
}
function put(body: Container, sheet: Sheet, frame: number): void {
  const placed = sheet.frames[frame] ?? [];
  while (body.children.length < placed.length) body.addChild(new Sprite());
  body.children.forEach((child, index) => {
    const placing = placed[index];
    child.visible = Boolean(placing);
    if (!placing) return;
    const [picture, a, b, c, d, tx, ty, alpha] = placing;
    (child as Sprite).texture = sheet.textures[picture]!;
    child.setFromMatrix(matrix.set(a, b, c, d, tx, ty));
    child.alpha = alpha;
  });
}
