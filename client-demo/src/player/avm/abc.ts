/** Reads the compiled program of the original client: names, classes and instructions. */
export interface Name {
  readonly name: string | null;
  readonly spaces: readonly Space[];
  /** The name, or the namespace, is taken from the stack. */
  readonly late: number;
  readonly lateSpace?: boolean;
  readonly attribute?: boolean;
  readonly of?: { readonly base: number; readonly types: readonly number[] };
}
export interface Space {
  readonly kind: number;
  readonly uri: string;
  readonly id: number;
}
export interface Param {
  readonly type: number;
  readonly preset?: Constant;
}
export type Constant = { readonly value: unknown };
export interface Body {
  readonly locals: number;
  readonly code: Uint8Array;
  readonly traps: readonly { from: number; to: number; target: number; type: number; name: number }[];
  readonly traits: readonly Trait[];
}
export interface MethodInfo {
  readonly id: number;
  readonly result: number;
  readonly params: readonly Param[];
  readonly flags: number;
  readonly label: string;
  body?: Body;
}
export interface Trait {
  readonly name: Name;
  readonly kind: number;
  readonly slot: number;
  readonly type: number;
  readonly preset?: Constant;
  readonly method: number;
}
export interface ClassInfo {
  readonly name: Name;
  readonly parent: number;
  readonly flags: number;
  readonly interfaces: readonly number[];
  readonly init: number;
  readonly traits: readonly Trait[];
  readonly staticInit: number;
  readonly staticTraits: readonly Trait[];
}
export interface Script {
  readonly init: number;
  readonly traits: readonly Trait[];
}
export interface Abc {
  readonly key: string;
  readonly ints: readonly number[];
  readonly uints: readonly number[];
  readonly doubles: readonly number[];
  readonly strings: readonly string[];
  readonly spaces: readonly Space[];
  readonly names: readonly Name[];
  readonly methods: readonly MethodInfo[];
  readonly classes: readonly ClassInfo[];
  readonly scripts: readonly Script[];
}

export const PRIVATE = 5;
export const Kind = { slot: 0, method: 1, getter: 2, setter: 3, class: 4, fn: 5, constant: 6 } as const;
const utf8 = new TextDecoder();

export class Reader {
  readonly view: DataView;
  constructor(readonly data: Uint8Array, public at = 0) {
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  }
  u8 = (): number => this.data[this.at++]!;
  u30 = (): number => {
    let value = 0;
    for (let shift = 0; shift < 35; shift += 7) {
      const byte = this.data[this.at++]!;
      value |= (byte & 127) << shift;
      if (byte < 128) break;
    }
    return value >>> 0;
  };
  s24 = (): number => {
    const [a, b, c] = [this.u8(), this.u8(), this.u8()];
    return ((a | (b << 8) | (c << 16)) << 8) >> 8;
  };
  many<T>(read: (index: number) => T): T[] {
    const count = this.u30();
    const items: T[] = [];
    for (let index = 0; index < count; index++) items.push(read(index));
    return items;
  }
  pool<T>(first: T, read: (index: number) => T): T[] {
    const count = this.u30();
    const items = [first];
    for (let index = 1; index < count; index++) items.push(read(index));
    return items;
  }
}

export function readAbc(data: Uint8Array, key: string): Abc {
  const r = new Reader(data, 4);
  const { u8, u30 } = r;
  const ints = r.pool(0, () => u30() | 0);
  const uints = r.pool(0, u30);
  const doubles = r.pool(Number.NaN, () => ((r.at += 8), r.view.getFloat64(r.at - 8, true)));
  const strings = r.pool("", () => {
    const size = u30();
    r.at += size;
    return utf8.decode(data.subarray(r.at - size, r.at));
  });
  const spaces = r.pool<Space>({ kind: 0, uri: "*", id: 0 }, (id) => ({ kind: u8(), uri: strings[u30()]!, id }));
  const sets = r.pool<Space[]>([], () => r.many(() => spaces[u30()]!));
  const text = (index: number): string | null => (index ? strings[index]! : null);
  const names = r.pool<Name>({ name: null, spaces: [], late: 0 }, () => {
    const kind = u8();
    const attribute = kind === 13 || kind === 14 || kind === 16 || kind === 18 || kind === 28;
    const extra = attribute ? { attribute } : {};
    if (kind === 7 || kind === 13) {
      const space = spaces[u30()]!;
      return { name: text(u30()), spaces: [space], late: 0, ...extra };
    }
    if (kind === 15 || kind === 16) return { name: text(u30()), spaces: [], late: 1, lateSpace: true, ...extra };
    if (kind === 17 || kind === 18) return { name: null, spaces: [], late: 2, lateSpace: true, ...extra };
    if (kind === 9 || kind === 14) {
      const name = text(u30());
      return { name, spaces: sets[u30()]!, late: 0, ...extra };
    }
    if (kind === 27 || kind === 28) return { name: null, spaces: sets[u30()]!, late: 1, ...extra };
    const base = u30();
    return { name: null, spaces: [], late: 0, of: { base, types: r.many(u30) } };
  });
  const constant = (index: number, kind: number): Constant => ({
    value:
      kind === 1 ? strings[index] : kind === 3 ? ints[index] : kind === 4 ? uints[index] : kind === 6 ? doubles[index]
        : kind === 11 ? true : kind === 10 ? false : kind === 12 ? null : kind === 0 ? undefined : spaces[index],
  });
  const methods = r.many<MethodInfo>((id) => {
    const count = u30();
    const result = u30();
    const types = Array.from({ length: count }, u30);
    const label = strings[u30()]!;
    const flags = u8();
    const presets = flags & 8 ? r.many(() => constant(u30(), u8())) : [];
    if (flags & 128) for (let index = 0; index < count; index++) u30();
    const params = types.map((type, index) => {
      const preset = presets[index - (count - presets.length)];
      return preset ? { type, preset } : { type };
    });
    return { id, result, params, flags, label };
  });
  r.many(() => (u30(), r.many(() => (u30(), u30()))));
  const traits = (): Trait[] =>
    r.many(() => {
      const name = names[u30()]!;
      const tag = u8();
      const kind = tag & 15;
      const slot = u30();
      const second = u30();
      let trait: Trait = { name, kind, slot, type: 0, method: second };
      if (kind === 0 || kind === 6) {
        const index = u30();
        trait = { name, kind, slot, type: second, method: 0, ...(index ? { preset: constant(index, u8()) } : {}) };
      }
      if (tag & 64) r.many(u30);
      return trait;
    });
  const count = u30();
  const instances = Array.from({ length: count }, () => {
    const name = names[u30()]!;
    const parent = u30();
    const flags = u8();
    if (flags & 8) u30();
    return { name, parent, flags, interfaces: r.many(u30), init: u30(), traits: traits() };
  });
  const classes = instances.map((instance) => ({ ...instance, staticInit: u30(), staticTraits: traits() }));
  const scripts = r.many(() => ({ init: u30(), traits: traits() }));
  r.many(() => {
    const method = methods[u30()]!;
    u30();
    const locals = u30();
    u30();
    u30();
    const size = u30();
    r.at += size;
    const code = data.subarray(r.at - size, r.at);
    const traps = r.many(() => ({ from: u30(), to: u30(), target: u30(), type: u30(), name: u30() }));
    method.body = { locals, code, traps, traits: traits() };
  });
  return { key, ints, uints, doubles, strings, spaces, names, methods, classes, scripts };
}
