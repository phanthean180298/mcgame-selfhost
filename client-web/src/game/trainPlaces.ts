/** The places for pets on a page of the training window, as the bag beside it sees them. */
import { idOf, type Pet } from "./pets.ts";

export interface PetTaker { readonly isFull: boolean; readonly pets: () => readonly Pet[]; readonly none: string; readonly put: (id: number) => void }
/** Empty places come first. A window with one place changes its pet; with several only an empty one takes a pet, or a press would throw the others out. */
export function takerOf(places: readonly PetTaker[], pet: Pet): PetTaker | undefined {
  const fits = (place: PetTaker): boolean => place.pets().some((one) => idOf(one) === idOf(pet));
  return places.find((place) => !place.isFull && fits(place)) ?? (places.length === 1 ? places.find(fits) : undefined);
}
