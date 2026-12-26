/** Turns one method of the original program into a JavaScript function, on its first call. */
import { Reader, type Abc, type Body, type MethodInfo, type Name } from "./abc.ts";

export interface Keys {
  /** The property key, and the private key to try first when the name could mean either. */
  of(abc: Abc, name: Name): { readonly key: string; readonly first?: string };
  isMethod(key: string): boolean;
  /** Finds a name among the scopes known when the method is first called. */
  inScope(value: unknown, key: string): boolean;
}
export interface Context {
  readonly abc: Abc;
  readonly saved: readonly unknown[];
  readonly self: unknown;
  readonly keys: Keys;
}
type Item = { readonly js: string; readonly pure?: boolean; readonly kind?: string; readonly value?: unknown };
type Step = { readonly at: number; readonly op: number; readonly a: number; readonly b: number; readonly next: number; readonly targets?: readonly number[] };

const M = new Set([0x04, 0x05, 0x59, 0x5d, 0x5e, 0x60, 0x61, 0x66, 0x68, 0x6a, 0x80, 0x86, 0xb2]);
const MU = new Set([0x45, 0x46, 0x4a, 0x4c, 0x4e, 0x4f]);
const U = new Set([0x06, 0x08, 0x25, 0x2c, 0x2d, 0x2e, 0x2f, 0x31, 0x40, 0x41, 0x42, 0x49, 0x53, 0x55, 0x56, 0x58, 0x5a, 0x62, 0x63, 0x65, 0x6c, 0x6d, 0x6e, 0x6f, 0x92, 0x94, 0xc2, 0xc3, 0xf0, 0xf1]);

export function stepsOf(code: Uint8Array): Step[] {
  const r = new Reader(code);
  const steps: Step[] = [];
  while (r.at < code.length) {
    const at = r.at;
    const op = r.u8();
    let a = 0;
    let b = 0;
    let targets: number[] | undefined;
    if (M.has(op) || U.has(op)) a = r.u30();
    else if (MU.has(op) || op === 0x32 || op === 0x43 || op === 0x44) (a = r.u30()), (b = r.u30());
    else if (op >= 0x0c && op <= 0x1a) {
      const jump = r.s24();
      targets = [r.at + jump];
    } else if (op === 0x24) a = (r.u8() << 24) >> 24;
    else if (op === 0x1b) {
      targets = [at + r.s24()];
      const count = r.u30() + 1;
      for (let index = 0; index < count; index++) targets.push(at + r.s24());
    } else if (op === 0xef) r.u8(), r.u30(), r.u8(), r.u30();
    if (op === 0x25) a = (a << 16) >> 16;
    steps.push({ at, op, a, b, next: r.at, ...(targets ? { targets } : {}) });
  }
  return steps;
}

const BINARY: Readonly<Record<number, string>> = {
  0xa0: "+", 0xa1: "-", 0xa2: "*", 0xa3: "/", 0xa4: "%", 0xa5: "<<", 0xa6: ">>", 0xa7: ">>>", 0xa8: "&", 0xa9: "|", 0xaa: "^",
  0xab: "==", 0xac: "===", 0xad: "<", 0xae: "<=", 0xaf: ">", 0xb0: ">=",
};
const INT_BINARY: Readonly<Record<number, string>> = { 0xc5: "+", 0xc6: "-", 0xc7: "*" };
/** Names in a named package are never members of an object. */
const PACKAGE = 0x16;
const JUMPS: Readonly<Record<number, string>> = {
  0x0c: "!(b<a)", 0x0d: "!(b<=a)", 0x0e: "!(b>a)", 0x0f: "!(b>=a)", 0x13: "b==a", 0x14: "b!=a", 0x15: "b<a", 0x16: "b<=a",
  0x17: "b>a", 0x18: "b>=a", 0x19: "b===a", 0x1a: "b!==a",
};
const UNARY: Readonly<Record<number, string>> = {
  0x70: "String(x)", 0x73: "(x|0)", 0x74: "(x>>>0)", 0x75: "+x", 0x76: "!!x", 0x77: "x", 0x82: "x", 0x85: "R.text(x)", 0x90: "-x",
  0x91: "(+x+1)", 0x93: "(x-1)", 0x95: "R.typeName(x)", 0x96: "!x", 0x97: "~x", 0xc0: "((x|0)+1|0)", 0xc1: "((x|0)-1|0)", 0xc4: "(-x|0)",
  0x71: "R.escapeText(x)", 0x72: "R.escapeText(x)", 0x78: "R.filterable(x)",
};
const quote = JSON.stringify;
const IDENT = /^[A-Za-z_$][\w$]*$/;
export const at = (target: string, key: string): string => (IDENT.test(key) ? `${target}.${key}` : `${target}[${quote(key)}]`);

