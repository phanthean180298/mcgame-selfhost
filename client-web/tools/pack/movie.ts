/** Reads one animation file: which pictures it has, where each frame places them, and where its feet stand. */
import { Kind, readAbc } from "../../../client-demo/src/player/avm/abc.ts";
import { stepsOf } from "../../../client-demo/src/player/avm/compile.ts";
import { Animation } from "../../../client-demo/tools/original/movies.ts";

export type Placing = readonly [picture: number, a: number, b: number, c: number, d: number, tx: number, ty: number, alpha: number];
interface Described {
  readonly frames: number;
  readonly rate: number;
  readonly labels: readonly { readonly frame: number; readonly name: string }[];
  readonly box: readonly number[];
  readonly pictures?: Readonly<Record<string, readonly [number, number]>>;
  readonly places?: readonly (readonly Placing[])[];
}
export interface Source { readonly id: number; readonly width: number; readonly height: number; readonly url: string }
export interface Read {
  readonly rate: number;
  readonly foot: readonly [number, number] | undefined;
  /** Where the top of the head is, for the name above it. */
  readonly head: number | undefined;
  /** First frame, counted from 0, and number of frames of each named part. */
  readonly parts: Readonly<Record<string, readonly [number, number]>>;
  readonly frames: readonly (readonly Placing[])[];
  readonly pictures: readonly Source[];
}
const PROGRAM = 72;
const NAMED_PROGRAM = 82;
const PUSH_BYTE = 0x24;
const PUSH_SHORT = 0x25;
const PUSH_INT = 0x2d;
const PUSH_DOUBLE = 0x2f;
const SETS = new Set([0x61, 0x68]);
const MOST_DRAWN = 80;
const CLIP = 39;
/** The number under which the reader keeps the main frames of a file. */
const WHOLE = 65535;

/** The plain numbers that the classes of a file give themselves when they start. */
export function numbersOf(movie: Animation): ReadonlyMap<string, number> {
  const found = new Map<string, number>();
  for (const tag of movie.movie.tags) {
    if (tag.code !== PROGRAM && tag.code !== NAMED_PROGRAM) continue;
    const abc = readAbc(tag.code === PROGRAM ? tag.body : tag.body.subarray(tag.body.indexOf(0, 4) + 1), "pack");
    for (const info of abc.classes) {
      for (const trait of info.traits) if (trait.kind === Kind.slot && typeof trait.preset?.value === "number") found.set(trait.name.name!, trait.preset.value);
      const code = abc.methods[info.init]?.body?.code;
      if (!code) continue;
      const steps = stepsOf(code);
      steps.forEach((step, index) => {
        const next = steps[index + 1];
        if (!next || !SETS.has(next.op)) return;
        const value = step.op === PUSH_INT ? abc.ints[step.a] : step.op === PUSH_DOUBLE ? abc.doubles[step.a] : step.op === PUSH_BYTE || step.op === PUSH_SHORT ? step.a : undefined;
        if (value !== undefined) found.set(abc.names[next.a]!.name!, value);
      });
    }
  }
  return found;
}
function footOf(movie: Animation): readonly [number, number] | undefined {
  const found = numbersOf(movie);
  const [x, y] = [found.get("midX"), found.get("footY")];
  return x === undefined || y === undefined ? undefined : [x, y];
}
export const dataUrl = (type: string, data: Buffer): string => `data:${type};base64,${data.toString("base64")}`;

/** Many effects are one still frame around a clip with the real animation: finds the longest clip, with its place on that frame. */
function clipOf(movie: Animation, id = WHOLE, x = 0, y = 0): { readonly id: number; readonly frames: number; readonly x: number; readonly y: number } | undefined {
  const { library } = movie;
  return library.stage(id).filter((placed) => library.kindOf(placed.id) === CLIP).flatMap((placed) => {
    const frames = movie.movie.tags.find((tag) => tag.code === CLIP && tag.body.readUInt16LE(0) === placed.id)!.body.readUInt16LE(2);
    const at = { x: x + placed.matrix.tx, y: y + placed.matrix.ty };
    return [{ id: placed.id, frames, ...at }, ...[clipOf(movie, placed.id, at.x, at.y) ?? []].flat()];
  }).sort((one, two) => two.frames - one.frames)[0];
}
/** `nested` is for effects: scenery like a gate is built of several clips and must be drawn whole. */
export function readMovie(file: Buffer, nested = false): Read {
  const movie = new Animation(file);
  const about = movie.describe() as Described;
  const starts = [...new Set(about.labels.map(({ frame }) => frame)), about.frames + 1];
  const parts = Object.fromEntries(
    about.labels.filter(({ name }) => /^\d-\d+$/.test(name)).map(({ frame, name }) => [name, [frame - 1, starts[starts.indexOf(frame) + 1]! - frame] as const]),
  );
  const base = { rate: about.rate, foot: footOf(movie), head: numbersOf(movie).get("headY"), parts };
  if (about.places && about.pictures) {
    const pictures = Object.entries(about.pictures).map(([id, [width, height]]) => {
      const { type, data } = movie.picture(Number(id))!;
      return { id: Number(id), width, height, url: dataUrl(type, data) };
    });
    return { ...base, frames: about.places, pictures };
  }
  const clip = nested && about.frames === 1 ? clipOf(movie) : undefined;
  if (clip && clip.frames > 1) {
    const drawn = Array.from({ length: Math.min(clip.frames, MOST_DRAWN) }, (_, index) => movie.library.svg(clip.id, index + 1));
    const pictures = drawn.flatMap((one, id) => (one ? [{ id, width: one.box.x1 - one.box.x0, height: one.box.y1 - one.box.y0, url: dataUrl("image/svg+xml", Buffer.from(one.source)) }] : []));
    return { ...base, frames: drawn.map((one, id) => (one ? [[id, 1, 0, 0, 1, one.box.x0 + clip.x, one.box.y0 + clip.y, 1] as const] : [])), pictures };
  }
  const [x = 0, y = 0, width = 1, height = 1] = about.box;
  const count = Math.min(about.frames, MOST_DRAWN);
  const drawn = Array.from({ length: count }, (_, index) => ({ id: index, width, height, url: dataUrl("image/svg+xml", movie.frame(index + 1)!) }));
  return { ...base, frames: drawn.map(({ id }) => [[id, 1, 0, 0, 1, x, y, 1]]), pictures: drawn };
}
