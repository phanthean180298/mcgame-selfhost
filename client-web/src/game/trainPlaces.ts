/** The pages of the training window and what each of them takes, as the bag beside it sees them. */
import { numberOf } from "./hero.ts";
import { growthOf, isDivine, Pill, type PillKind } from "./petTraining.ts";
import { idOf, type Pet } from "./pets.ts";

export const PAGES = ["Cường Hóa", "Dung Hợp", "Tẩy Luyện", "Phục Sinh", "Tẩy Điểm", "Kỹ Năng", "Ảo Hóa", "Nguyên Tố"] as const;
export type TrainPage = (typeof PAGES)[number];
/** The pills of every page. The page for skills takes books, which are no pills. */
export const PILLS_OF: Readonly<Record<TrainPage, readonly PillKind[]>> = {
  "Cường Hóa": [Pill.star, Pill.clear, Pill.blessing], "Dung Hợp": [], "Tẩy Luyện": [Pill.aptitude], "Phục Sinh": [Pill.growth],
  "Tẩy Điểm": [Pill.points], "Kỹ Năng": [], "Ảo Hóa": [Pill.lucky], "Nguyên Tố": [],
};
/** The pets of the bag: the same kind together, the best first. Only divine ones can take their points back. */
export const petsOn = (page: TrainPage, pets: readonly Pet[]): readonly Pet[] =>
  pets.filter((pet) => page !== "Tẩy Điểm" || isDivine(pet)).sort((one, two) => numberOf(two, "tid") - numberOf(one, "tid") || growthOf(two) - growthOf(one));

export interface PetTaker { readonly isFull: boolean; readonly pets: () => readonly Pet[]; readonly none: string; readonly put: (id: number) => void }
/** Empty places come first. A window with one place changes its pet; with several only an empty one takes a pet, or a press would throw the others out. */
export function takerOf(places: readonly PetTaker[], pet: Pet): PetTaker | undefined {
  const fits = (place: PetTaker): boolean => place.pets().some((one) => idOf(one) === idOf(pet));
  return places.find((place) => !place.isFull && fits(place)) ?? (places.length === 1 ? places.find(fits) : undefined);
}
