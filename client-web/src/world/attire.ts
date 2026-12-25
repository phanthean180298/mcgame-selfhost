/** One thing worn over a figure: a weapon, wings or something to fly on. It has pictures of its own that move along with the figure. */
import { Container } from "pixi.js";
import { putFrame } from "./frames.ts";
import type { Sheet } from "./sheet.ts";

export class Attire {
  readonly view = new Container();
  private drawn = "";
  private sheet: Sheet | undefined;

  get isThere(): boolean { return this.sheet !== undefined; }
  has(part: string): boolean { return this.sheet !== undefined && part in this.sheet.parts; }
  /** Some wings have no pictures for the directions to the left. */
  lacks(part: string): boolean { return this.sheet !== undefined && !this.sheet.frames[this.sheet.parts[part]?.[0] ?? 0]?.length; }
  wear(sheet: Sheet | undefined): void {
    this.sheet = sheet;
    this.drawn = "";
    this.view.visible = sheet !== undefined;
  }
  /** `frameOf` picks the frame, so that a weapon stops together with the hand. */
  /** `isTurned` shows the picture the other way round. */
  draw(frameOf: (sheet: Sheet) => number, depth: number, [x, y]: readonly [number, number] = [0, 0], isTurned = false): void {
    const { sheet, view } = this;
    if (!sheet || !view.visible) return;
    const frame = frameOf(sheet);
    const key = `${frame}/${x}/${y}/${isTurned}`;
    if (view.zIndex !== depth) view.zIndex = depth;
    if (key === this.drawn) return;
    this.drawn = key;
    putFrame(view, sheet, frame);
    const [footX, footY] = sheet.foot ?? [0, 0];
    view.scale.x = isTurned ? -1 : 1;
    view.position.set(isTurned ? x + footX : x - footX, y - footY);
  }
}
