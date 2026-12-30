/** "Sách Tiến Hóa" (PetHandbook of the original): 92 pets in ten kinds. An entry opens when it is filled with natural energy or, for VIP, with gold. What is open makes the pet in the fight stronger; the server counts that, this only tells it. */
import { dict, type Dict } from "./battle.ts";
import type { Session } from "./session.ts";

export interface BookEntry {
  readonly id: number;
  readonly kind: number;
  readonly name: string;
  /** The kind of pet, which the evolution window asks for. */
  readonly pet: number;
  /** The energy it takes to open. */
  readonly need: number;
  /** What the open entry gives, and whether it is in percent. */
  readonly gives?: readonly [stat: number, value: number, isPercent: boolean];
  readonly evolves: boolean;
  readonly skills: readonly number[];
  readonly map: string;
  readonly about: string;
  readonly level: number;
  readonly sign: number;
  readonly rank: number;
  readonly element: number;
  /** How hard it is to catch, 0 for never. */
  readonly catching: number;
  readonly look: string;
  readonly colour: number;
  readonly icon: string;
  /** Strength, agility, stamina, intelligence and energy, as in TALENTS. */
  readonly talents: readonly number[];
  readonly hidden: readonly number[];
}
export interface BookData { readonly entries: readonly BookEntry[]; readonly paper: string; readonly stamps: readonly [closed: string, open: string]; readonly guide: string }

export const BOOK_KINDS = ["Hệ người", "Hệ dã thú", "Hệ thực vật", "Hệ máy", "Hệ ác ma", "Hệ long", "BOSS", "Hệ Đặc Biệt", "Thần Thú", "Thần Thú II"] as const;
export const TALENTS = ["Lực", "Xảo", "Nhẫn", "Trí", "Thần"] as const;
export const HIDDEN = ["Bạo kích", "Liên kích", "Phản kích", "Chính xác", "Né tránh"] as const;
const STATS: Readonly<Record<number, string>> = {
  1: "Hp", 4: "Công vlý", 5: "Công mpháp", 6: "Phòng vlý", 7: "Phòng mpháp", 10: "Phản kích", 11: "Tốc", 12: "Liên kích", 13: "Bạo", 20: "Kháng độc", 31: "Kháng bạo", 32: "Buff Ch.xác", 58: "Kháng Debuff", 59: "Miễn giảm vlý", 60: "Miễn giảm mpháp",
};
/** What a whole kind gives (PET_SERIE_PROP). The two kinds of divine pets give nothing more. The server has the same numbers in pet_growth.go. */
export const KIND_GIVES: Readonly<Record<number, readonly (readonly [stat: number, value: number])[]>> = {
  1: [[5, 480], [13, 1], [11, 240]], 2: [[13, 1], [4, 600], [11, 240]], 3: [[32, 1], [5, 480], [1, 2400]], 4: [[11, 240], [1, 2400], [58, 1]],
  5: [[58, 1], [1, 2400], [11, 240]], 6: [[58, 1], [32, 1], [1, 2400]], 7: [[13, 2], [5, 480], [4, 600]], 8: [[32, 2], [5, 480], [4, 600]],
};
const [GOLD_RATE, LOW, HIGH] = [5, 0.8, 1.2] as const;

export const statOf = (stat: number): string => STATS[stat] ?? "";
export const filledOf = (book: Dict, { id }: BookEntry): number => Number(dict(book[id]).activedNum) || 0;
export const isActive = (book: Dict, { id }: BookEntry): boolean => dict(book[id]).actived === true;
export const inKind = ({ entries }: BookData, kind: number): readonly BookEntry[] => entries.filter((entry) => entry.kind === kind);
export const progressOf = (book: Dict, entries: readonly BookEntry[]): readonly [active: number, all: number] => [entries.filter((entry) => isActive(book, entry)).length, entries.length];
/** Five energy for one gold, and the last gold counts whole. */
export const goldFor = (book: Dict, entry: BookEntry): number => Math.ceil(Math.max(0, entry.need - filledOf(book, entry)) / GOLD_RATE);
export const talentRange = (talent: number): readonly [least: number, most: number] => [Math.round(talent * LOW), Math.round(talent * HIGH)];
export const givesWords = ([stat, value, isPercent]: NonNullable<BookEntry["gives"]>): string => `${statOf(stat)} +${value}${isPercent ? "%" : ""}`;
export const kindWords = (kind: number): string => ["kích hoạt toàn bộ pet", ...(KIND_GIVES[kind] ?? []).map(([stat, value]) => `${statOf(stat)} +${value}`)].join(" ");
/** Everything the open entries and the full kinds give together, by the number of the stat. */
export function totalsOf(book: Dict, data: BookData): readonly (readonly [stat: number, value: number])[] {
  const given = [
    ...data.entries.flatMap((entry) => (entry.gives && isActive(book, entry) ? [[entry.gives[0], entry.gives[1]] as const] : [])),
    ...BOOK_KINDS.flatMap((_, index) => { const [active, all] = progressOf(book, inKind(data, index + 1)); return all > 0 && active === all ? KIND_GIVES[index + 1] ?? [] : []; }),
  ];
  const sums = given.reduce<Readonly<Record<number, number>>>((all, [stat, value]) => ({ ...all, [stat]: (all[stat] ?? 0) + value }), {});
  return Object.entries(sums).map(([stat, value]) => [Number(stat), value] as const);
}
export const mayEvolve = (book: Dict, { entries }: BookData): boolean => entries.some((entry) => entry.evolves && isActive(book, entry));

/** A refusal comes only as this note. */
const NOTE = "onMidNote";
export async function fillEntry(session: Session, { id }: BookEntry, num: number): Promise<void> { await session.askUnless(NOTE, "activePet", { num, pid: id }); }
/** The server counts the price itself. */
export async function buyEntry(session: Session, { id }: BookEntry, num: number): Promise<void> { await session.askUnless(NOTE, "activePetGold", { num, pid: id, moneyType: "gold" }); }
