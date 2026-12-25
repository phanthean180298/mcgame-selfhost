/** Chooses between redrawn and original pictures, and between the full pictures and the lighter copy for phones and slow networks. */
interface Connection { readonly saveData?: boolean; readonly effectiveType?: string }
interface Device { readonly coarse: boolean; readonly shortSide: number; readonly memory?: number | undefined; readonly connection?: Connection | undefined }

const PHONE = 600;
const LITTLE_MEMORY = 4;
const SLOW = new Set(["slow-2g", "2g", "3g"]);
export const wantsSmall = ({ coarse, shortSide, memory, connection }: Device): boolean =>
  (coarse && shortSide < PHONE) || (memory !== undefined && memory <= LITTLE_MEMORY) || connection?.saveData === true || SLOW.has(connection?.effectiveType ?? "");

/** ?pictures=small or ?pictures=full overrules the choice, for trying it out. */
function choose(): boolean {
  const asked = new URLSearchParams(location.search).get("pictures");
  if (asked) return asked === "small";
  const { deviceMemory, connection } = navigator as Navigator & { readonly deviceMemory?: number; readonly connection?: Connection };
  return wantsSmall({ coarse: matchMedia("(pointer: coarse)").matches, shortSide: Math.min(screen.width, screen.height), memory: deviceMemory, connection });
}
/** The share of its width that each lighter sheet keeps. Undefined when the full pictures are used, also when no copy was made. */
let shares: Promise<Readonly<Record<string, number>> | undefined> | undefined;
const known = (): NonNullable<typeof shares> => shares ??= choose()
  ? fetch("/art/small.json").then((answer) => (answer.ok ? (answer.json() as Promise<Readonly<Record<string, number>>>) : undefined)).catch(() => undefined)
  : Promise.resolve(undefined);

export interface Picture { readonly src: string; readonly data: { readonly resolution: number } }
/** What has been redrawn. Phones have sheets of their own for it, and the ground comes as AVIF. */
interface Redrawn { readonly maps: ReadonlySet<number>; readonly sheets: ReadonlySet<string> }
let redrawn: Promise<Redrawn> | undefined;
const renewed = (): Promise<Redrawn> => redrawn ??= fetch("/art/redrawn.json")
  .then((answer) => (answer.ok ? (answer.json() as Promise<{ readonly maps: readonly number[]; readonly sheets: readonly string[] }>) : { maps: [], sheets: [] }))
  .catch(() => ({ maps: [], sheets: [] }))
  .then(({ maps, sheets }) => ({ maps: new Set(maps), sheets: new Set(sheets) }));
/** One dot, to see whether this browser reads AVIF. */
const DOT = "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=";
let reads: Promise<boolean> | undefined;
const readsAvif = (): Promise<boolean> => reads ??= new Promise((done) => {
  const image = new Image();
  image.onload = () => done(image.width > 0);
  image.onerror = () => done(false);
  image.src = DOT;
});

export async function mapPicture(id: number): Promise<string> {
  const [small, { maps }] = await Promise.all([known(), renewed()]);
  const isAvif = maps.has(id) && (await readsAvif());
  return `/art/maps/${id}.${small ? "small." : ""}${isAvif ? "avif" : small ? "webp" : "jpg"}`;
}
/** The file that says where everything lies on a sheet. */
export const sheetFile = async (name: string): Promise<string> => `/art/sheets/${name}.${(await isOwnSmall(name)) ? "small." : ""}json`;
const isOwnSmall = async (name: string): Promise<boolean> => (await known()) !== undefined && (await renewed()).sheets.has(name);
/** With its share as resolution, a lighter page is addressed by the same places as the full one. */
export async function sheetPictures(name: string, pages: number): Promise<readonly Picture[]> {
  /** Only the largest sheets have a lighter copy. */
  const [shares, isOwn] = [await known(), await isOwnSmall(name)];
  const share = isOwn ? 1 : shares?.[`sheets/${name}`];
  return Array.from({ length: pages }, (_, page) => ({ src: `/art/sheets/${name}.${page}.${share ? "small.webp" : "webp"}`, data: { resolution: share ?? 1 } }));
}