export class Compiler {
  private readonly body: Body;
  private readonly steps: readonly Step[];
  private lines: string[] = [];
  private stack: Item[] = [];
  private scopes: string[] = [];
  private kinds: string[] = [];
  private readonly localKinds = new Map<number, string>();
  private depth = 0;
  private scopeDepth = 0;
  private readonly blocks: ReadonlyMap<number, number>;

  constructor(private readonly context: Context, private readonly method: MethodInfo) {
    this.body = method.body!;
    this.steps = stepsOf(this.body.code);
    const starts = new Set<number>();
    for (const step of this.steps) if (step.targets) for (const start of [...step.targets, step.next]) starts.add(start);
    for (const trap of this.body.traps) for (const start of [trap.from, trap.to, trap.target]) starts.add(start);
    if (starts.size) starts.add(0);
    this.blocks = new Map([...starts].sort((x, y) => x - y).map((start) => [start, start]));
  }

  source(): string {
    const { abc } = this.context;
    const entry: string[] = [];
    this.method.params.forEach(({ type, preset }, index) => {
      const local = `l${index + 1}`;
      if (preset) entry.push(`if(${local}===undefined)${local}=${preset.value === undefined ? "undefined" : typeof preset.value === "number" ? numberText(preset.value) : quote(preset.value)};`);
      const convert = conversion(type ? abc.names[type]! : undefined, local);
      if (convert) entry.push(`${local}=${convert};`);
    });
    const count = this.method.params.length;
    if (this.method.flags & 4) entry.push(`l${count + 1}=Array.prototype.slice.call(arguments,${count});`);
    if (this.method.flags & 1) entry.push(`l${count + 1}=Array.prototype.slice.call(arguments);`);
    const code = this.blocks.size ? this.withJumps() : this.straight();
    const locals = Array.from({ length: Math.max(this.body.locals - count - 1, 0) + 1 }, (_, index) => `l${index + count + 1}`);
    const temps = [
      ...locals,
      ...Array.from({ length: this.depth + 1 }, (_, index) => `s${index}`),
      ...Array.from({ length: this.scopeDepth + 1 }, (_, index) => `c${index}`),
      "t",
    ];
    const params = Array.from({ length: count }, (_, index) => `l${index + 1}`);
    return `return function(${params}){let l0=this,${temps};\n${entry.join("")}\n${code}}`;
  }

  private straight(): string {
    for (const step of this.steps) this.step(step);
    return this.lines.join("\n");
  }

