/** The original paints one figure in many colours: it turns the hue of the picture and makes it lighter or darker. */
import { ImageSource, Rectangle, Texture } from "pixi.js";
import type { Someone } from "../game/session.ts";

/** Degrees of hue, 0 for none, and light in percent, 0 for unchanged. */
export interface Shade { readonly hue: number; readonly light: number }
export const PLAIN: Shade = { hue: 0, light: 0 };
const HALF_TURN = 180;
const HUNDRED = 100;
type Row = readonly [hue: number, light: number];
/** People and creatures that are not in their own colours, by their numbers in the tables. */
export interface Colors { readonly people: Readonly<Record<string, Row>>; readonly creatures: Readonly<Record<string, Row>> }

const NONE: Colors = { people: {}, creatures: {} };
let asked: Promise<Colors> | undefined;
const colors = (): Promise<Colors> => asked ??= fetch("/art/data/colors.json").then((answer) => (answer.ok ? (answer.json() as Promise<Colors>) : NONE)).catch(() => { asked = undefined; return NONE; });

/** The server tells the hue of players and fighters. Everything else stands in the tables. */
export function shadeIn(all: Colors, { hue, person, creature }: Pick<Someone, "hue" | "person" | "creature">): Shade {
  const [turned, light] = (person === undefined ? undefined : all.people[person]) ?? (creature === undefined ? undefined : all.creatures[creature]) ?? [0, 0];
  const wanted = hue ?? turned;
  return { hue: Math.max(-HALF_TURN, Math.min(HALF_TURN, Number.isFinite(wanted) ? wanted : 0)), light };
}
export const shadeOf = async (about: Someone): Promise<Shade> => shadeIn(about.person === undefined && about.creature === undefined ? NONE : await colors(), about);
export const isPlain = ({ hue, light }: Shade): boolean => hue === 0 && (light === 0 || light === HUNDRED);
export const shadeKey = (name: string, shade: Shade): string => (isPlain(shade) ? name : `${name}|${shade.hue}|${shade.light}`);

/** The nine numbers of the original for turning the hue, the same as those of hue-rotate() in CSS, times the light. */
export function mixOf({ hue, light }: Shade): readonly number[] {
  const turn = (hue * Math.PI) / HALF_TURN;
  const [cos, sin, share] = [Math.cos(turn), Math.sin(turn), light > 0 ? light / HUNDRED : 1];
  const [r, g, b] = [0.213, 0.715, 0.072];
  return [
    r + cos * (1 - r) - sin * r, g - cos * g - sin * g, b - cos * b + sin * (1 - b),
    r - cos * r + sin * 0.143, g + cos * (1 - g) + sin * 0.14, b - cos * b - sin * 0.283,
    r - cos * r - sin * (1 - r), g - cos * g + sin * g, b + cos * (1 - b) + sin * b,
  ].map((part) => part * share);
}
/** Where a browser cannot filter a canvas, as in older Safari, every dot is counted. */
function byHand(pen: CanvasRenderingContext2D, width: number, height: number, shade: Shade): void {
  const picture = pen.getImageData(0, 0, width, height);
  const { data } = picture;
  const [a, b, c, d, e, f, g, h, i] = mixOf(shade) as [number, number, number, number, number, number, number, number, number];
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3] === 0) continue;
    const [red, green, blue] = [data[at]!, data[at + 1]!, data[at + 2]!];
    data[at] = red * a + green * b + blue * c;
    data[at + 1] = red * d + green * e + blue * f;
    data[at + 2] = red * g + green * h + blue * i;
  }
  pen.putImageData(picture, 0, 0);
}
/** A painted copy of one page of a sheet. */
export function paint(page: Texture["source"], shade: Shade): ImageSource {
  const canvas = Object.assign(document.createElement("canvas"), { width: page.pixelWidth, height: page.pixelHeight });
  const pen = canvas.getContext("2d")!;
  const filters = "filter" in pen;
  if (filters) pen.filter = `hue-rotate(${shade.hue}deg) brightness(${shade.light > 0 ? shade.light : HUNDRED}%)`;
  pen.drawImage(page.resource as CanvasImageSource, 0, 0);
  if (!filters) byHand(pen, canvas.width, canvas.height, shade);
  return new ImageSource({ resource: canvas, resolution: page.resolution });
}
/** All pictures of a sheet on painted pages. */
export function painted(textures: readonly Texture[], shade: Shade): readonly Texture[] {
  const pages = new Map([...new Set(textures.map(({ source }) => source))].map((page) => [page, paint(page, shade)]));
  return textures.map(({ source, frame }) => new Texture({ source: pages.get(source)!, frame: new Rectangle(frame.x, frame.y, frame.width, frame.height) }));
}
