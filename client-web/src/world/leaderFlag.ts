/** The red bird over the head of who leads a group (UI_LEADER_FLAG). It swings a little wider and back, as in the original. */
import { Assets, Container, Sprite, type Texture } from "pixi.js";
import picture from "../ui/original/roomleader.webp";

const [WIDE, HIGH] = [22, 21];
/** Fifteen pictures at the pace of the original. */
const SWING = 0.6;
const WIDEST = 0.25;
const GAP = 2;
/** How wide the flag is at a time, from 1 to the widest and back. */
export const swingAt = (seconds: number): number => 1 + WIDEST * (1 - Math.abs(((seconds % SWING) / SWING) * 2 - 1));

export class LeaderFlag extends Container {
  constructor() {
    super();
    Assets.load<Texture>(picture).then((texture) => { if (!this.destroyed) this.addChild(new Sprite({ texture, anchor: { x: 0.5, y: 1 }, width: WIDE, height: HIGH })); }).catch((error: unknown) => console.warn("The flag of a leader could not be drawn.", error));
  }
  /** Stands above the head, and above a sign that hangs there already. */
  draw(seconds: number, tall: number, under: number): void {
    this.scale.x = swingAt(seconds);
    this.y = -tall - under - GAP;
  }
}
