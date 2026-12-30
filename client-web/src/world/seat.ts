/** The cloud a flying pet sits in: one part behind the pet and one before its feet, which rise and sink a little, not quite together. */
import type { Container } from "pixi.js";
import { Cloud, cloudPicture } from "./cloud.ts";

const BACK = { name: "seat-back", size: [128, 96], y: 2 } as const;
const FRONT = { name: "seat-front", size: [126, 59], y: 15 } as const;
/** The seat stirs faster than the clouds of the sky, because it is small. */
const PACE = 1.6;
const SWAY = 1.7;

export class Seat {
  private parts: readonly [back: Cloud, front: Cloud] | undefined;
  private isAsked = false;
  private clock = 0;

  constructor(private readonly figure: Container, private readonly depths: readonly [back: number, front: number]) {}
  /** The pictures come with the first flight. */
  call(): void {
    if (this.isAsked) return;
    this.isAsked = true;
    Promise.all([BACK, FRONT].map(({ name }) => cloudPicture(name))).then(([back, front]) => {
      if (this.figure.destroyed) return;
      this.parts = [new Cloud(back!, "seat", BACK.size), new Cloud(front!, "seat", FRONT.size)];
      this.parts.forEach((part, index) => { part.zIndex = this.depths[index]!; part.visible = false; });
      this.figure.addChild(...this.parts);
    }).catch((error: unknown) => { this.isAsked = false; console.warn("The cloud of a pet could not be loaded.", error); });
  }
  update(seconds: number, flies: boolean): void {
    if (!this.parts) return;
    const [back, front] = this.parts;
    back.visible = front.visible = flies;
    if (!flies) return;
    this.clock += seconds;
    const sway = Math.sin(this.clock * SWAY);
    back.live(this.clock * PACE);
    front.live(this.clock * PACE);
    back.y = BACK.y + sway * 1.2;
    front.y = FRONT.y + Math.sin(this.clock * SWAY + 0.9) * 1.6;
    back.scale.set(1 + sway * 0.012, 1 - sway * 0.018);
  }
}
