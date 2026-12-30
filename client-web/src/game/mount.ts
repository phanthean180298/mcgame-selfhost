/** The mount: its level gives whole numbers, its rank and its forms raise them by a percentage. The server keeps it; this works out what the window shows. */
import { dict, type Dict } from "./battle.ts";
import { lying, Places, type Things } from "./items.ts";
import { chanceIn } from "./liveRates.ts";
import type { Session } from "./session.ts";

/** Life, both attacks, both defences and the resistance against bad effects, in this order. */
export type MountNumbers = readonly number[];
export interface Form { readonly name: string; readonly picture: string; readonly look: string; readonly gold: number; readonly whole: MountNumbers; readonly part: MountNumbers }
export interface Rank { readonly form: number; /** Percent of success without any luck. */ readonly chance: number; readonly bottles: number; readonly most: number; readonly part: MountNumbers }
export interface MountData { readonly levels: readonly { readonly exp: number; readonly whole: MountNumbers }[]; readonly ranks: readonly Rank[]; readonly forms: Readonly<Record<string, Form>>; readonly guides: readonly string[] }
/** The forms one has, and until when: 1 stands for ever. */
export interface Mount { readonly level: number; readonly exp: number; readonly rank: number; readonly luck: number; readonly riding: number; readonly forms: ReadonlyMap<number, number> }

export const NUMBER_NAMES = ["HP", "Công vlý", "Công mpháp", "Phòng vlý", "Phòng mpháp", "Kháng debuff"] as const;
export const FOR_EVER = 1;
export const NOT_RIDING = -1;
const NOTHING: MountNumbers = NUMBER_NAMES.map(() => 0);
const [FEED, RISE, HIGH_RISE] = [3804, 3805, 6273] as const;
const HIGH_RANK = 8;
export const MANY = 10;

export function mountOf(answer: Dict): Mount {
  const [forms, ends] = [answer.mountList, answer.mountOverdueList].map((all) => (Array.isArray(all) ? all : Object.values(dict(all as never))).map(Number));
  return { level: Number(answer.lev ?? 0), exp: Number(answer.exp ?? 0), rank: Number(answer.upLv ?? 0), luck: Number(answer.addRate ?? 0), riding: Number(answer.useDress ?? NOT_RIDING), forms: new Map(forms!.map((id, index) => [id, ends![index] ?? FOR_EVER])) };
}
/** News carry only what changed. */
export function changed(mount: Mount, news: Dict): Mount {
  const read = (key: string, old: number): number => (news[key] === undefined ? old : Number(news[key]));
  return { ...mount, level: read("lev", mount.level), exp: read("exp", mount.exp), rank: read("upLv", mount.rank), luck: read("addRate", mount.luck) };
}
export const isOver = (end: number, now = Date.now()): boolean => end !== FOR_EVER && end <= now;
const sum = (all: readonly MountNumbers[]): MountNumbers => all.reduce((one, two) => one.map((value, index) => value + (two[index] ?? 0)), NOTHING);
export const levelNumbers = (level: number, { levels }: MountData): MountNumbers | undefined => levels[level]?.whole;
export const rankNumbers = (rank: number, { ranks }: MountData): MountNumbers | undefined => ranks[rank]?.part;
/** What all forms one has add, whichever of them is shown. */
export function formNumbers({ forms }: Mount, data: MountData, now = Date.now()): { readonly whole: MountNumbers; readonly part: MountNumbers } {
  const mine = [...forms].flatMap(([id, end]) => { const form = data.forms[id]; return form && !isOver(end, now) ? [form] : []; });
  return { whole: sum(mine.map(({ whole }) => whole)), part: sum(mine.map(({ part }) => part)) };
}
export interface Need { readonly item: number; readonly count: number }
export const feedNeed = (count: number): Need => ({ item: FEED, count });
export const riseNeed = ({ rank }: Mount, { ranks }: MountData): Need | undefined => (ranks[rank + 1] ? { item: rank >= HIGH_RANK ? HIGH_RISE : RISE, count: Math.max(1, ranks[rank]!.bottles) } : undefined);
export const BOTTLES = { feed: FEED, rise: RISE, high: HIGH_RISE } as const;
export const isFull = ({ rank, level }: Mount, { ranks }: MountData): boolean => level >= (ranks[rank]?.most ?? 0);
export const bareChance = ({ rank }: Mount, { ranks }: MountData): number => chanceIn("rate_mount", rank, ranks[rank]?.chance) ?? 0;
export const chanceOf = (mount: Mount, data: MountData): number => Math.min(100, bareChance(mount, data) + mount.luck);
export const haveOf = (things: Things, item: number): number => [...lying(things, Places.bag).values()].reduce((all, one) => (!one.equipment && one.template === item ? all + one.count : all), 0);

/** Nothing for a player who has not passed the first class quest yet. */
export const readMount = async (session: Session): Promise<Mount | undefined> => ((await session.askNumber("checkHaveMount")) === 1 ? mountOf(await session.ask("getMountList")) : undefined);
export const feed = (session: Session, count: number): Promise<Dict> => session.askFor("onAddMountExp", "addMountExp", count);
export const rise = (session: Session): Promise<Dict> => session.askFor("onAddMountExp", "addMountUpExp");
export const getOn = (session: Session, form: number): Promise<Dict> => session.askFor("onMountOn", "beginMounting", form);
export const getOff = (session: Session): Promise<Dict> => session.askFor("onMountOff", "stopMounting");
export const renew = (session: Session, form: number): Promise<Dict> => session.ask("renewMount", form);
