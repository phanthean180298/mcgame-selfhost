/** The thing or the pet behind a name in the chat, also when it belongs to somebody else. The server tells it by its number, as in DataManager.as of the original. */
import { dict, type Dict } from "./battle.ts";
import type { ChatLink } from "./chatLinks.ts";
import { ownedOf, type Owned } from "./items.ts";
import { idOf, petOf, type Pet } from "./pets.ts";
import type { Session } from "./session.ts";

type Asker = Pick<Session, "ask" | "things" | "pets">;
const TABLES = { equipment: 18, thing: 28, pet: 39, creature: 12 } as const;
const KEPT = 60_000;
const known = new WeakMap<Asker, Map<string, { readonly at: number; readonly answer: Promise<Dict> }>>();

/** One row of a table. The same row is asked for once in a while only. */
function row(session: Asker, table: number, id: number): Promise<Dict> {
  const all = known.get(session) ?? new Map();
  known.set(session, all);
  const key = `${table} ${id}`;
  const before = all.get(key);
  if (before && Date.now() - before.at < KEPT) return before.answer;
  const answer = session.ask("gdc", table, id).then(({ data }) => dict(data));
  all.set(key, { at: Date.now(), answer });
  answer.catch(() => all.delete(key));
  return answer;
}
export async function thingNamed(session: Asker, { thing, equipment }: Extract<ChatLink, { thing: number }>): Promise<Owned | undefined> {
  const own = session.things.get(thing);
  if (own) return own;
  const table = equipment ? TABLES.equipment : TABLES.thing;
  const about = await row(session, table, thing);
  const found = ownedOf({ ...dict(about.properties), ...about, id: thing, type: table });
  return found.template > 0 ? found : undefined;
}
export async function petNamed(session: Asker, id: number): Promise<Pet | undefined> {
  const own = [...session.pets.values()].find((pet) => idOf(pet) === id);
  if (own) return own;
  const about = petOf(await row(session, TABLES.pet, id));
  const kind = Number(about.tid ?? 0);
  return kind > 0 ? { ...about, ...dict(about.property), id, creatureData: await row(session, TABLES.creature, kind) } : undefined;
}
