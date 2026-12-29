/**
 * Reads the animation of a skill as the original shows it: clips inside clips, each running by itself, with every size, turn, colour and glow.
 * Some small scripts belong to it: most clips stop on their last picture, and a few go on from an earlier one.
 */
import { Kind, readAbc, type Abc } from "../../../client-demo/src/player/avm/abc.ts";
import { stepsOf } from "../../../client-demo/src/player/avm/compile.ts";
import { Animation } from "../../../client-demo/tools/original/movies.ts";
import { afterTag, type Library, type Moment, type Placed } from "../../../client-demo/tools/original/pictures.ts";
import { Bits, tagsIn, type Matrix, type Rect } from "../../../client-demo/tools/original/swf.ts";
import { dataUrl, type Placing, type Read } from "./movie.ts";

/** The original plays every file at the pace of its own stage, whatever pace the file names. */
export const STAGE_RATE = 24;
const [PROGRAM, NAMED_PROGRAM, NAMES, CLIP, WHOLE] = [72, 82, 76, 39, 65535];
const [NEXT_FRAME, PLACE, PLACE_MORE] = [1, 26, 70];
const [CALL, CALL_VOID, PUSH_BYTE, PUSH_SHORT] = [0x46, 0x4f, 0x24, 0x25];
/** No effect needs more than this before it has shown everything once. */
const MOST_TICKS = 160;
/** Drawings are made twice as fine as they are shown, unless that takes too much room. */
const FINER = 2;
const MOST_DOTS = 2048 * 2048 * 2;
const PASSES_ROOM = 2;
/** How a file says that a thing is added to what lies behind it. */
const ADDED = 8;

type Born = Placed & { readonly born: number };
type Deed = { readonly stop: true } | { readonly go: number };
interface Timeline { readonly frames: readonly (readonly Born[])[]; readonly deeds: ReadonlyMap<number, Deed> }
interface Playing { readonly id: number; readonly frame: number; readonly isStopped: boolean; readonly hasTurned: boolean; readonly inside: ReadonlyMap<number, { readonly born: number; readonly play: Playing }> }

function deedsIn(abc: Abc): ReadonlyMap<string, ReadonlyMap<number, Deed>> {
  return new Map(abc.classes.map(({ name, traits }) => [name.name ?? "", new Map(traits.flatMap((trait) => {
    const frame = trait.kind === Kind.method && /^frame(\d+)$/.exec(trait.name.name ?? "")?.[1];
    const code = frame && abc.methods[trait.method]?.body?.code;
    if (!code) return [];
    const steps = stepsOf(code);
    const deed = steps.flatMap(({ op, a }, index): Deed[] => {
      const called = op === CALL || op === CALL_VOID ? abc.names[a]?.name : undefined;
      if (called === "stop") return [{ stop: true }];
      const before = steps[index - 1];
      return called === "gotoAndPlay" && before && (before.op === PUSH_BYTE || before.op === PUSH_SHORT) ? [{ go: before.a }] : [];
    }).at(-1);
    return deed ? [[Number(frame), deed] as const] : [];
  }))] as const));
}
function scriptsOf(movie: Animation): ReadonlyMap<number, ReadonlyMap<number, Deed>> {
  const byName = new Map<string, ReadonlyMap<number, Deed>>();
  const found = new Map<number, ReadonlyMap<number, Deed>>();
  for (const { code, body } of movie.movie.tags) {
    if (code !== PROGRAM && code !== NAMED_PROGRAM) continue;
    for (const [name, deeds] of deedsIn(readAbc(code === PROGRAM ? body : body.subarray(body.indexOf(0, 4) + 1), "pack"))) byName.set(name, deeds);
  }
  for (const { code, body } of movie.movie.tags) {
    if (code !== NAMES) continue;
    const bits = new Bits(body);
    for (let left = bits.u16(); left > 0; left -= 1) {
      const id = bits.u16();
      const deeds = byName.get(bits.text().split(/[.:]/).at(-1)!);
      if (deeds) found.set(id === 0 ? WHOLE : id, deeds);
    }
  }
  return found;
}