  private withJumps(): string {
    const shapes = new Map<number, { depth: number; scopes: string[]; kinds: string[]; stackKinds: (string | undefined)[] }>();
    shapes.set(0, { depth: 0, scopes: [], kinds: [], stackKinds: [] });
    for (const trap of this.body.traps) shapes.set(trap.target, { depth: 1, scopes: [], kinds: [], stackKinds: [undefined] });
    const code = new Map<number, string[]>();
    const starts = [...this.blocks.keys()];
    const inside = (start: number): Step[] => {
      const end = starts.find((other) => other > start) ?? Infinity;
      return this.steps.filter((step) => step.at >= start && step.at < end);
    };
    const queue = [0, ...this.body.traps.map((trap) => trap.target)];
    while (queue.length) {
      const start = queue.shift()!;
      if (code.has(start)) continue;
      const shape = shapes.get(start)!;
      this.lines = [];
      this.stack = Array.from({ length: shape.depth }, (_, index) => ({ js: `s${index}`, ...(shape.stackKinds[index] ? { kind: shape.stackKinds[index]! } : {}) }));
      this.scopes = [...shape.scopes];
      this.kinds = [...shape.kinds];
      const reach = (target: number) => {
        if (!shapes.has(target)) shapes.set(target, { depth: this.stack.length, scopes: [...this.scopes], kinds: [...this.kinds], stackKinds: this.stack.map((item) => item.kind) });
        if (!code.has(target)) queue.push(target);
      };
      const steps = inside(start);
      let open = true;
      for (const step of steps) {
        if (step.targets) {
          open = this.jump(step, reach);
          break;
        }
        this.step(step);
        if (step.op === 0x47 || step.op === 0x48 || step.op === 0x03) {
          open = false;
          break;
        }
      }
      if (open) {
        const next = steps.at(-1)?.next ?? start;
        this.spillAll();
        reach(next);
        this.lines.push(`pc=${next};continue;`);
      }
      code.set(start, this.lines);
    }
    const cases = [...code].sort(([x], [y]) => x - y).map(([start, lines]) => `case ${start}:{${lines.join("\n")}}`);
    const loop = `switch(pc){${cases.join("\n")}\ndefault:return}`;
    if (!this.body.traps.length) return `let pc=0;for(;;){${loop}}`;
    const traps = this.body.traps.map(({ from, to, target, type }) => {
      const test = type ? `R.is(t,${this.global(type)})` : "true";
      return `if(pc>=${from}&&pc<${to}&&${test}){s0=t;pc=${target};continue}`;
    });
    return `let pc=0;for(;;){try{${loop}}catch(e){t=R.caught(e);${traps.join("")}throw e}}`;
  }

  private jump(step: Step, reach: (target: number) => void): boolean {
    const [target, ...others] = step.targets!;
    if (step.op === 0x10) {
      this.spillAll();
      reach(target!);
      this.lines.push(`pc=${target};continue;`);
      return false;
    }
    if (step.op === 0x1b) {
      const value = this.pop().js;
      this.spillAll();
      for (const each of step.targets!) reach(each);
      this.lines.push(`switch(${value}){${others.map((each, index) => `case ${index}:pc=${each};break;`).join("")}default:pc=${target}}continue;`);
      return false;
    }
    let test: string;
    if (step.op === 0x11 || step.op === 0x12) test = `${step.op === 0x12 ? "!" : ""}${this.pop().js}`;
    else {
      const right = this.pop().js;
      const left = this.pop().js;
      test = JUMPS[step.op]!.replace(/\b[ab]\b/g, (side) => (side === "a" ? right : left));
    }
    const early = this.stack.some((item, index) => item.js !== `s${index}`);
    if (early) {
      this.lines.push(`t=${test};`);
      test = "t";
      this.spillAll();
    }
    reach(target!);
    reach(step.next);
    this.lines.push(`pc=${test}?${target}:${step.next};continue;`);
    return false;
  }

