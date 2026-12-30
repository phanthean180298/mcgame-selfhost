/** The sky over a map: clouds that drift by below and above the people who fly, and how far the view moves away while the player is up there. */
import { Container, type Texture } from "pixi.js";
import { Cloud, cloudPicture } from "./cloud.ts";

/** The view of the ground and the size of people in the air, as in the original. */
const FAR = 0.7;
const PEOPLE = 0.9;
const RISE_TIME = 2;
/** One cloud for so many dots of the screen in each layer. */
const DOTS_FOR_ONE = 300_000;
const KINDS = [{ name: "veil-1", size: [740, 300] }, { name: "veil-2", size: [700, 284] }] as const;
/** How near a layer is and how thick its clouds are. Those above are thin around the player. */
const BELOW = { near: 0.8, thick: 0.78 } as const;
const ABOVE = { near: 1.3, thick: 0.62 } as const;
const OPEN = 190;
const SMALLEST = 0.8;
const SPREAD = 0.35;
const ROOM = 720;
const DRIFT = 14;
interface Drifting { readonly view: Cloud; readonly near: number; readonly isAbove: boolean; readonly half: readonly [number, number]; x: number; y: number }

export class Sky {
  readonly below = new Container({ alpha: 0 });
  readonly above = new Container({ alpha: 0 });
  private clouds: readonly Drifting[] = [];
  private textures: readonly Texture[] = [];
  private isLoading = false;
  /** 0 on the ground, 1 high up. */
  private height = 0;
  private clock = 0;

  /** The size of the map on the screen, and what people in the air have on top of it. */
  get zoom(): number { return FAR ** this.height; }
  get people(): number { return 1 + ((1 - this.zoom) * (PEOPLE / FAR - 1)) / (1 - FAR); }

  update(seconds: number, isUp: boolean, hasEffect: boolean, [width, height]: readonly [number, number], [left, top]: readonly [number, number], [meX, meY]: readonly [number, number]): void {
    const goal = isUp && hasEffect ? 1 : 0;
    const step = seconds / RISE_TIME;
    this.height = goal > this.height ? Math.min(goal, this.height + step) : Math.max(goal, this.height - step);
    this.below.alpha = this.above.alpha = this.height;
    this.below.visible = this.above.visible = this.height > 0;
    if (this.height === 0) return this.clear();
    if (this.clouds.length === 0) this.fill(width, height);
    this.clock += seconds;
    for (const cloud of this.clouds) {
      cloud.x += DRIFT * cloud.near * seconds;
      const wrap = (value: number, size: number): number => ((value % size) + size) % size;
      cloud.view.position.set(wrap(cloud.x + left * cloud.near, width + ROOM) - ROOM + cloud.half[0], wrap(cloud.y + top * cloud.near, height + ROOM / 2) - ROOM / 2 + cloud.half[1]);
      cloud.view.live(this.clock);
      if (cloud.isAbove) cloud.view.open(meX, meY, OPEN);
    }
  }
  private fill(width: number, height: number): void {
    const { textures } = this;
    if (textures.length === 0) return this.load();
    const count = Math.max(2, Math.round((width * height) / DOTS_FOR_ONE));
    this.clouds = [{ ...BELOW, layer: this.below }, { ...ABOVE, layer: this.above }].flatMap(({ layer, near, thick }) => Array.from({ length: count }, (_, index) => {
      const isAbove = layer === this.above;
      const kind = (index + Number(isAbove)) % KINDS.length;
      const { size } = KINDS[kind]!;
      const view = new Cloud(textures[kind]!, "veil", size, thick);
      const scale = SMALLEST + Math.random() * SPREAD;
      view.scale.set(Math.random() < 0.5 ? -scale : scale, scale);
      layer.addChild(view);
      return { view, near, isAbove, half: [size[0] / 2, size[1] / 2] as const, x: Math.random() * (width + ROOM), y: ((index + Math.random()) / count) * (height + ROOM / 2) };
    }));
  }
  private load(): void {
    if (this.isLoading) return;
    this.isLoading = true;
    Promise.all(KINDS.map(({ name }) => cloudPicture(name))).then((all) => { this.textures = all; }).catch((error: unknown) => console.warn("The clouds could not be loaded.", error));
  }
  private clear(): void {
    if (this.clouds.length === 0) return;
    for (const { view } of this.clouds) view.destroy();
    this.clouds = [];
  }
}
