/** Puts one frame of a sheet into a container, with the sprites that are already there. */
import { Matrix, Sprite, type Container } from "pixi.js";
import type { Sheet } from "./sheet.ts";

const matrix = new Matrix();

export function putFrame(body: Container, sheet: Sheet, frame: number): void {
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
