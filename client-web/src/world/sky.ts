/** The sky over a map: clouds that drift by below and above the people who fly, and how far the view moves away while the player is up there. */
import { Assets, Container, Sprite, type Texture } from "pixi.js";

/** The view of the ground and the size of people in the air, as in the original. */
const FAR = 0.7;
const PEOPLE = 0.9;
const RISE_TIME = 2;
/** One cloud for so many dots of the screen in each layer. */
const DOTS_FOR_ONE = 300_000;
const NAMES = ["cloud1", "cloud3"] as const;
const ROOM = 720;
const DRIFT = 14;
interface Cloud { readonly view: Sprite; readonly near: number; x: number; y: number }

export class Sky {
  readonly below = new Container({ alpha: 0 });
  readonly above = new Container({ alpha: 0 });
  private clouds: readonly Cloud[] = [];
  private textures: readonly Texture[] = [];
  private isLoading = false;
  /** 0 on the ground, 1 high up. */
  private height = 0;

  /** The size of the map on the screen, and what people in the air have on top of it. */
  get zoom(): number { return FAR ** this.height; }
  get people(): number { return 1 + ((1 - this.zoom) * (PEOPLE / FAR - 1)) / (1 - FAR); }

  update(seconds: number, isUp: boolean, hasEffect: boolean, [width, height]: readonly [number, number], [left, top]: readonly [number, number]): void {
    const goal = isUp && hasEffect ? 1 : 0;
    const step = seconds / RISE_TIME;
    this.height = goal > this.height ? Math.min(goal, this.height + step) : Math.max(goal, this.height - step);
    this.below.alpha = this.above.alpha = this.height;
    this.below.visible = this.above.visible = this.height > 0;
    if (this.height === 0) return this.clear();
    if (this.clouds.length === 0) this.fill(width, height);
    for (const cloud of this.clouds) {
      cloud.x += DRIFT * cloud.near * seconds;
      const wrap = (value: number, size: number): number => ((value % size) + size) % size;
      cloud.view.position.set(wrap(cloud.x + left * cloud.near, width + ROOM) - ROOM, wrap(cloud.y + top * cloud.near, height + ROOM / 2) - ROOM / 2);
    }
  }
  private fill(width: number, height: number): void {
    const { textures } = this;
    if (textures.length === 0) return this.load();
    const count = Math.max(2, Math.round((width * height) / DOTS_FOR_ONE));
    this.clouds = [[this.below, 0.8], [this.above, 1.3]].flatMap(([layer, near]) => Array.from({ length: count }, (_, index) => {
      const view = new Sprite(textures[index % textures.length]!);
      (layer as Container).addChild(view);
      return { view, near: near as number, x: Math.random() * (width + ROOM), y: ((index + Math.random()) / count) * (height + ROOM / 2) };
    }));
  }
  private load(): void {
    if (this.isLoading) return;
    this.isLoading = true;
    Promise.all(NAMES.map((name) => Assets.load<Texture>(`/art/sky/${name}.svg`))).then((all) => { this.textures = all; }).catch((error: unknown) => console.warn("The clouds could not be loaded.", error));
  }
  private clear(): void {
    if (this.clouds.length === 0) return;
    for (const { view } of this.clouds) view.destroy();
    this.clouds = [];
  }
}
