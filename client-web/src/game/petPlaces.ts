/** What it takes to open the pet places up to one of them. */

export interface PlaceNumbers { readonly open: number; readonly most: number; readonly books: number; readonly price: number }
export interface PlaceCost { readonly from: number; readonly to: number; readonly count: number; readonly books: number; readonly missing: number; readonly gold: number }

/** Places count from 1. The books in the bag go first, each missing one costs gold. Nothing to open: the count is 0. */
export function costOfPlaces({ open, most, books, price }: PlaceNumbers, place: number): PlaceCost {
  const to = place > most ? open : Math.max(open, place);
  const count = to - open;
  const used = Math.min(count, books);
  return { from: open, to, count, books: used, missing: count - used, gold: (count - used) * price };
}
