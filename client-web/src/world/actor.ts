/** Someone on the map: draws the frames of a sheet, walks along a route and carries a name. */
import { Container, Graphics, Matrix, Sprite, Text } from "pixi.js";
import type { Someone } from "../game/session.ts";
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
const HALF_WIDTH = 42;
const NAME_ROOM = 28;
const matrix = new Matrix();

export class Actor extends Container {
  protected readonly body = new Container();
  private readonly tag: Text;
  private badge: Text | undefined;
  /** From the feet to the top of the figure. */
  private tall = 90;
  protected sheet: Sheet | undefined;
  /** The key of the sheet this figure wears, for keeping it in memory. */
  wearing = "";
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
    this.addChild(new Graphics().ellipse(0, 0, 24, 9).fill({ color: "#000000", alpha: 0.28 }), this.body, this.tag);
    this.dress();
  }
  /** Loads the pictures of the look. The old ones stay until the new ones are there. */
  private dress(): void {
    const { look } = this.about;
    const name = sheetOf(look);
    if (name) this.wear(name).then((sheet) => { if (this.destroyed || look !== this.about.look) return; this.sheet = sheet; this.draw(true); this.dressed(); }, (error: unknown) => console.warn(String(error)));
  }
  change(look: string): void {
    if (look === this.about.look) return;
    this.about = { ...this.about, look };
    this.dress();
  }
  /** The figure under the mouse has a white rim. */
  set lit(on: boolean) { this.body.filters = on ? [glowFilter()] : []; }
  set named(on: boolean) { this.tag.visible = on; }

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
    const { sheet } = this;
    if (!sheet) return;
    const [first, count] = sheet.parts[`${this.dir}-${this.action}`] ?? sheet.parts[`${this.dir}-${STAND}`] ?? [0, 1];
    const passed = Math.floor(this.clock * sheet.rate);
    const once = this.onPlayed !== undefined || this.action === FALLEN;
    const frame = first + (once ? Math.min(passed, count - 1) : passed % Math.max(count, 1));
    if (this.onPlayed && passed >= count) {
      if (this.action !== FALLEN) this.action = STAND;
      this.stopPlaying();
    }
    const key = String(frame);
    if (!fresh && key === this.drawn) return;
    this.drawn = key;
    const placed = sheet.frames[frame] ?? [];
    while (this.body.children.length < placed.length) this.body.addChild(new Sprite());
    this.body.children.forEach((child, index) => {
      const placing = placed[index];
      child.visible = Boolean(placing);
      if (!placing) return;
      const [picture, a, b, c, d, tx, ty, alpha] = placing;
      (child as Sprite).texture = sheet.textures[picture]!;
      child.setFromMatrix(matrix.set(a, b, c, d, tx, ty));
      child.alpha = alpha;
    });
    if (fresh) {
      const { width = 0, height = 0 } = this.body.getLocalBounds();
      const [x, y] = sheet.foot ?? [width / 2, height];
      this.body.position.set(-x, -y);
      this.tall = Math.max(y - this.body.getLocalBounds().y, 40);
      if (this.badge) this.badge.y = -this.tall;
    }
  }
}
