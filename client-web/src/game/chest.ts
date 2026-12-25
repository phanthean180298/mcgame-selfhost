/** The rules of the chest: five pages of thirty places, and the book that opens the next page. */
import type { Dict } from "./battle.ts";
import { Places } from "./items.ts";

export const CHEST_PAGES = 5;
export const CHEST_BOOK = 324;
const PAGE_SIZE = 30;

export const chestPages = (self: Dict): number => Math.min(CHEST_PAGES, Math.max(1, Number(self.bankSlotNum ?? 1) || 1));
export const chestPlaces = (page: number): readonly number[] => Array.from({ length: PAGE_SIZE }, (_, index) => Places.chest[0] + page * PAGE_SIZE + index);