/** Runs the clips of one file. */
class Player {
  private readonly timelines = new Map<number, Timeline>();
  private readonly scripts: ReadonlyMap<number, ReadonlyMap<number, Deed>>;
  private readonly library: Library;
  constructor(private readonly movie: Animation) {
    this.library = movie.library;
    this.scripts = scriptsOf(movie);
  }
  timeline(id: number): Timeline {
    const known = this.timelines.get(id);
    if (known) return known;
    const { body } = this.movie.movie.tags.find((tag) => tag.code === CLIP && tag.body.readUInt16LE(0) === id)!;
    const frames: (readonly Born[])[] = [];
    let stage = new Map<number, Placed>();
    const born = new Map<number, number>();
    for (const tag of tagsIn(body, 4)) {
      if (tag.code === NEXT_FRAME) {
        frames.push([...stage.values()].sort((one, two) => one.depth - two.depth).map((placed) => ({ ...placed, born: born.get(placed.depth)! })));
        continue;
      }
      /** A thing that is only moved stays the same thing, and the clip in it runs on. */
      if ((tag.code === PLACE || tag.code === PLACE_MORE) && tag.body[0]! & 2) born.set(tag.body.readUInt16LE(tag.code === PLACE_MORE ? 2 : 1), frames.length + 1);
      stage = afterTag(stage, tag);
    }
    const made = { frames, deeds: this.scripts.get(id) ?? new Map<number, Deed>() };
    this.timelines.set(id, made);
    return made;
  }
  private arrive(id: number, frame: number, hasTurned: boolean, before?: Playing): Playing {
    const { frames, deeds } = this.timeline(id);
    const deed = deeds.get(frame);
    if (deed && "go" in deed && deed.go !== frame) return this.arrive(id, deed.go, true, before);
    const inside = new Map((frames[frame - 1] ?? []).filter((placed) => this.library.kindOf(placed.id) === CLIP).map(({ depth, id: child, born }) => {
      const old = before?.inside.get(depth);
      const play = old && old.born === born && old.play.id === child ? this.next(old.play) : this.arrive(child, 1, false);
      return [depth, { born, play }] as const;
    }));
    const isStopped = deed !== undefined && "stop" in deed;
    return { id, frame, isStopped, hasTurned, inside };
  }
  start(): Playing { return this.arrive(WHOLE, 1, false); }
  next(play: Playing): Playing {
    const { length } = this.timeline(play.id).frames;
    if (play.isStopped || length < 2) return { ...play, inside: new Map([...play.inside].map(([depth, { born, play: inner }]) => [depth, { born, play: this.next(inner) }])) };
    const isLast = play.frame >= length;
    return this.arrive(play.id, isLast ? 1 : play.frame + 1, play.hasTurned || isLast, play);
  }
  /** Whether everything has been seen once: a clip stands still at its end, or began again. */
  isOver(play: Playing): boolean {
    return play.hasTurned || ((play.isStopped || this.timeline(play.id).frames.length < 2) && [...play.inside.values()].every(({ play: inner }) => this.isOver(inner)));
  }
  show(play: Playing): Moment {
    return { placed: (this.timeline(play.id).frames[play.frame - 1] ?? []).map((placed) => {
      const inner = play.inside.get(placed.depth);
      return inner && inner.play.id === placed.id ? { ...placed, inner: this.show(inner.play) } : placed;
    }) };
  }
}

const times = (m: Matrix, n: Matrix): Matrix => ({
  a: m.a * n.a + m.b * n.c, b: m.a * n.b + m.b * n.d, c: m.c * n.a + m.d * n.c, d: m.c * n.b + m.d * n.d,
  tx: m.tx * n.a + m.ty * n.c + n.tx, ty: m.tx * n.b + m.ty * n.d + n.ty,
});
/** The pictures of a moment with their places, or nothing when it needs more than pictures. */
function flat(library: Library, { placed }: Moment): readonly { readonly id: number; readonly matrix: Matrix; readonly alpha: number }[] | undefined {
  const all: { id: number; matrix: Matrix; alpha: number }[] = [];
  for (const { id, matrix, shift, clipTo, filters, blend, inner } of placed) {
    if (clipTo || filters || blend || (shift && (shift.mul.slice(0, 3).some((part) => part !== 1) || shift.add.some(Boolean)))) return undefined;
    const alpha = shift?.mul[3] ?? 1;
    const fill = library.pictureFill(id);
    if (!fill && !inner) return undefined;
    const parts = fill ? [{ id: fill.picture, matrix: fill.matrix, alpha: 1 }] : flat(library, inner!);
    if (!parts) return undefined;
    all.push(...parts.map((part) => ({ id: part.id, matrix: times(part.matrix, matrix), alpha: part.alpha * alpha })));
  }
  return all;
}
/** How far blurs and glows reach over the edge of what they belong to. */
const reach = ({ placed }: Moment): number => Math.max(0, ...placed.map(({ filters = [], inner }) => Math.max(inner ? reach(inner) : 0, ...filters.map((one) => (one.kind === "colors" ? 0 : Math.max(one.x, one.y) * PASSES_ROOM + (one.kind === "glow" ? Math.hypot(one.dx, one.dy) : 0))))));

