/** The magic manor: minerals grow on up to sixteen plots, friends may take a tenth, and everything goes into a store of its own first. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";

export interface Mineral { readonly id: number; readonly name: string; readonly portrait: string; readonly picture: string; readonly hue: number; readonly price: number; readonly energy: number; readonly minutes: number; readonly count: number; readonly item: number; readonly product: string }
export interface FarmData { readonly minerals: readonly Mineral[] }

export const PLOTS = 16;
export const LEAST_LEVEL = 20;
/** Taking from a friend costs this much strength. */
export const TAKE_COST = 10;
/** Up to which experience a level reaches, what the next one costs, and how many plots the level allows. All numbers are those of the original. */
const LEVELS = [
  { exp: 60, price: 400_000, plots: 4 }, { exp: 240, price: 2_600_000, plots: 6 }, { exp: 640, price: 11_000_000, plots: 8 },
  { exp: 1920, price: 42_000_000, plots: 12 }, { exp: 1921, price: 42_000_000, plots: 16 },
] as const;
/** What the next plot costs, by how many there are. */
const PLOT_PRICES = [0, 0, 30_000, 60_000, 120_000, 210_000, 330_000, 480_000, 660_000, 960_000, 1_380_000, 1_920_000, 2_620_000, 3_480_000, 4_500_000, 5_680_000] as const;

export interface Growth { readonly mineral: number; readonly count: number; readonly most: number; readonly time: number; readonly rests: boolean }
export interface Farm { readonly owner: string; readonly name: string; readonly level: number; readonly exp: number; readonly plots: number; readonly growths: ReadonlyMap<number, Growth>; readonly face: string }
export type PlotState = "closed" | "next" | "open" | "ready" | "rests";

export function farmOf(value: Value | undefined): Farm {
  const { farm, mine, lv, icon } = dict(value);
  const { cid, name, exp, farmNum } = dict(farm);
  const growths = Object.entries(dict(mine)).map(([place, one]): readonly [number, Growth] => {
    const { id, num, maxNum, time, havestFlag } = dict(one);
    return [Number(place), { mineral: Number(id), count: Number(num), most: Number(maxNum), time: Number(time), rests: havestFlag === true }];
  });
  return { owner: String(cid ?? ""), name: String(name ?? ""), level: Number(lv ?? 0), exp: Number(exp ?? 0), plots: Number(farmNum ?? 0), growths: new Map(growths), face: String(icon ?? "") };
}
/** Ground that rests after a harvest is free again when its time is over. */
export function stateOf({ plots, growths }: Farm, place: number, now: number): PlotState {
  if (place > plots) return place === plots + 1 ? "next" : "closed";
  const growth = growths.get(place);
  if (!growth || (growth.rests && now >= growth.time)) return "open";
  return growth.rests ? "rests" : "ready";
}
const places = Array.from({ length: PLOTS }, (_, index) => index + 1);
export const readyPlots = (farm: Farm, now: number): readonly number[] => places.filter((place) => stateOf(farm, place, now) === "ready");

export interface Standing { readonly level: number; readonly most: number; readonly plots: number; readonly price: number | undefined }
/** The price of the next level is there only when enough experience is. */
export function standingOf(exp: number): Standing {
  const found = LEVELS.findIndex((level) => exp <= level.exp);
  const at = found < 0 ? LEVELS.length - 1 : found;
  const { exp: most, price, plots } = LEVELS[at]!;
  return { level: at + 1, most, plots, price: exp >= most && at < LEVELS.length - 1 ? price : undefined };
}
/** What one more plot costs, or nothing when the manor must grow first. */
export const plotPrice = ({ plots, exp }: Farm): number | undefined => (plots < standingOf(exp).plots ? PLOT_PRICES[plots] : undefined);

const grown = (farm: Farm, place: number, growth?: Growth): Farm =>
  ({ ...farm, growths: new Map([...farm.growths].filter(([other]) => other !== place).concat(growth ? [[place, growth]] : [])) });
