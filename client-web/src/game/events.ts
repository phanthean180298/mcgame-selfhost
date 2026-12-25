/** The event buttons the server turns on, in its order. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

export interface EventState { readonly id: number; readonly type: number; readonly flag: Value | undefined; readonly order: number }
const BY_LEVEL = 2;
const BY_EXTRA_EXP = 4;

export const eventsOf = (list: Value | undefined): readonly EventState[] =>
  listOf(list).map(dict).map(({ id, type, flag, sortType }) => ({ id: Number(id), type: Number(type ?? 0), flag, order: Number(sortType ?? id) }));

/** Replaces one state and keeps the rest. */
export const withEvent = (all: readonly EventState[], one: EventState): readonly EventState[] => [...all.filter(({ id }) => id !== one.id), one];

export function shownEvents(all: readonly EventState[], level: number, extraExp: number): readonly number[] {
  const open = ({ type, flag }: EventState): boolean => (type === BY_LEVEL ? level >= Number(flag) : type === BY_EXTRA_EXP ? extraExp > 0 : Boolean(flag));
  return all.filter(open).sort((one, two) => one.order - two.order || one.id - two.id).map(({ id }) => id);
}
/** The first button shown on a page. As in the original, a page moves by one row. */
export function pageStart(page: number, count: number, columns: number, rows: number): { readonly page: number; readonly pages: number; readonly start: number } {
  const pages = Math.max(1, Math.ceil(count / columns) - rows + 1);
  const kept = Math.min(Math.max(page, 0), pages - 1);
  return { page: kept, pages, start: kept * columns };
}
