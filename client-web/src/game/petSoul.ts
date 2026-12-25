/** Soul gems: small stones in a bag of their own that make a pet stronger. The server decides everything; this keeps what it answers and says beforehand what cannot work. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import { idOf, type Pet } from "./pets.ts";
import type { Session } from "./session.ts";

export interface SoulRow { readonly name: string; readonly kind: number; readonly colour: number; readonly level: number; readonly need: number; readonly about: string; readonly icon: string; readonly exp: number; /** Shards that buy it, or 0. */ readonly shards: number }
export interface SoulData { readonly rows: Readonly<Record<string, SoulRow>>; readonly ring: string }
export interface Gem { readonly id: number; readonly exp: number; readonly isLocked: boolean }
export type Gems = ReadonlyMap<number, Gem>;

export const [ON_BAG, ON_RING, LAST_LEVEL, OPEN_BAG_GOLD] = [16, 8, 10, 10];
/** On the wire the places of a pet begin after these of the bag. */
const PET_PLACES = 100;
/** The level of the pet that opens each place of the first ring. */
export const RING_LEVELS = [80, 80, 80, 80, 80, 100, 120, 140] as const;
/** The soul experience that opens each place of the second ring, one after another. */
export const RING_PRICES = [20000, 25000, 30000, 35000, 40000, 45000, 50000, 55000] as const;
/** The colours that can be dissolved at once, and the VIP level this asks for. */
export const DISSOLVES = [["Trắng", 1, 1], ["Lục", 2, 1], ["Lam", 3, 5]] as const;
export const COLOURS_TO_ASK = 2;

export const gemsOf = (data: Value | undefined): Gems => new Map(Object.entries(dict(data)).map(([place, gem]) => [Number(place), dict(gem)] as const)
  .filter(([, gem]) => numberOf(gem, "sid") > 0).map(([place, gem]) => [place, { id: numberOf(gem, "sid"), exp: numberOf(gem, "exp"), isLocked: gem.lock === true }]));
export const bagOf = (self: Dict): { readonly open: number; readonly gems: Gems } => { const bag = dict(self.soulBagData); return { open: numberOf(bag, "open"), gems: gemsOf(bag.data) }; };
export const ringsOf = (pet: Pet): Gems => gemsOf(dict(pet.soulInfo).data);
const secondOpen = (pet: Pet): number => numberOf(dict(pet.soulInfo), "openNum2");
export const isPlaceOpen = (pet: Pet, place: number): boolean => place > ON_RING ? place <= ON_RING + secondOpen(pet) : numberOf(pet, "level") >= RING_LEVELS[place - 1]!;
/** What the next place of the second ring costs, or nothing when all are open. */
export const nextRingPrice = (pet: Pet): number | undefined => RING_PRICES[secondOpen(pet)];
export const hasSoulPlaces = (pet: Pet): boolean => numberOf(pet, "level") >= RING_LEVELS[0];

/** How much soul experience a gem still needs, or nothing at the last level. */
export function stillNeeds(gem: Gem, { rows }: SoulData): number | undefined {
  const [now, next] = [rows[gem.id], rows[gem.id + 1]];
  return now && next && now.level < LAST_LEVEL && next.kind === now.kind && next.colour === now.colour ? Math.max(0, now.need - gem.exp) : undefined;
}
/** A pet wears only one gem of every kind. */
export const hasKind = (gems: Gems, gem: Gem, { rows }: SoulData, except = 0): boolean => [...gems].some(([place, { id }]) => place !== except && rows[id]?.kind === rows[gem.id]?.kind);
/** The first open place that is empty. */
export const freePlace = (pet: Pet): number => { const worn = ringsOf(pet); return Array.from({ length: ON_RING * 2 }, (_, index) => index + 1).find((place) => isPlaceOpen(pet, place) && !worn.has(place)) ?? 0; };
export const freeInBag = (self: Dict): number => { const { open, gems } = bagOf(self); return Array.from({ length: open }, (_, index) => index + 1).find((place) => !gems.has(place)) ?? 0; };

