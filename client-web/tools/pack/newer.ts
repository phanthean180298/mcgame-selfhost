/** Reads the second kind of animation file of the original ("..._NEW.swf"): every picture is a class with its own place, and lists in the main class say which picture a frame shows. The riders of the first figures and most mounts exist only in this form. */
import { readAbc } from "../../../client-demo/src/player/avm/abc.ts";
import { stepsOf } from "../../../client-demo/src/player/avm/compile.ts";
import { Animation } from "../../../client-demo/tools/original/movies.ts";
import { dataUrl, numbersOf, type Placing, type Read } from "./movie.ts";

const [PROGRAM, NAMED_PROGRAM] = [72, 82];
const [PUSH_BYTE, PUSH_SHORT, PUSH_INT, PUSH_DOUBLE, PUSH_STRING, NEGATE, FIND_LIST] = [0x24, 0x25, 0x2d, 0x2f, 0x2c, 0x90, 0x5d];
const SETS = new Set([0x61, 0x68]);
/** The files name 12 pictures a second, but the original plays them like the older files. */
const RATE = 24;
/** The actions of a rider: standing and the ordinary ride. Number 9, the fast ride, is never shown and would make some mounts three times as heavy. */
export const RIDING: readonly number[] = [8, 10];
/** The actions of a figure on its feet: standing, running fast, the ordinary run, attack, fallen, hurt, defending and magic. */
export const ON_FOOT: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7];

export function readNewer(file: Buffer, actions: readonly number[] = RIDING): Read {
  const movie = new Animation(file);
  const program = movie.movie.tags.find(({ code }) => code === PROGRAM || code === NAMED_PROGRAM)!;
  const abc = readAbc(program.code === PROGRAM ? program.body : program.body.subarray(program.body.indexOf(0, 4) + 1), "pack");
  const plain = ({ op, a }: { op: number; a: number }): string | undefined => (op === PUSH_BYTE || op === PUSH_SHORT ? String(a) : op === PUSH_INT ? String(abc.ints[a]) : op === PUSH_DOUBLE ? String(abc.doubles[a]) : op === PUSH_STRING ? abc.strings[a] : undefined);
  const stepsIn = (method: number): ReturnType<typeof stepsOf> => { const code = abc.methods[method]?.body?.code; return code ? stepsOf(code) : []; };
  const [main, ...drawn] = abc.classes;
  const steps = stepsIn(main!.init);
  const listed = (name: string): ReadonlyMap<string, string> => new Map(steps.flatMap((step, index) => {
    if (step.op !== FIND_LIST || abc.names[step.a]?.name !== name) return [];
    const [key, value] = [steps[index + 2], steps[index + 3]].map((one) => one && plain(one));
    return key === undefined ? [] : [[key, value ?? ""] as const];
  }));
  const [changes, same, labels] = [listed("keyframeArr"), listed("keyframeRef"), listed("frameLabel")];
  /** Every picture sets its own place while it is made. */
  const places = new Map(drawn.flatMap(({ name, init }) => {
    const own = stepsIn(init);
    const [x, y] = ["xoff", "yoff"].map((which) => { const at = own.findIndex(({ op, a }) => SETS.has(op) && abc.names[a]?.name === which); if (at < 2) return undefined; const isLess = own[at - 1]!.op === NEGATE; return (isLess ? -1 : 1) * Number(plain(own[at - (isLess ? 2 : 1)]!)); });
    const id = Number(name.name!.slice(main!.name.name!.length));
    return x === undefined || y === undefined || !id ? [] : [[id, [x, y] as const] as const];
  }));
  const starts = [...new Set([...labels.values()].map(Number)), Number(steps.length)].sort((one, two) => one - two);
  const ends = [...listed("asArr").keys()].map(Number);
  const frames: (readonly Placing[])[] = [];
  const used = new Set<number>();
  const parts = Object.fromEntries([...labels].filter(([name]) => /^\d-\d+$/.test(name) && actions.includes(Number(name.split("-")[1]))).map(([name, start]) => {
    const [from, first] = [Number(start), frames.length];
    const next = starts.find((other) => other > from)!;
    const last = Math.min(...ends.filter((end) => end >= from), next - 1);
    let shown = 0;
    for (let frame = from; frame <= last; frame += 1) {
      if (changes.has(String(frame))) shown = Number(same.get(String(frame)) ?? frame);
      const place = places.get(shown);
      if (place) used.add(shown);
      frames.push(place ? [[shown, 1, 0, 0, 1, ...place, 1]] : []);
    }
    return [name, [first, frames.length - first] as const];
  }));
  const pictures = [...used].map((id) => {
    const { width, height } = movie.library.picture(id)!;
    const { type, data } = movie.picture(id)!;
    return { id, width, height, url: dataUrl(type, data) };
  });
  const numbers = numbersOf(movie);
  return { rate: RATE, foot: [numbers.get("midX") ?? 0, numbers.get("footY") ?? 0], head: numbers.get("headY"), parts, frames, pictures };
}