/** Every moment until all has been seen once, without the empty ones at the end. */
export function momentsOf(movie: Animation): readonly Moment[] {
  const player = new Player(movie);
  const moments: Moment[] = [];
  for (let play = player.start(); moments.length < MOST_TICKS; play = player.next(play)) {
    const isOver = player.isOver(play);
    /** What begins again shows its first picture a second time, which belongs to the next turn. */
    if (isOver && repeats(play)) break;
    moments.push(player.show(play));
    if (isOver) break;
  }
  while (moments.length > 1 && !movie.library.boxOf(moments.at(-1)!)) moments.pop();
  return moments;
}
const repeats = (play: Playing): boolean => play.hasTurned || [...play.inside.values()].some(({ play: inner }) => repeats(inner));

/** Whether the older reader already found every picture under its own number. Sharper pictures for the others were made of parts, and fit no more. */
export function isWhole(file: Buffer): boolean {
  const movie = new Animation(file);
  return "places" in movie.describe() && momentsOf(movie).every((moment) => flat(movie.library, moment) !== undefined);
}

/** Whether everything on the stage is added to the field behind it. Light mixed deeper inside is already in the drawings. */
export const isAdded = (moments: readonly Moment[]): boolean => {
  const placed = moments.flatMap((moment) => moment.placed);
  return placed.length > 0 && placed.every(({ blend }) => blend === ADDED);
};

export function readEffect(file: Buffer): Read {
  const movie = new Animation(file);
  const { library } = movie;
  const moments = momentsOf(movie);
  const base = { rate: STAGE_RATE, foot: undefined, head: undefined, parts: {}, ...(isAdded(moments) ? { blend: "add" as const } : {}) };
  const rows = moments.map((moment) => flat(library, moment));
  if (rows.every((row) => row !== undefined)) {
    const pictures = [...new Set(rows.flatMap((row) => row.map(({ id }) => id)))].map((id) => {
      const [{ width, height }, { type, data }] = [library.picture(id)!, movie.picture(id)!];
      return { id, width, height, url: dataUrl(type, data) };
    });
    return { ...base, pictures, frames: rows.map((row) => row.map(({ id, matrix: { a, b, c, d, tx, ty }, alpha }): Placing => [id, a, b, c, d, tx, ty, alpha])) };
  }
  const boxes = moments.map((moment) => roomFor(library.boxOf(moment), reach(moment)));
  const dots = boxes.reduce((sum, box) => sum + (box ? (box.x1 - box.x0) * (box.y1 - box.y0) : 0), 0);
  const finer = Math.min(FINER, Math.max(1, Math.sqrt(MOST_DOTS / Math.max(1, dots))));
  const pictures = moments.flatMap((moment, id) => {
    const box = boxes[id];
    return box ? [{ id, width: Math.ceil((box.x1 - box.x0) * finer), height: Math.ceil((box.y1 - box.y0) * finer), url: dataUrl("image/svg+xml", Buffer.from(library.svgOf(moment, box, finer))) }] : [];
  });
  return { ...base, pictures, frames: boxes.map((box, id): readonly Placing[] => (box ? [[id, 1 / finer, 0, 0, 1 / finer, box.x0, box.y0, 1]] : [])) };
}
function roomFor(box: Rect | undefined, more: number): Rect | undefined {
  if (!box || box.x1 <= box.x0 || box.y1 <= box.y0) return undefined;
  return { x0: Math.floor(box.x0 - more), y0: Math.floor(box.y0 - more), x1: Math.ceil(box.x1 + more), y1: Math.ceil(box.y1 + more) };
}
