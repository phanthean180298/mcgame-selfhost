/** Raising one thing again and again within a sum of gold. The server keeps the sum and does every try; this only asks for one part after the other, so nothing is spent once the asking ends. */
import { dict, type Dict } from "./battle.ts";
import type { Session } from "./session.ts";
import type { Value } from "../net/channel.ts";

export type RiseKind = "awaken" | "contract" | "feather" | "prayer" | "seal" | "talent" | "fairy" | "spirit" | "soul" | "medal" | "guard" | "vessel" | "heart";
export interface Rise { readonly kind: RiseKind; readonly target: number; readonly extra?: number }
export interface RiseLook { readonly level: number; readonly most: number; readonly price: number; readonly purse: number; readonly refusal: string }
export interface Report { readonly spent: number; readonly start: number; readonly level: number; readonly tries: number; readonly reason: string; readonly words: string; readonly news: Dict }
type Asks = Pick<Session, "askPlain" | "sendOnly">;

/** The server takes five calls a second. */
const BETWEEN = 250;
export const MOST_GOLD = 1e12;
/** These two pay from the purse the player chose in the bag: gold or bound gold. */
const CHOSEN_PURSE: readonly RiseKind[] = ["contract", "feather"];
export const paysChosen = (kind: RiseKind): boolean => CHOSEN_PURSE.includes(kind);

export async function lookAt(session: Asks, { kind, target, extra = 0 }: Rise): Promise<RiseLook> {
  const answer = dict(await session.askPlain("autoRiseLook", kind, target, extra));
  const [level, most, price, purse] = [answer.level, answer.most, answer.price, answer.purse].map((one) => Number(one) || 0) as [number, number, number, number];
  return { level, most, price, purse, refusal: answer.ok === true ? "" : String(answer.words || "Chưa thăng được.") };
}
function reportOf(value: Value): Report {
  const answer = dict(value);
  if (answer.ok !== true) throw new Error(String(answer.words || "Chưa thăng được."));
  const [spent, start, level, tries] = [answer.spent, answer.start, answer.level, answer.tries].map((one) => Number(one) || 0) as [number, number, number, number];
  return { spent, start, level, tries, reason: String(answer.reason ?? ""), words: String(answer.words ?? ""), news: dict(answer.news) };
}
const pause = (): Promise<void> => new Promise((done) => { setTimeout(done, BETWEEN); });

/** Goes on until the server says why it ended, or until the player wants no more. A lost answer also ends it. */
export async function rise(session: Asks, { kind, target, extra = 0 }: Rise, gold: number, stop: number, told: (report: Report) => void, wantsMore: () => boolean): Promise<Report> {
  try {
    let report = reportOf(await session.askPlain("autoRiseStart", kind, target, extra, gold, stop));
    told(report);
    while (!report.reason) {
      await pause();
      report = reportOf(await session.askPlain(wantsMore() ? "autoRiseNext" : "autoRiseStop"));
      told(report);
    }
    return report;
  } catch (error) {
    session.sendOnly("autoRiseStop");
    throw error;
  }
}

const REASONS: Readonly<Record<string, string>> = { target: "Đã tới cấp bạn chọn.", max: "Đã đạt cấp cao nhất.", budget: "Số vàng còn lại không đủ cho lần tiếp theo.", gold: "Không đủ vàng trong túi.", stopped: "Bạn đã dừng." };
export const reasonWords = ({ reason, words }: Report): string => words || (REASONS[reason] ?? "");