  private spillAll(): void {
    const moves = this.stack.map((item, index) => ({ item, index })).filter(({ item, index }) => item.js !== `s${index}`);
    const clash = moves.some(({ item }) => /^s\d+$/.test(item.js));
    if (clash && moves.length > 1) this.lines.push(`[${moves.map(({ index }) => `s${index}`)}]=[${moves.map(({ item }) => item.js)}];`);
    else for (const { item, index } of moves) this.lines.push(`s${index}=${item.js};`);
    this.stack = this.stack.map((item, index) => ({ js: `s${index}`, ...(item.kind ? { kind: item.kind } : {}) }));
    this.depth = Math.max(this.depth, this.stack.length);
  }
  private pop(): Item {
    const item = this.stack.pop();
    if (!item) throw new Error("empty stack");
    return item;
  }
  private args(count: number): string[] {
    return this.stack.splice(this.stack.length - count, count).map((item) => item.js);
  }
  private free(): string {
    const used = new Set(this.stack.map((item) => item.js));
    let index = this.stack.length;
    while (used.has(`s${index}`)) index++;
    for (let lower = 0; lower < index; lower++) if (!used.has(`s${lower}`)) index = lower;
    this.depth = Math.max(this.depth, index + 1);
    return `s${index}`;
  }
  private push(js: string, kind?: string): void {
    const temp = this.free();
    this.lines.push(`${temp}=${js};`);
    this.stack.push({ js: temp, ...(kind ? { kind } : {}) });
  }
  private pure(js: string, value?: unknown, kind?: string): void {
    this.stack.push({ js, pure: true, value, ...(kind ? { kind } : {}) });
  }
  private name(index: number): Name {
    return this.context.abc.names[index]!;
  }

  /** The key part of a name, taking late parts from the stack. */
  private late(name: Name): { item?: Item } {
    if (name.late === 0) return {};
    const item = this.pop();
    if (name.lateSpace && name.late === 1) return {};
    if (name.lateSpace) this.pop();
    return { item };
  }
  private access(target: string, name: Name, late: { item?: Item }): string {
    if (name.attribute) return `${target}[R.attribute(${late.item?.js ?? quote(name.name)})]`;
    if (late.item) {
      const value = late.item.value;
      if (typeof value === "string") return at(target, value);
      if (typeof value === "number") return `${target}[${value}]`;
      return `${target}[R.keyOf(${late.item.js})]`;
    }
    const { key, first } = this.context.keys.of(this.context.abc, name);
    return first ? `${target}[R.pick(${target},${quote(first)},${quote(key)})]` : at(target, key);
  }
  private getter(target: string, name: Name, late: { item?: Item }): string {
    if (name.attribute) return this.access(target, name, late);
    if (late.item) return typeof late.item.value === "number" ? `${target}[${late.item.value}]` : `R.read(${target},R.keyOf(${late.item.js}))`;
    const { key, first } = this.context.keys.of(this.context.abc, name);
    if (first) return `R.read(${target},R.pick(${target},${quote(first)},${quote(key)}))`;
    return this.context.keys.isMethod(key) ? `R.read(${target},${quote(key)})` : at(target, key);
  }

  private global(index: number): string {
    const { key } = this.context.keys.of(this.context.abc, this.name(index));
    return at(`(F[${index}]||R.find(A,${index}))`, key);
  }
  private find(index: number): Item {
    const { keys, abc, self, saved } = this.context;
    const name = this.name(index);
    if (name.late) {
      const item = this.pop();
      if (name.name) return { js: `R.findLate([...C,${this.scopes}],${quote(name.name)})` };
      return { js: `R.findLate([...C,${this.scopes}],${item.js})` };
    }
    const { key, first } = keys.of(abc, name);
    if (name.spaces.length && name.spaces.every(({ kind, uri }) => kind === PACKAGE && uri !== "")) return { js: `(F[${index}]||R.find(A,${index}))` };
    const has = (value: unknown): boolean => (first ? keys.inScope(value, first) : false) || keys.inScope(value, key);
    for (let depth = this.scopes.length - 1; depth >= 0; depth--) {
      const kind = this.kinds[depth]!;
      const known = kind === "this" ? has(self) : kind === "activation" ? this.body.traits.some((trait) => trait.name.name === name.name && (!name.spaces.length || name.spaces.some(({ id }) => id === trait.name.spaces[0]!.id))) : kind === `catch:${name.name}`;
      if (known) return { js: this.scopes[depth]!, kind };
      if (kind === "with") return { js: `(${quote(key)} in Object(${this.scopes[depth]})?${this.scopes[depth]}:${this.savedOrGlobal(saved, has, index)})` };
    }
    return { js: this.savedOrGlobal(saved, has, index) };
  }
  private savedOrGlobal(saved: readonly unknown[], has: (value: unknown) => boolean, index: number): string {
    for (let depth = saved.length - 1; depth >= 0; depth--) if (has(saved[depth])) return `C[${depth}]`;
    return `(F[${index}]||R.find(A,${index}))`;
  }

