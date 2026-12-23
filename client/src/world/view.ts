import type { Point } from "./geometry.ts";
import type { World } from "./world.ts";

/** All the drawing the game needs. Nothing outside an implementation of this may import the engine. */
export interface WorldView {
  /** Draws the world as it is now. A new World object means a new map. */
  draw(world: World, now: number): void;
  /** Turns a point inside the canvas, in CSS pixels, into a point on the map. */
  toMap(point: Point): Point;
  destroy(): void;
}

export type CreateView = (host: HTMLElement) => Promise<WorldView>;