const put = (data: Value | undefined, news: Readonly<Record<number, Value | undefined>>): Dict => Object.fromEntries(Object.entries({ ...dict(data), ...news }).filter((entry): entry is [string, Value] => entry[1] !== undefined));
const withBag = (self: Dict, news: Readonly<Record<number, Value | undefined>>): Dict => { const bag = dict(self.soulBagData); return { soulBagData: { ...bag, data: put(bag.data, news) } }; };
const withRing = (pet: Pet, news: Readonly<Record<number, Value | undefined>>): Dict => { const info = dict(pet.soulInfo); return { soulInfo: { ...info, data: put(info.data, news) } }; };
/** Both sides after a gem went from the bag to a pet or back. What lay on the other place comes the other way. */
export function swapped(self: Dict, pet: Pet, inBag: number, onPet: number): { readonly self: Dict; readonly pet: Dict } {
  const [ours, theirs] = [dict(dict(self.soulBagData).data)[inBag], dict(dict(pet.soulInfo).data)[onPet]];
  return { self: withBag(self, { [inBag]: theirs }), pet: withRing(pet, { [onPet]: ours }) };
}

export async function move(session: Session, pet: Pet, inBag: number, onPet: number, toPet: boolean): Promise<void> {
  const places = [inBag, onPet + PET_PLACES];
  const { f } = await session.askFor("onUpdateSoulSlot", "moveSoul", ...(toPet ? places : places.reverse()), idOf(pet));
  if (Number(f) !== 1) throw new Error("Chưa chuyển được Mệnh Hồn này.");
  const news = swapped(session.self, session.pets.get(idOf(pet)) ?? pet, inBag, onPet);
  session.learnSouls(news.self);
  session.keepPet(idOf(pet), news.pet);
}
export async function levelUp(session: Session, place: number, pet?: Pet): Promise<void> {
  const { soulData, soulExp } = await session.askFor("onSoulLevelUp", "soulLevelUp", pet ? place + PET_PLACES : place, ...(pet ? [idOf(pet)] : []));
  session.learnSouls({ ...(pet ? {} : withBag(session.self, { [place]: soulData })), soulExp: soulExp ?? 0 });
  if (pet) session.keepPet(idOf(pet), withRing(session.pets.get(idOf(pet)) ?? pet, { [place]: soulData }));
}
/** Pours a share, up to 1, of what the gem can take. */
export async function pour(session: Session, place: number, share: number): Promise<void> {
  const { soulData, soulExp } = await session.askFor("onPutInToExp", "putInToExp", place, share);
  session.learnSouls({ ...withBag(session.self, { [place]: soulData }), soulExp: soulExp ?? 0 });
}
export async function lock(session: Session, place: number): Promise<void> {
  const answer = await session.askFor("onLockSoul", "lockSoul", place);
  session.learnSouls(withBag(session.self, { [place]: { ...dict(dict(dict(session.self.soulBagData).data)[place]), lock: answer.lock ?? false } }));
}
const without = (session: Session, places: readonly number[], { soulExp, chip }: Dict): void =>
  session.learnSouls({ ...withBag(session.self, Object.fromEntries(places.map((place) => [place, undefined]))), soulExp: soulExp ?? 0, soulChip: chip ?? 0 });
export async function dissolve(session: Session, place: number): Promise<void> { without(session, [place], await session.askFor("onTransformExp", "transformExp", place, false)); }
/** Dissolves every gem that is not locked, up to a colour, and says how many went. */
export async function dissolveAll(session: Session, upTo: number): Promise<number> {
  const answer = await session.askFor("onTransAllExp", "transformExp", upTo, true);
  const places = Object.keys(dict(answer.data)).map(Number);
  without(session, places, answer);
  return places.length;
}
export async function openBagPlace(session: Session): Promise<void> {
  const { index } = await session.askFor("onOpenBag", "openBag");
  session.learnSouls({ soulBagData: { ...dict(session.self.soulBagData), open: index ?? 0 }, gold: numberOf(session.self, "gold") - OPEN_BAG_GOLD });
}
export async function openRingPlace(session: Session, pet: Pet): Promise<void> {
  const { soulExp, openNum2 } = await session.ask("openPetSoulBag", idOf(pet));
  if (openNum2 === undefined) throw new Error("Chưa mở được ô này.");
  session.learnSouls({ soulExp: soulExp ?? 0 });
  session.keepPet(idOf(pet), { soulInfo: { ...dict((session.pets.get(idOf(pet)) ?? pet).soulInfo), openNum2 } });
}
