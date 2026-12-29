/** The star map: twelve palaces on twelve levels, the marks of every fight, and the automatic run. */
import { dict, type Dict } from "./battle.ts";
import type { Value } from "../net/channel.ts";
import type { Session } from "./session.ts";
import type { Stars } from "./stars.ts";

export const LEVELS = 12;
export const TITLE_COST = 450;
/** The state of a character that wears such a title. */
export const TITLE_STATE = 2481;
export const MOST_FIGHTS = 10;
const FREE_FIGHTS = 5;
const TITLE = 211;
export const TITLE_FIRST = ["Ngang Ngược", "Thần bí", "Tinh Nghịch", "Khờ Khạo", "Phong Lưu", "Mơ Mộng", "Hào Phóng", "Nhí Nhảnh", "Lãng Mạn", "Gian Ác", "Ngốc Nghếch", "Đa Tình"] as const;
export const TITLE_MIDDLE = ["quá", "rất", "cực"] as const;

export interface StarMap { /** Marks by level, then by palace. */ readonly marks: Readonly<Record<string, Dict>>; readonly most: number; readonly used: number }
export function mapOf(answer: Dict): StarMap {
  const { d, s } = answer;
  const { smax, snum } = dict(s);
  return { marks: Object.fromEntries(Object.entries(dict(d)).map(([level, all]) => [level, dict(all)])), most: Number(smax ?? FREE_FIGHTS), used: Number(snum ?? 0) };
}
/** The server tells only what changed. */
export const withStatus = (map: StarMap, news: Value | undefined): StarMap => {
  const { smax, snum } = dict(news);
  return { ...map, most: Number(smax ?? map.most), used: Number(snum ?? map.used) };
};
export const markOf = ({ marks }: StarMap, level: number, palace: number): number => Number(marks[level]?.[palace] ?? 0) || 0;
export const wonOn = (map: StarMap, level: number): number => Array.from({ length: 12 }, (_, index) => markOf(map, level, index + 1)).filter((mark) => mark > 0).length;
export const lightsOf = (mark: number): number => (mark > 90 ? 5 : mark > 80 ? 4 : mark > 60 ? 3 : mark > 30 ? 2 : mark > 0 ? 1 : 0);
/** A palace opens with its star. A star that is being raised counts as raised already. */
export const isOpen = (stars: Stars, palace: number, level: number): boolean => { const star = stars[palace - 1]; return star !== undefined && star.level + (star.ends > 0 ? 1 : 0) >= level; };
/** The gold of one more fight today, or nothing when there are no more. */
export const priceOfMore = (most: number): number | undefined => (most >= MOST_FIGHTS ? undefined : (most - FREE_FIGHTS + 1) * 10);

/** How much of the sign of a level is gold by the palaces won there. The rest of it is grey. */
const SHARES = [0, 0.2, 0.28, 0.38, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.9, 1] as const;
export const shareOf = (won: number): number => SHARES[won] ?? 0;

/** The words for oneself, and those for someone of the group. */
const REFUSED: Readonly<Record<number, readonly [own: string, other: string]>> = {
  [-2]: ["Không đủ điều kiện khiêu chiến", " trong nhóm chưa đủ điều kiện khiêu chiến"],
  [-3]: ["Chưa khiêu chiến cấp trước đó", " trong nhóm chưa khiêu chiến cấp trước đó"],
  [-5]: ["Số lần khiêu chiến đã hết", " đã hết số lần khiêu chiến"],
};
export function refusalOf(code: number, who: string): string {
  const words = REFUSED[code];
  if (!words) return "Chưa vào trận được.";
  return who ? `${who}${words[1]}` : words[0];
}

export interface Report { readonly palace: number; readonly level: number; readonly mark: number; readonly seconds: number; readonly deaths: number }
/** What a fight in a palace says at its end. Other fights say nothing of this. */
export function reportOf(rewards: Value | undefined): Report | undefined {
  const { id, level, score, time, die } = dict(rewards);
  return id === undefined || score === undefined ? undefined : { palace: Number(id), level: Number(level), mark: Number(score), seconds: Math.round(Number(time ?? 0) / 1000), deaths: Number(die ?? 0) };
}
export const praiseOf = (mark: number): string => (mark > 90 ? "Nhân tài hiếm có！" : mark > 80 ? "Quá giỏi！" : mark > 60 ? "Giỏi lắm！" : mark > 30 ? "Cũng tạm được！" : "Quá tệ！");

export interface Run { readonly task: number; readonly name: string; readonly fights: number; readonly fightSeconds: number; readonly left: number; /** Seconds that already ran, or 0 while it waits. */ readonly ran: number; readonly room: number; readonly exp: number }
export function runOf(news: Dict): Run {
  const number = (key: string): number => Number(news[key] ?? 0) || 0;
  return { task: number("id") || number("taskId"), name: String(news.taskName ?? ""), fights: number("battleCount"), fightSeconds: number("time") / 1000, left: Math.max(0, number("smax") - number("snum")), ran: number("st") / 1000, room: number("needBagNum"), exp: number("exp") };
}
/** The original asks half a gold for every minute that is left. */
export const goldFor = (seconds: number): number => Math.max(1, Math.ceil(seconds / 60 / 2));
/** The time as the original writes it: hours only when there are some. */
export function timeLeft(seconds: number): string {
  const left = Math.max(0, Math.ceil(seconds));
  const two = (value: number): string => String(Math.floor(value)).padStart(2, "0");
  const hours = Math.floor(left / 3600);
  return `${hours > 0 ? `${hours}:` : ""}${two((left % 3600) / 60)}:${two(left % 60)}`;
}

export const readMap = async (session: Session): Promise<StarMap> => mapOf(await session.ask("getWarMap"));
export async function fightIn(session: Session, palace: number, level: number): Promise<void> {
  const { c, d } = await session.ask("clickWarMap", palace, level);
  if (Number(c) !== 1) throw new Error(refusalOf(Number(c), String(dict(d).name ?? "")));
}
export const buyFight = (session: Session, most: number): Promise<Dict> => session.askFor("updateWarMapStatus", "addWarMapTime", most);
const PALACE_RUN = 3;
export const openRun = async (session: Session, palace: number, level: number): Promise<Run> => runOf(await session.askFor("initTaskSweepPanel", "initTaskSweepPanelByClient", 0, level, palace, PALACE_RUN));
export const startRun = (session: Session, task: number, fights: number): Promise<Dict> => session.ask("taskSweepSure", task, false, fights, 1);
export const endRun = (session: Session, task: number): Promise<Dict> => session.askFor("onEndBattle", "taskSweepEnd", task);
export const stopRun = (session: Session, task: number): Promise<Dict> => session.askFor("onTaskSweepCancel", "taskSweepCancel", task);
export const payRun = (session: Session, task: number, fights: number): Promise<Dict> => session.askFor("onEndBattle", "taskFinishByGold", task, 1, fights);
export const setStarTitle = (session: Session, first: number, middle: number, palace: number): Promise<Dict> => session.ask("setCustomTitle", TITLE, first, middle, palace);