const read = async (session: Session, owner: string): Promise<Farm> => farmOf(await session.ask("getFarmByCid", Number(owner)));
export const readFarm = async (session: Session, owner: string): Promise<Farm> => {
  const farm = await read(session, owner);
  if (!farm.owner) throw new Error("Chưa vào được trang viên này.");
  return farm;
};
export async function plant(session: Session, farm: Farm, place: number, { id, count }: Mineral): Promise<Farm> {
  const { f, exp, time } = await session.askFor("onAddMineral", "addMineral", place, id);
  if (f !== true) throw new Error("Đất đang trong thời gian chờ, chưa thể trồng.");
  return { ...grown(farm, place, { mineral: id, count, most: count, time: Number(time), rests: false }), exp: Number(exp) };
}
export async function harvest(session: Session, farm: Farm, place: number): Promise<Farm> {
  const { f, coldTime } = await session.askFor("onHarvestMine", "harvestMine", place);
  if (f !== true) throw new Error("Ô đất này chưa thu hoạch được.");
  const growth = farm.growths.get(place);
  return grown(farm, place, growth && { ...growth, rests: true, time: Number(coldTime) });
}
export async function clear(session: Session, farm: Farm, place: number): Promise<Farm> {
  await session.askFor("onDelMineral", "delMinearl", place);
  return grown(farm, place);
}
export async function addPlot(session: Session, farm: Farm): Promise<Farm> {
  const { f, num } = await session.askFor("onAddFarmNum", "addFarmNum", farm.plots + 1);
  if (f !== true) throw new Error("Chưa mở được ô đất này.");
  return { ...farm, plots: Number(num) };
}
export async function raise(session: Session, farm: Farm): Promise<Farm> {
  const { f, exp } = await session.askFor("onFarmLvUp", "farmLvUp");
  if (f !== true) throw new Error("Chưa thăng cấp được trang viên.");
  return { ...farm, exp: Number(exp) };
}
export interface Raid { readonly time: number; readonly result: number; readonly isGuest: boolean; readonly name: string; readonly item: number; readonly count: number; /** The number of the fight, when there was one. */ readonly fight: string }
const WON = 1;
const LOST = 2;
export const raidOf = (value: Value): Raid => {
  const { logTime, result, guest, name, id, num, bid, noreplay } = dict(value);
  return { time: Number(logTime), result: Number(result), isGuest: guest === true, name: String(name ?? ""), item: Number(id ?? 0), count: Number(num ?? 0), fight: Number(bid) > 0 && !noreplay ? String(bid) : "" };
};
/** The words of the original for a visit: of somebody here, or of the player somewhere else. */
export function raidWords({ result, isGuest, name, count }: Raid, item: string): string {
  if (result === WON) return isGuest ? `Bị ${name} đánh bại, mất ${count} ${item}.` : `Khiêu chiến thành công ${name}, nhận ${count} ${item}.`;
  if (result === LOST) return isGuest ? `Bạn đã đánh bại ${name}, bảo vệ thành công tài nguyên.` : `Khiêu chiến ${name} thất bại.`;
  return isGuest ? `${name} khiêu chiến bạn.` : `Bạn khiêu chiến ${name}.`;
}
/** Takes from a friend. The friend's plot loses what was taken. */
export async function take(session: Session, farm: Farm, place: number): Promise<readonly [Farm, Raid]> {
  const raid = raidOf(await session.askFor("onSteelMine", "steelMine", Number(farm.owner), place));
  const growth = farm.growths.get(place);
  const rest = (growth?.count ?? 0) - raid.count;
  return [raid.count > 0 && growth ? grown(farm, place, rest > 0 ? { ...growth, count: rest } : undefined) : farm, raid];
}
export async function readRaids(session: Session): Promise<readonly Raid[]> {
  return listOf(await session.ask("getFarmLog")).map(raidOf).sort((one, two) => one.time - two.time);
}
/** The fights a player kept, with their time and name. */
export interface Replay { readonly id: string; readonly words: string }
export async function readReplays(session: Session): Promise<readonly Replay[]> {
  return listOf(await session.ask("getReplayList")).map(dict).map(({ battleId, timestamp, name }) => ({ id: String(battleId ?? ""), words: `${String(timestamp ?? "").slice(0, 16)}: ${String(name ?? "")}` }))
    .sort((one, two) => one.words.localeCompare(two.words));
}
/** What a mineral brings, in the words of the original. */
export const yieldWords = ({ count, product }: Mineral): string => `Sau khi nuôi trồng ở trang viên sẽ nhận ${count} ${product}`;
/** What the manor writes down after planting: experience, or that it has enough. */
export const gainWords = (before: number, after: number): string => (after > before ? `Tăng ${after - before} điểm kinh nghiệm trang viên` : "Đã đủ kinh nghiệm trang viên");
export interface Friend { readonly id: string; readonly name: string; readonly level: number; readonly canTake: boolean }
export async function readFriends(session: Session): Promise<readonly Friend[]> {
  return Object.entries(await session.ask("getFriendFarm")).map(([id, one]) => ({ id, name: String(dict(dict(one).farm).name ?? ""), level: Number(dict(one).lv ?? 0), canTake: dict(one).st === true })).sort((one, two) => two.level - one.level);
}

export interface Pile { readonly item: number; readonly count: number; readonly color: number }
export type Store = ReadonlyMap<number, Pile>;
/** News name only the places that changed; an empty one was cleared. */
export function stored(store: Store, news: Value | undefined): Store {
  const next = new Map(store);
  for (const [place, value] of Object.entries(dict(news))) {
    const { tid, num, c } = dict(value);
    if (value === null || Number(num ?? 0) <= 0) next.delete(Number(place));
    else next.set(Number(place), { item: Number(tid), count: Number(num), color: Number(c ?? 0) });
  }
  return next;
}
export const readStore = async (session: Session): Promise<Store> => stored(new Map(), await session.ask("getFarmBag"));
