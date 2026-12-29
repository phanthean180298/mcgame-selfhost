/** Shapes that change from one outline into another: draws them anywhere between the two. */
import { Bits, TWIPS, type Matrix, type Rect } from "./swf.ts";

export const MORPHS: ReadonlySet<number> = new Set([46, 84]);
const SECOND = 84;
/** The share that stands for the end outline. */
const WHOLE = 65535;
const num = (value: number): string => String(Math.round(value * 1000) / 1000);
const matrixText = ({ a, b, c, d, tx, ty }: Matrix): string => `matrix(${[a, b, c, d, tx, ty].map((value) => String(Math.round(value * 1e6) / 1e6)).join(" ")})`;

interface Step { readonly styles?: readonly [left: number | undefined, right: number | undefined, line: number | undefined]; readonly move?: readonly [number, number]; readonly edge?: readonly [number, number, number, number] }

function stepsIn(bits: Bits): readonly Step[] {
  const [fillBits, lineBits] = [bits.unsigned(4), bits.unsigned(4)];
  const steps: Step[] = [];
  for (;;) {
    if (bits.unsigned(1)) {
      const isStraight = bits.unsigned(1);
      const size = bits.unsigned(4) + 2;
      if (!isStraight) { steps.push({ edge: [bits.signed(size), bits.signed(size), bits.signed(size), bits.signed(size)] }); continue; }
      const isGeneral = bits.unsigned(1);
      const isUpright = isGeneral ? 0 : bits.unsigned(1);
      const dx = isGeneral || !isUpright ? bits.signed(size) : 0;
      const dy = isGeneral || isUpright ? bits.signed(size) : 0;
      /** A straight edge is a bent one with its knee in the middle, so it can turn into any other. */
      steps.push({ edge: [dx / 2, dy / 2, dx / 2, dy / 2] });
      continue;
    }
    const flags = bits.unsigned(5);
    if (flags === 0) return steps;
    const size = flags & 1 ? bits.unsigned(5) : 0;
    const move = flags & 1 ? ([bits.signed(size), bits.signed(size)] as const) : undefined;
    const [left, right, line] = [flags & 2 ? bits.unsigned(fillBits) : undefined, flags & 4 ? bits.unsigned(fillBits) : undefined, flags & 8 ? bits.unsigned(lineBits) : undefined];
    steps.push({ ...(move ? { move } : {}), styles: [left, right, line] });
  }
}
export function morphBox(body: Buffer, ratio: number): Rect {
  const bits = new Bits(body, 2);
  const [from, to] = [bits.rect(), bits.rect()];
  const at = (key: keyof Rect): number => from[key] + (to[key] - from[key]) * (ratio / WHOLE);
  return { x0: at("x0"), x1: at("x1"), y0: at("y0"), y1: at("y1") };
}
/** `picture` gives the drawing and the size of a photo that fills a part. */
export function morphSvg(code: number, body: Buffer, ratio: number, defs: string[], picture: (id: number) => { readonly drawing: string; readonly width: number; readonly height: number } | undefined): string {
  const part = ratio / WHOLE;
  const mix = (from: number, to: number): number => from + (to - from) * part;
  const bits = new Bits(body, 2);
  bits.rect();
  bits.rect();
  if (code === SECOND) { bits.rect(); bits.rect(); bits.u8(); }
  const far = bits.u32();
  const second = new Bits(body, bits.at + far);
  const colour = (): readonly number[] => [bits.u8(), bits.u8(), bits.u8(), bits.u8()];
  const mixed = (from: readonly number[], to: readonly number[]): string => `rgba(${[0, 1, 2].map((at) => Math.round(mix(from[at]!, to[at]!))).join(",")},${num(mix(from[3]!, to[3]!) / 255)})`;
  const matrix = (): Matrix => {
    const [from, to] = [bits.matrix(), bits.matrix()];
    return { a: mix(from.a, to.a), b: mix(from.b, to.b), c: mix(from.c, to.c), d: mix(from.d, to.d), tx: mix(from.tx, to.tx), ty: mix(from.ty, to.ty) };
  };
  const fill = (): string => {
    const kind = bits.u8();
    if (kind === 0) return mixed(colour(), colour());
    const name = `h${defs.length}`;
    if (kind === 16 || kind === 18 || kind === 19) {
      const where = `gradientUnits="userSpaceOnUse" gradientTransform="${matrixText(matrix())}"`;
      const stops = Array.from({ length: bits.u8() & 15 }, () => {
        const [at, from, then, to] = [bits.u8(), colour(), bits.u8(), colour()];
        return `<stop offset="${num(mix(at, then) / 255)}" stop-color="${mixed(from, to)}"/>`;
      }).join("");
      if (kind === 19) bits.u32();
      defs.push(kind === 16 ? `<linearGradient id="${name}" x1="-819.2" x2="819.2" y1="0" y2="0" ${where}>${stops}</linearGradient>` : `<radialGradient id="${name}" cx="0" cy="0" r="819.2" ${where}>${stops}</radialGradient>`);
      return `url(#${name})`;
    }
    const photo = picture(bits.u16());
    const { a, b, c, d, tx, ty } = matrix();
    if (!photo) return "none";
    defs.push(`<pattern id="${name}" patternUnits="userSpaceOnUse" width="${photo.width}" height="${photo.height}" patternTransform="${matrixText({ a: a / TWIPS, b: b / TWIPS, c: c / TWIPS, d: d / TWIPS, tx, ty })}">${photo.drawing}</pattern>`);
    return `url(#${name})`;
  };
  const line = (): string => {
    const wide = Math.max(mix(bits.u16(), bits.u16()) / TWIPS, 0.5);
    if (code !== SECOND) return `stroke="${mixed(colour(), colour())}" stroke-width="${num(wide)}"`;
    const flags = bits.u16();
    if (((flags >> 4) & 3) === 2) bits.u16();
    return `stroke="${flags & 8 ? fill() : mixed(colour(), colour())}" stroke-width="${num(wide)}"`;
  };
  const listOf = (read: () => string): readonly string[] => { const small = bits.u8(); return Array.from({ length: small === 255 ? bits.u16() : small }, read); };
  const [fills, lines] = [listOf(fill), listOf(line)];
  return paths(stepsIn(bits.align()), stepsIn(second), mix, fills, lines);
}

