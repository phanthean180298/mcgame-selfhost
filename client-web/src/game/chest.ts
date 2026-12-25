/** The rules of the chest: twenty pages of thirty places (the original had five), and the book that opens the next page. */
import type { Dict } from "./battle.ts";
import { Places, placesOf } from "./items.ts";

export const CHEST_PAGES = 20;
export const CHEST_BOOK = 324;
const PAGE_SIZE = 30;
const ALL = placesOf(Places.chest);

export const chestPages = (self: Dict): number => Math.min(CHEST_PAGES, Math.max(1, Number(self.bankSlotNum ?? 1) || 1));
export const chestPlaces = (page: number): readonly number[] => ALL.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
