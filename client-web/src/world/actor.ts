/** Someone on the map: draws the frames of a sheet, walks along a route and carries a name. */
import { Container, Graphics, Text } from "pixi.js";
import type { Work } from "../game/gathering.ts";
import { dyeOn, type Someone } from "../game/session.ts";
import { lineOf, type WornTitles } from "../game/titles.ts";
import { areWingsBehind, wingSpot, type Gear, type GearChange, type Part, type WornData } from "../game/worn.ts";
import { titleTable, wornData } from "../ui/data.ts";
import { FACE } from "../ui/face.ts";
import { Attire } from "./attire.ts";
import { Decorations } from "./decorations.ts";
import { putFrame } from "./frames.ts";
import { facing, type Point } from "./ground.ts";
import { glowFilter, lightFilter } from "./glow.ts";
import { LeaderFlag } from "./leaderFlag.ts";
import { Seat } from "./seat.ts";
import { loadSheet, type Sheet } from "./sheet.ts";
import { sheetOf } from "./look.ts";
import { shadeKey, shadeOf } from "./shade.ts";

export const STAND = 0;
/** The ordinary run of the original. Number 1 is the fast one, the same pictures at twice the pace. */
const RUN = 2;
export const FALLEN = 4;
/** The original moves 10 dots every 40 ms. */
export const SPEED = 250;
export const isDrawn = ({ frames }: Pick<Sheet, "frames">, [first, count]: readonly [number, number]): boolean => frames.slice(first, first + count).some(({ length }) => length > 0);
/** The original writes every name in yellow, 10 dots under the feet. */
const NAME_DOWN = 10;
const NAME_COLOR = "#ffff00";
/** The name of a building is a pale green. */
const STILL_COLOR = "#ccffcc";
/** Lower than anybody who walks. */
const ON_THE_GROUND = -100_000;
/** The words under a figure as in the original: small, with a thin dark edge (RoundedText). */
const NAME_STYLE = { fontFamily: FACE, fontSize: 12, stroke: { color: "#000000", width: 2, alpha: 0.6, join: "round" } } as const;
/** How long an action lasts when its pictures are missing or late. */
const NO_PICTURE_WAIT = 0.4;
/** One line of words under the feet to the next, as in the original. */
const LINE = 15;
const HALF_WIDTH = 42;
const NAME_ROOM = 28;
/** Riders stand and run in pictures of their own, this many numbers further on. */
const RIDER = 8;
/** How high people fly, and how long the way up takes, as in the original. */
const FLIGHT = 100;
const RISE_TIME = 2;
/** Wings beat in pictures of their own, whatever the figure does. */
const BEAT = 0;
const DIRECTIONS = 8;
const PET = "pet";
/** From behind to before: wings, flyer, animal, figure, weapon, wings, front of the flyer. */
const Depth = { wingsBehind: -3, flyer: -2, animal: -1, figure: 0, weapon: 1, wingsBefore: 2, flyerFront: 3, flag: 100 } as const;
interface Mounted { readonly rider: Sheet; readonly animal: Sheet }

export class Actor extends Container {
  protected readonly body = new Container();
  /** The animal somebody rides, behind the figure. */
  private readonly under = new Container();
  /** Everything that rises when somebody flies. The name and the shadow stay on the ground. */
  private readonly figure = new Container({ sortableChildren: true });
  private readonly attire: Readonly<Record<Part, Attire>> = { weapon: new Attire(), wings: new Attire(), flyer: new Attire(), flyerFront: new Attire() };
  /** Pets have no flyers of their own: they sit in a cloud. */
  private readonly seat: Seat | undefined;
  private readonly decorations: Decorations;
  private gearSheets: Partial<Record<Part, string>> = {};
  private places: WornData | undefined;
  private isAloft = false;
  private lift = 0;
  private mounted: Mounted | undefined;
  protected readonly tag: Text;
  private badge: Container | undefined;
  private bar: Container | undefined;
  private flag: LeaderFlag | undefined;
  private lines: readonly Text[] = [];
  /** From the feet to the top of the figure. */
  private tall = 90;
  protected sheet: Sheet | undefined;
  /** The keys of the sheets this figure wears, for keeping them in memory. */
  private wearing = "";
  private riding: readonly string[] = [];
  private speed = SPEED;
  private onPlayed: (() => void) | undefined;
  /** In a fight an action stops on its last picture until the next deed, as in the original. */
  protected holds = false;
  private isHeld = false;
  private route: readonly Point[] = [];
  protected action = STAND;
  private clock = Math.random() * 1000;
  /** The time of the decorations, which go on whatever the figure does. */
  private steps = 0;
  private drawn = "";
  dir: number;
  /** What it gathers now. */
  work: Work | undefined;
  onArrive: () => void = () => undefined;