interface Edge { readonly from: string; readonly to: string; readonly draw: string }
function paths(first: readonly Step[], second: readonly Step[], mix: (from: number, to: number) => number, fills: readonly string[], lines: readonly string[]): string {
  const edges = new Map<number, Edge[]>();
  const strokes = new Map<number, string[]>();
  const point = (x: number, y: number): string => `${num(x / TWIPS)} ${num(y / TWIPS)}`;
  let [left, right, line, other] = [0, 0, 0, 0];
  let from: readonly [number, number] = [0, 0];
  let to: readonly [number, number] = [0, 0];
  for (const step of first) {
    if (!step.edge) {
      [left, right, line] = [step.styles?.[0] ?? left, step.styles?.[1] ?? right, step.styles?.[2] ?? line];
      if (step.move) from = step.move;
      while (second[other] && !second[other]!.edge) { to = second[other]!.move ?? to; other += 1; }
      continue;
    }
    while (second[other] && !second[other]!.edge) { to = second[other]!.move ?? to; other += 1; }
    const [one, two] = [step.edge, second[other]?.edge ?? step.edge];
    other += 1;
    const spot = (x: number, y: number, u: number, v: number): string => point(mix(x, u), mix(y, v));
    const [begin, knee] = [spot(from[0], from[1], to[0], to[1]), spot(from[0] + one[0], from[1] + one[1], to[0] + two[0], to[1] + two[1])];
    from = [from[0] + one[0] + one[2], from[1] + one[1] + one[3]];
    to = [to[0] + two[0] + two[2], to[1] + two[1] + two[3]];
    const end = spot(from[0], from[1], to[0], to[1]);
    if (right) edges.set(right, [...(edges.get(right) ?? []), { from: begin, to: end, draw: `Q${knee} ${end}` }]);
    if (left) edges.set(left, [...(edges.get(left) ?? []), { from: end, to: begin, draw: `Q${knee} ${begin}` }]);
    if (line) strokes.set(line, [...(strokes.get(line) ?? []), `M${begin}Q${knee} ${end}`]);
  }
  const filled = [...edges].sort((one, two) => one[0] - two[0]).map(([index, list]) => (fills[index - 1] ? `<path fill="${fills[index - 1]}" fill-rule="evenodd" d="${chain(list)}"/>` : ""));
  const drawn = [...strokes].map(([index, list]) => (lines[index - 1] ? `<path fill="none" stroke-linecap="round" stroke-linejoin="round" ${lines[index - 1]} d="${list.join("")}"/>` : ""));
  return [...filled, ...drawn].join("");
}
/** Joins loose edges end to end, so that each outline is closed. */
export function chain(edges: readonly Edge[]): string {
  const byStart = new Map<string, Edge[]>();
  for (const edge of edges) byStart.set(edge.from, [...(byStart.get(edge.from) ?? []), edge]);
  let path = "";
  for (const first of edges) {
    let next = byStart.get(first.from)?.pop();
    if (!next) continue;
    path += `M${next.from}`;
    while (next) {
      path += next.draw;
      next = byStart.get(next.to)?.pop();
    }
    path += "Z";
  }
  return path;
}
