/** Evolution: a pet whose entry in the handbook is open becomes a greater one, once. The server decides; this finds which pets may. */
import { dict, type Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import { idOf, looksOf, type Pet, type Pets } from "./pets.ts";
import type { Session } from "./session.ts";

export interface Evolution {
  /** The entry of the handbook that has to be open. */
  readonly entry: number;
  readonly to: number;
  readonly looks: Readonly<Record<string, string>>;
  /** Every talent before, and with all feathers after. */
  readonly talents: readonly (readonly [before: number, after: number])[];
}
export interface EvolutionData { readonly pets: Readonly<Record<string, Evolution>>; readonly pictures: readonly string[] }
/** In the order of the original window. */
export const TALENT_NAMES = ["Lực", "Nhẫn", "Xảo", "Trí", "Thần"] as const;
export const LEAST_LEVEL = 120;

const kindOf = (pet: Pet): number => numberOf(pet, "tid") || numberOf(looksOf(pet), "id");
export const evolutionOf = (pet: Pet, { pets }: EvolutionData): Evolution | undefined => pets[kindOf(pet)];
export const hasEvolved = (pet: Pet): boolean => numberOf(dict(pet.envoInfo), "envo") > 0;
const isOpen = (handbook: Dict, entry: number): boolean => dict(handbook[entry]).actived === true;
/** The pets that may evolve now, the strongest first. */
export function evolvingPets(all: Pets, handbook: Dict, data: EvolutionData): readonly Pet[] {
  const worth = (pet: Pet): number => Number(pet.growRate ?? 0) || 0;
  return [...all.values()].filter((pet) => { const found = evolutionOf(pet, data); return found !== undefined && !hasEvolved(pet) && isOpen(handbook, found.entry); })
    .sort((one, two) => kindOf(two) - kindOf(one) || worth(two) - worth(one));
}
/** What changes on a pet: its kind and its looks. The numbers come with a call of their own. */
export const evolved = (pet: Pet, answer: Dict, { looks }: Evolution): Dict => ({ tid: answer.tid ?? null, envoInfo: answer.envo ?? null, creatureData: { ...looksOf(pet), ...looks } });

export async function evolve(session: Session, pet: Pet, evolution: Evolution): Promise<void> {
  const answer = await session.ask("toPetEnvolution", idOf(pet));
  if (numberOf(answer, "pid") !== idOf(pet)) throw new Error("Chưa tiến hóa được pet này.");
  session.keepPet(idOf(pet), evolved(session.pets.get(idOf(pet)) ?? pet, answer, evolution));
}
