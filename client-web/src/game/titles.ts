/** Titles: which one somebody wears under the name, and the two lists of the window "Danh hiệu". */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

/** The words of a title with its colour and the signs around it. */
export interface Title { readonly name: string; readonly words: string; readonly state: number; readonly kind: number; readonly color: string; readonly before: string; readonly after: string }
export type Titles = Readonly<Record<string, Title>>;
/** The lasting title stands over the name, the one with an end under it. Some have words of their own. */
export interface WornTitles { readonly lasting: number; readonly timed: number; readonly own?: string }
export const TitleKind = { lasting: 1, timed: 2, vip: 3 } as const;
const NONE = -1;

export const idsOf = (list: Value | undefined): readonly number[] => String(list ?? "").split("|").map(Number).filter((id) => id > 0);
export function wornOf(value: Value | undefined): WornTitles | undefined {
  const { t, actT, actTN } = dict(value);
  const [lasting, timed] = [Math.max(Number(t) || 0, 0), Math.max(Number(actT) || 0, 0)];
  return lasting || timed ? { lasting, timed, ...(actTN ? { own: String(actTN) } : {}) } : undefined;
}
export const lineOf = (title: Title | undefined, own?: string): string => (title ? `${title.before}${own || title.name}${title.after}` : "");
export async function listTitles(session: Session): Promise<{ readonly lasting: readonly number[]; readonly timed: readonly number[] }> {
  const { ct, cts } = await session.ask("gtl");
  return { lasting: idsOf(ct), timed: idsOf(cts) };
}
/** The server answers with the title that is worn now. Without a number nothing is worn. */
export async function wearTitle(session: Session, kind: number, id: number = NONE): Promise<boolean> {
  const { f, t } = await session.ask(kind === TitleKind.timed ? "setActTitle" : "setTitle", id);
  if (f !== true) return false;
  session.learnTitle(kind, Math.max(Number(t) || 0, 0));
  return true;
}
