/** The windows of the soul gems lead to each other, and stand only once however they are opened. */
import type { Pet } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { PetSoulPanel } from "./petSoulPanel.ts";
import { SoulExchangePanel } from "./soulExchangePanel.ts";
import { SoulOraclePanel } from "./soulOraclePanel.ts";

interface Doors { readonly bag: (pet?: Pet) => void; readonly oracle: () => void }
const made = new WeakMap<Session, Doors>();
/** What opens the card game, which stands with the events. */
export const cardDoors = new WeakMap<Session, () => void>();

export function soulWindows(session: Session, ui: HTMLElement, tell: (words: string) => void): Doors {
  const ready = made.get(session);
  if (ready) return ready;
  const exchange = new SoulExchangePanel(session, ui, tell);
  const shards = (): void => exchange.open();
  const bag = new PetSoulPanel(session, ui, tell, { oracle: () => oracle.open(), exchange: shards });
  const oracle = new SoulOraclePanel(session, ui, tell, { bag: () => bag.open(), exchange: shards, cards: () => cardDoors.get(session)?.() });
  const doors: Doors = { bag: (pet) => bag.open(pet), oracle: () => oracle.open() };
  made.set(session, doors);
  return doors;
}
