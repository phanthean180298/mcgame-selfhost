/** The chances the server uses right now. The owner can change them while the game runs, so the packed ones are only for a server that gives no answer. */
import type { Dict } from "./battle.ts";
import type { Session } from "./session.ts";

type Table = readonly (readonly number[])[];
let live: ReadonlyMap<string, Table> = new Map();

const isChance = (cell: unknown): cell is number => typeof cell === "number" && cell >= 0 && cell <= 100;
const isTable = (rows: unknown): rows is Table => Array.isArray(rows) && rows.length > 0 && rows.every((row) => Array.isArray(row) && row.length > 0 && row.every(isChance));
export const ratesIn = (answer: Dict): ReadonlyMap<string, Table> => new Map(Object.entries(answer).flatMap(([name, rows]) => (isTable(rows) ? [[name, rows] as const] : [])));

/** One chance of a table of the server, or the packed one. What the pack does not know stays unknown. */
export const chanceIn = <Packed extends number | undefined>(table: string, row: number, packed: Packed, column = 0): Packed | number => (packed === undefined ? packed : live.get(table)?.[row]?.[column] ?? packed);

/** Asked each time a window with chances opens. The window opens at once and is drawn again when the answer is there. */
export async function learnRates(session: Pick<Session, "ask">, draw: () => void): Promise<void> {
  const news = await session.ask("workshopRates").then(ratesIn, () => undefined);
  if (!news || news.size === 0) return;
  live = news;
  draw();
}
export const forgetRates = (): void => { live = new Map(); };
