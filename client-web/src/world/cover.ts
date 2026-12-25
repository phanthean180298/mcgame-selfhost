/**
 * What hides people on a redrawn map is cut out of the ground picture itself, with the outline of the original tree or house.
 * So nothing has to be loaded twice, and the piece always fits the ground it lies on.
 */
import { Texture } from "pixi.js";

/** The outline is a picture of the sheet, stretched over this box of the map. */
export interface Cut { readonly sheet: string; readonly box: readonly [x: number, y: number, width: number, height: number] }
interface Piece { readonly left: number; readonly top: number; readonly width: number; readonly height: number }

/** The whole dots of the ground picture that hold the box. */
export function pieceOf([x, y, width, height]: Cut["box"], share: number): Piece {
  const [left, top] = [Math.floor(x * share), Math.floor(y * share)];
  return { left, top, width: Math.ceil((x + width) * share) - left, height: Math.ceil((y + height) * share) - top };
}
/** `share` is how many dots the ground picture has for each step of the map. */
export function cutFrom(ground: Texture, share: number, outline: Texture, box: Cut["box"]): { readonly texture: Texture; readonly x: number; readonly y: number } {
  const { left, top, width, height } = pieceOf(box, share);
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("This browser cannot draw on a canvas.");
  pen.drawImage(ground.source.resource as CanvasImageSource, -left, -top);
  pen.globalCompositeOperation = "destination-in";
  const { frame, source } = outline;
  const dots = source.resolution;
  pen.drawImage(source.resource as CanvasImageSource, frame.x * dots, frame.y * dots, frame.width * dots, frame.height * dots, box[0] * share - left, box[1] * share - top, box[2] * share, box[3] * share);
  return { texture: Texture.from(canvas, true), x: left / share, y: top / share };
}