  constructor(public about: Someone) {
    super();
    this.dir = about.dir;
    this.position.set(about.x, about.y);
    this.tag = new Text({ text: about.name, style: { ...NAME_STYLE, fill: about.still ? STILL_COLOR : NAME_COLOR }, resolution: 2 });
    this.tag.anchor.set(0.5, 0);
    this.tag.y = NAME_DOWN;
    if (!about.still) this.addChild(new Graphics().ellipse(0, 0, 24, 9).fill({ color: "#000000", alpha: 0.28 }));
    this.addChild(this.figure, this.tag);
    this.under.zIndex = Depth.animal;
    this.figure.addChild(this.under, this.body, ...Object.values(this.attire).map(({ view }) => view));
    this.decorations = new Decorations(this.figure);
    this.decorate();
    this.dress();
    if (about.id.startsWith(PET)) this.seat = new Seat(this.figure, [Depth.flyer, Depth.flyerFront]);
    if (about.flies) this.soar(true, true);
    this.showTitles();
  }
  /** Loads the pictures of the look. The old ones stay until the new ones are there. The original has no pictures for a few costumes: then the figure of the class stands there. */
  private dress(): void {
    const { look } = this.about;
    const name = sheetOf(look);
    this.dressGear();
    if (name) this.wear(name).then((sheet) => { if (this.destroyed || look !== this.about.look) return; this.sheet = sheet; this.draw(true); this.dressed(); if (this.about.ride) this.ride(this.about.ride); }, (error: unknown) => {
      console.warn(String(error));
      const { own } = this.about;
      if (!this.destroyed && look === this.about.look && own) this.change(own);
    });
  }
  get worn(): readonly string[] { return [this.wearing, ...this.riding, ...Object.values(this.gearSheets), ...this.decorations.worn]; }
  /** Crowns, lights and rings of the vessels. */
  decorate(shown = this.about.shown): void {
    this.about = { ...this.about, ...(shown ? { shown } : {}) };
    if (shown) wornData().then((data) => { if (!this.destroyed && shown === this.about.shown) this.decorations.show(data, shown, this.mounted !== undefined); }).catch((error: unknown) => console.warn("The decorations could not be read.", error));
  }
  override destroy(options?: Parameters<Container["destroy"]>[0]): void {
    this.decorations.destroy();
    super.destroy(options);
  }
  /** Puts on or takes off what is worn over the figure. */
  gear(change: GearChange): void {
    this.about = { ...this.about, gear: { ...this.about.gear, ...change } as Gear };
    this.dressGear();
  }
  private dressGear(): void {
    const { gear } = this.about;
    if (!gear) return;
    this.shine();
    wornData().then((data) => {
      if (this.destroyed || gear !== this.about.gear) return;
      this.places = data;
      const flies = this.isAloft || this.lift > 0;
      this.put("weapon", data.figures.includes(this.about.look) ? gear.weapon : undefined);
      this.put("wings", data.wings.stand[this.about.look] ? gear.wings : undefined);
      this.put("flyer", flies ? gear.flyer : undefined);
      this.put("flyerFront", flies ? gear.flyerFront : undefined);
    }).catch((error: unknown) => console.warn("What people wear could not be read.", error));
  }
  /** Weapons shine unless the player turned effects off. */
  static shines = true;
  shine(): void {
    const glow = Actor.shines ? this.about.gear?.glow : undefined;
    this.attire.weapon.view.filters = glow ? [lightFilter(glow)] : [];
  }
  private put(part: Part, code: string | undefined): void {
    const name = code && sheetOf(code);
    if ((name || undefined) === this.gearSheets[part]) return;
    const { [part]: _, ...rest } = this.gearSheets;
    this.gearSheets = name ? { ...rest, [part]: name } : rest;
    if (!name) return this.attire[part].wear(undefined);
    /** A few things of the original have no pictures. */
    loadSheet(name).then((sheet) => { if (!this.destroyed && this.gearSheets[part] === name) this.attire[part].wear(sheet); }, (error: unknown) => { this.attire[part].wear(undefined); console.warn(String(error)); });
  }
  get aloft(): boolean { return this.isAloft; }
  get isDown(): boolean { return !this.isAloft && this.lift === 0; }
  /** Rises into the air or comes down again, slowly or at once. */
  soar(up: boolean, now = false): void {
    this.isAloft = up;
    if (now) this.lift = up ? FLIGHT : 0;
    this.dressGear();
    if (up) this.seat?.call();
  }
  private rise(seconds: number): void {
    const goal = this.isAloft ? FLIGHT : 0;
    if (this.lift !== goal) {
      const step = (seconds / RISE_TIME) * FLIGHT;
      this.lift = goal > this.lift ? Math.min(goal, this.lift + step) : Math.max(goal, this.lift - step);
      if (this.lift === 0) this.dressGear();
    }
    if (this.figure.y !== -this.lift) this.figure.y = -this.lift;
    this.seat?.update(seconds, this.isAloft || this.lift > 0);
  }
  /** Gets on an animal, or off again. Special clothes have no pictures for riding, so they stay on foot as in the original. */
  ride(animal: string | undefined): void {
    const { ride: _, ...rest } = this.about;
    this.about = animal ? { ...rest, ride: animal } : rest;
    const [own, name] = [sheetOf(this.about.look), animal && sheetOf(animal)];
    if (!own || !name) { this.mounted = undefined; this.riding = []; this.decorate(); this.draw(true); return; }
    const { look } = this.about;
    this.saddle(own, name).then((mounted) => { if (this.destroyed || look !== this.about.look || animal !== this.about.ride) return; this.mounted = mounted; this.decorate(); this.draw(true); }, () => { if (animal === this.about.ride) { this.mounted = undefined; this.draw(true); } });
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
    const { dye } = this.about;
    this.about = { ...this.about, look, ...(dye === undefined ? {} : { hue: dyeOn(look, dye) }) };
    this.dress();
  }
  /** The figure under the mouse has a white rim. */
  set lit(on: boolean) { this.body.filters = on ? [glowFilter()] : []; }
  /** Lit in a colour, or in white without one. */
  set glowing(colour: string | undefined) { this.body.filters = [colour ? lightFilter(colour) : glowFilter()]; }
  /** The place above the head, on the screen. */
  get top(): { readonly x: number; readonly y: number } { return this.toGlobal({ x: 0, y: -this.tall - this.lift }); }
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
    const words = new Text({ text, style: { ...NAME_STYLE, fill }, resolution: 2 });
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
    if (!text) return this.carry(undefined);
    const words = new Text({ text, style: { fontFamily: FACE, fontSize: 34, fontWeight: "900", fill: color, stroke: { color: "#10222b", width: 5, join: "round" } }, resolution: 2 });
    words.anchor.set(0.5, 1);
    this.carry(words);
  }
  /** Something drawn over the head. */
  carry(view: Container | undefined): void {
    this.badge?.destroy();
    this.badge = view;
    if (!view) return;
    view.y = -this.tall;
    this.addChild(view);
  }
  /** The flag of a group leader. It rises with the figure. */
  set leads(on: boolean) {
    if (on === (this.flag !== undefined)) return;
    this.flag?.destroy({ children: true });
    this.flag = on ? new LeaderFlag() : undefined;
    if (!this.flag) return;
    this.flag.zIndex = Depth.flag;
    this.figure.addChild(this.flag);
  }
  get leads(): boolean { return this.flag !== undefined; }
  /** A bar of life at its own height. */
  crown(view: Container): void {
    this.bar?.destroy();
    this.bar = view;
    this.addChild(view);
  }
  /** How many dots it walks in a second. */
  set pace(speed: number) { this.speed = speed; }
  /** Runs when the pictures are there. */
  protected dressed(): void { /* nobody waits for it on a map */ }
  /** Plays an action once. A fallen fighter stays down, everybody else stands again. */
  play(action: number): Promise<void> {
    this.route = [];
    this.stopPlaying();
    this.isHeld = false;
    this.action = action;
    this.clock = 0;
    return new Promise((done) => { this.onPlayed = done; });
  }
  /** Whether an action is over and its last picture still stands there. */
  get held(): boolean { return this.isHeld; }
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
  covers(x: number, y: number): boolean { return Math.abs(x - this.x) < HALF_WIDTH && y > this.y - this.tall - this.lift && y < this.y + NAME_ROOM; }
  get walking(): boolean { return this.route.length > 0; }
  get at(): Point { return [this.x, this.y]; }
  go(route: readonly Point[]): void {
    this.route = route;
    this.isHeld = false;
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
    this.zIndex = this.about.still === "ground" ? ON_THE_GROUND + this.y : this.y;
    this.rise(seconds);
    this.steps += seconds;
    this.decorations.draw(this.steps, this.mounted !== undefined && !this.isAloft);
    this.decorations.walk(this.steps, this.walking && this.isDown, this.parent, this.x, this.y);
    this.draw(false);
    this.flag?.draw(this.steps, this.tall, this.badge?.height ?? 0);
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
    const flies = this.isAloft || this.lift > 0;
    const rides = this.mounted && this.action <= RUN && !flies ? this.mounted : undefined;
    const sheet = rides?.rider ?? this.sheet;
    if (!sheet) return;
    const passed = Math.floor(this.clock * sheet.rate);
    const [frame, count] = this.frameOf(sheet, this.poseOf(Boolean(rides), flies), passed);
    if (this.onPlayed && passed >= count) {
      if (this.holds) this.isHeld = true;
      else if (this.action !== FALLEN) this.action = STAND;
      this.stopPlaying();
    }
    this.drawAttire(Boolean(rides), flies);
    const key = `${rides ? "on" : ""}${frame}`;
    const [isNew, isOther] = [fresh || key !== this.drawn, fresh || key.startsWith("on") !== this.drawn.startsWith("on")];
    if (!isNew) return;
    this.drawn = key;
    putFrame(this.body, sheet, frame);
    this.under.visible = Boolean(rides);
    if (rides) putFrame(this.under, rides.animal, this.frameOf(rides.animal, this.action + RIDER, passed)[0]);
    if (isOther) this.plant(sheet, rides?.animal);
  }
  /** Who flies stands on the flyer, which moves instead. */
  private poseOf(rides: boolean, flies: boolean): number { return rides ? this.action + RIDER : flies && this.action === RUN ? STAND : this.action; }
  private drawAttire(rides: boolean, flies: boolean): void {
    const { attire: { weapon, wings, flyer, flyerFront }, places, dir } = this;
    if (!places) return;
    const pose = this.poseOf(rides, flies);
    const [x, y] = wingSpot(places, this.about.look, dir, pose === RUN || pose === RUN + RIDER, rides);
    const frameIn = (action: number, facing = dir) => (sheet: Sheet): number => this.frameOf(sheet, action, Math.floor(this.clock * sheet.rate), facing)[0];
    weapon.view.visible = weapon.has(`${dir}-${pose}`);
    weapon.draw(frameIn(pose), Depth.weapon);
    wings.view.visible = wings.isThere && this.action !== FALLEN;
    const isTurned = wings.lacks(`${dir}-${BEAT}`);
    wings.draw(frameIn(BEAT, isTurned ? (DIRECTIONS - dir) % DIRECTIONS : dir), areWingsBehind(dir) ? Depth.wingsBehind : Depth.wingsBefore, [x, y - (rides ? places.heights[this.about.ride ?? ""] ?? 0 : 0)], isTurned);
    flyer.draw(frameIn(this.action), Depth.flyer);
    flyerFront.draw(frameIn(this.action), Depth.flyerFront);
  }
  private frameOf(sheet: Sheet, action: number, passed: number, dir = this.dir): readonly [frame: number, count: number] {
    const own = sheet.parts[`${dir}-${action}`];
    /** Some figures have an action without any picture, and would vanish in it. */
    const [first, count] = (own && isDrawn(sheet, own) ? own : undefined) ?? sheet.parts[`${dir}-${STAND}`] ?? [0, 1];
    const once = this.onPlayed !== undefined || this.isHeld || this.action === FALLEN;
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
