/** Chooses between the full pictures and the lighter copy for phones and slow networks. */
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
export const mapPicture = async (id: number): Promise<string> => `/art/maps/${id}.${(await known()) ? "small.webp" : "jpg"}`;
/** With its share as resolution, a lighter page is addressed by the same places as the full one. */
export async function sheetPictures(name: string, pages: number): Promise<readonly Picture[]> {
  /** Only the largest sheets have a lighter copy. */
  const share = (await known())?.[`sheets/${name}`];
  return Array.from({ length: pages }, (_, page) => ({ src: `/art/sheets/${name}.${page}.${share ? "small.webp" : "webp"}`, data: { resolution: share ?? 1 } }));
}