  private step({ op, a, b }: Step): void {
    const { abc } = this.context;
    if (op >= 0xd0 && op <= 0xd3) return this.getLocal(op - 0xd0);
    if (op >= 0xd4 && op <= 0xd7) return this.setLocal(op - 0xd4);
    const unary = UNARY[op];
    if (unary) {
      const item = this.pop();
      if (unary === "x") return void this.stack.push(item);
      return this.push(unary.replace(/\bx\b/g, () => item.js).replace("typeName", "typeName").replace(/String\(/, "String("));
    }
    const operator = BINARY[op];
    if (operator) {
      const [left, right] = this.args(2);
      return this.push(`${left} ${operator} ${right}`);
    }
    const whole = INT_BINARY[op];
    if (whole) {
      const [left, right] = this.args(2);
      return this.push(whole === "*" ? `Math.imul(${left},${right})` : `(${left} ${whole} ${right})|0`);
    }
    switch (op) {
      case 0x01: case 0x02: case 0x09: case 0xef: case 0xf0: case 0xf1: case 0x06: return;
      case 0x03: return void this.lines.push(`throw ${this.pop().js};`);
      case 0x04: return this.push(`R.superGet(H,${this.pop().js},${quote(this.keyFor(a))})`);
      case 0x05: {
        const [target, value] = this.args(2);
        return void this.lines.push(`R.superSet(H,${target},${quote(this.keyFor(a))},${value});`);
      }
      case 0x08: return this.settle(`l${a}`), void this.lines.push(`l${a}=undefined;`);
      case 0x1c: return this.pushScope(this.pop(), "with");
      case 0x30: {
        const item = this.pop();
        return this.pushScope(item, item.kind ?? "other");
      }
      case 0x1d: return void (this.scopes.pop(), this.kinds.pop());
      case 0x1e: { const [target, index] = this.args(2); return this.push(`R.nextName(${target},${index})`); }
      case 0x23: { const [target, index] = this.args(2); return this.push(`R.nextValue(${target},${index})`); }
      case 0x1f: { const [target, index] = this.args(2); return this.push(`R.hasNext(${target},${index})`); }
      case 0x32:
        this.settle(`l${a}`), this.settle(`l${b}`);
        this.lines.push(`t=R.hasNext(l${a},l${b});if(!t)l${a}=null;l${b}=t;`);
        return this.push("t>0");
      case 0x20: return this.pure("null", null);
      case 0x21: return this.pure("undefined");
      case 0x24: case 0x25: return this.pure(numberText(a), a);
      case 0x26: return this.pure("true", true);
      case 0x27: return this.pure("false", false);
      case 0x28: return this.pure("NaN", NaN);
      case 0x2c: return this.pure(quote(abc.strings[a]), abc.strings[a]);
      case 0x2d: return this.pure(numberText(abc.ints[a]!), abc.ints[a]);
      case 0x2e: return this.pure(numberText(abc.uints[a]!), abc.uints[a]);
      case 0x2f: return this.pure(numberText(abc.doubles[a]!), abc.doubles[a]);
      case 0x31: return this.pure("null", null);
      case 0x29: return void this.pop();
      case 0x2a: return void this.stack.push(this.stack.at(-1)!);
      case 0x2b: { const top = this.pop(); const under = this.pop(); return void this.stack.push(top, under); }
      case 0x40: return this.push(`R.makeFunction(A,${a},[...C,${this.scopes}])`);
      case 0x41: { const args = this.args(a); const self = this.pop().js; const callee = this.pop().js; return this.push(`R.call(${[callee, self, ...args]})`); }
      case 0x42: { const args = this.args(a); return this.push(`R.construct(${[this.pop().js, ...args]})`); }
      case 0x45: case 0x4e: {
        const args = this.args(b);
        const js = `R.superMethod(H,${quote(this.keyFor(a))}).call(${[this.pop().js, ...args]})`;
        return op === 0x45 ? this.push(js) : void this.lines.push(`${js};`);
      }
      case 0x46: case 0x4c: case 0x4f: return this.callNamed(a, b, op !== 0x4f);
      case 0x47: return void this.lines.push("return;");
      case 0x48: {
        const value = this.pop().js;
        return void this.lines.push(`return ${conversion(this.method.result ? this.name(this.method.result) : undefined, value) ?? value};`);
      }
      case 0x49: { const args = this.args(a); return void this.lines.push(`R.superMethod(H,"$ctor").call(${[this.pop().js, ...args]});`); }
      case 0x4a: {
        const args = this.args(b);
        const name = this.name(a);
        const late = this.late(name);
        return this.push(`R.construct(${[this.access(this.pop().js, name, late), ...args]})`);
      }
      case 0x53: this.args(a); return;
      case 0x55: {
        const args = this.args(a * 2);
        const pairs = Array.from({ length: a }, (_, index) => {
          const key = args[index * 2]!;
          return `${/^["\d]/.test(key) ? key : `[R.keyOf(${key})]`}:${args[index * 2 + 1]}`;
        });
        return this.push(`{${pairs}}`);
      }
      case 0x56: return this.push(`[${this.args(a)}]`);
      case 0x57: return this.push(`R.activation(A,${this.method.id})`, "activation");
      case 0x58: return this.push(`R.makeClass(A,${a},${this.pop().js},[...C,${this.scopes}])`);
      case 0x59: { const name = this.name(a); return this.push(`R.descendants(${this.pop().js},${quote(name.name)})`); }
      case 0x5a: { const name = this.name(this.body.traps[a]!.name); return this.push(`{${quote(name.name)}:undefined}`, `catch:${name.name}`); }
      case 0x5d: case 0x5e: { const found = this.find(a); return void this.stack.push({ ...found, pure: !found.js.includes("(") || found.js.startsWith("(F") }); }
      case 0x60: { const found = this.find(a); return this.push(this.getter(found.js, this.name(a), {})); }
      case 0x61: case 0x68: {
        const value = this.pop().js;
        const name = this.name(a);
        const late = this.late(name);
        return void this.lines.push(`${this.access(this.pop().js, name, late)}=${value};`);
      }
      case 0x62: return this.getLocal(a);
      case 0x63: return this.setLocal(a);
      case 0x64: return this.pure(this.context.saved.length ? "C[0]" : "c0");
      case 0x65: return this.pure(`c${a}`, undefined, this.kinds[a]);
      case 0x66: { const name = this.name(a); const late = this.late(name); return this.push(this.getter(this.pop().js, name, late)); }
      case 0x6a: { const name = this.name(a); const late = this.late(name); return this.push(`delete ${this.access(this.pop().js, name, late)}`); }
      case 0x6c: return this.push(this.slot(this.pop(), a));
      case 0x6d: { const value = this.pop().js; const target = this.pop(); return void this.lines.push(`${this.slot(target, a)}=${value};`); }
      case 0x80: { const item = this.pop(); return this.push(conversion(this.name(a), item.js) ?? item.js, item.kind); }
      case 0x86: { const value = this.pop().js; return this.push(`R.as(${value},${this.global(a)})`); }
      case 0x87: { const [value, type] = this.args(2); return this.push(`R.as(${value},${type})`); }
      case 0x92: case 0x94: this.settle(`l${a}`); return void this.lines.push(`l${a}=+l${a}${op === 0x92 ? "+" : "-"}1;`);
      case 0xc2: case 0xc3: this.settle(`l${a}`); return void this.lines.push(`l${a}=(l${a}|0)${op === 0xc2 ? "+" : "-"}1|0;`);
      case 0xb1: { const [value, type] = this.args(2); return this.push(`(${value} instanceof ${type})`); }
      case 0xb2: return this.push(`R.is(${this.pop().js},${this.global(a)})`);
      case 0xb3: { const [value, type] = this.args(2); return this.push(`R.is(${value},${type})`); }
      case 0xb4: { const [key, target] = this.args(2); return this.push(`R.has(${target},${key})`); }
      default: throw new Error(`unknown instruction 0x${op.toString(16)}`);
    }
  }

  private slot(target: Item, index: number): string {
    if (target.kind?.startsWith("catch:")) return at(target.js, target.kind.slice(6));
    if (target.kind === "activation") return at(target.js, this.body.traits.find((trait) => trait.slot === index)!.name.name!);
    return `${target.js}[R.slotKey(${target.js},${index})]`;
  }
  private keyFor(index: number): string {
    return this.context.keys.of(this.context.abc, this.name(index)).key;
  }
  private callNamed(index: number, count: number, wanted: boolean): void {
    const args = this.args(count);
    const name = this.name(index);
    const late = this.late(name);
    const target = this.pop().js;
    const key = late.item ? undefined : this.context.keys.of(this.context.abc, name);
    const js =
      key && !key.first && !/^[A-Z]/.test(key.key)
        ? `${at(target, key.key)}(${args})`
        : `R.callNamed(${[target, late.item ? `R.keyOf(${late.item.js})` : key!.first ? `R.pick(${target},${quote(key!.first)},${quote(key!.key)})` : quote(key!.key), ...args]})`;
    if (wanted) this.push(js);
    else this.lines.push(`${js};`);
  }
  /** Keeps a value already read from a variable that is about to change. */
  private settle(variable: string): void {
    this.stack = this.stack.map((item) => {
      if (item.js !== variable) return item;
      const temp = this.free();
      this.lines.push(`${temp}=${variable};`);
      return { js: temp, ...(item.kind ? { kind: item.kind } : {}) };
    });
  }
  private getLocal(index: number): void {
    const kind = index === 0 ? "this" : this.localKinds.get(index);
    this.stack.push({ js: `l${index}`, ...(kind ? { kind } : {}) });
  }
  private setLocal(index: number): void {
    const item = this.stack.at(-1);
    if (!item) throw new Error("empty stack");
    if (item.js !== `l${index}`) this.settle(`l${index}`);
    this.stack.pop();
    if (item.kind) this.localKinds.set(index, item.kind);
    this.lines.push(`l${index}=${item.js};`);
  }
  private pushScope(item: Item, kind: string): void {
    const variable = `c${this.scopes.length}`;
    this.lines.push(`${variable}=${item.js};`);
    this.scopes.push(variable);
    this.kinds.push(kind);
    this.scopeDepth = Math.max(this.scopeDepth, this.scopes.length);
  }
}

export const numberText = (value: number): string => (value < 0 || Object.is(value, -0) ? `(${Object.is(value, -0) ? "-0" : value})` : String(value));

/** How a value turns into the declared type, or nothing when it stays as it is. */
export function conversion(type: Name | undefined, js: string): string | undefined {
  if (!type || type.name === null) return undefined;
  switch (type.name) {
    case "int": return `(${js}|0)`;
    case "uint": return `(${js}>>>0)`;
    case "Number": return `+${js}`;
    case "Boolean": return `!!${js}`;
    case "String": return `R.text(${js})`;
    case "void": return undefined;
    default: return js === "null" ? js : `(${js}??null)`;
  }
}
