/** The words of the quest window, line by line as in the original, and the price of a healer. */
import type { Person, QuestRow, Thing } from "../ui/data.ts";
import type { Goal } from "../world/scene.ts";
import type { Progress } from "./quests.ts";
import { growthRank } from "./pets.ts";
import { colorOf } from "./quality.ts";
import { QuestState } from "./talk.ts";

const [ITEM, KILL, PET] = [1, 2, 3];
const [LOOP, GUILD_WORK, BOUNTY, GUILD] = [7, 11, 9, 3];
export type Colour = "red" | "person" | "map" | "strong";
export interface Piece { readonly words: string; readonly colour?: Colour; readonly thing?: Thing; /** A press on it leads there. */ readonly goal?: Goal }
export type Line = readonly Piece[];
/** What the player has already. */
export interface Stock { readonly things: (template: number, equipment: boolean) => number; readonly pets: (creature: number) => number }
export interface Round { readonly name: string; readonly done: number; readonly most: number }

export const EQUIPMENT = 19;
export function person([name, map, id, at, x, y]: Person): Line {
  const goal: Goal | undefined = at && x !== undefined && y !== undefined ? { map: at, at: [x, y], npc: `npc${id}` } : undefined;
  return [{ words: `[${name}]`, colour: "person", ...(goal ? { goal } : {}) }, ...(map ? [{ words: `[${map}]`, colour: "map", ...(at ? { goal: { map: at } } : {}) } as const] : [])];
}

/** The colour of a quest: that of a bounty comes with it, that of the others stands in its row. */
export const questColour = (quest: Pick<Progress, "color"> | undefined, row: QuestRow | undefined): number => quest?.color ?? row?.[8]?.color ?? 0;
const BEST = 5;
/** The colour of what a quest asks for: how good it must be, not how good it usually is. */
export const needColour = ([, , , kind, , , , quality = 0]: Thing): number => (kind === PET ? growthRank(quality / 10) : Math.min(BEST, colorOf(quality)));

function needLine(need: Thing, state: number, progress: Progress | undefined, stock: Stock): Line {
  const [name, count, , kind, id, table] = need;
  const step = progress?.steps.find(({ target }) => target === id);
  const [mark, piece] = ["　", { words: name, thing: need } as const];
  if (kind === KILL) {
    const [done, most] = [step?.done ?? 0, step?.need ?? count];
    const isFull = state === QuestState.done || (step !== undefined && done >= most);
    return [{ words: `${mark}Tiêu diệt ` }, { words: name, colour: "red" }, { words: isFull ? " (Hoàn thành)" : ` (${done}/${most})` }];
  }
  if (kind === PET) return [{ words: `${mark}Bắt ` }, piece, { words: ` (${Math.min(count, stock.pets(id))}/${count})` }];
  return [{ words: mark }, piece, ...(kind === ITEM ? [{ words: ` (${Math.min(count, stock.things(id, table === EQUIPMENT))}/${count})` }] : [])];
}
const [DOT, TIMES] = [10, 10];
/** Where the thing to do is, for a quest one has taken. */
export const placeLines = (map: readonly [name: string, id: number], name: string, at?: readonly [number, number]): readonly Line[] => [
  [{ words: "Bản đồ:" }, { words: `[${map[0]}]`, colour: "map", goal: { map: map[1], ...(at ? { at } : {}) } }, ...(at ? [{ words: ",tọa độ:" }, { words: `[${Math.round(at[0] / DOT)},${Math.round(at[1] / DOT)}]`, colour: "map", goal: { map: map[1], at } } as const] : [])],
  [{ words: "Tên mục tiêu:" }, { words: name, colour: "person" }],
];
/** Everything in the box beside the story. "places" is told by the quest window only. */
export function questLines([, info, , , , , needs, , facts]: QuestRow, state: number, progress: Progress | undefined, stock: Stock, round: Round | undefined, places: readonly Line[] = []): readonly Line[] {
  const { price, from, to, type } = facts ?? {};
  const wanted: readonly Line[] = [...(price ? [[{ words: `　${price[0]}: ${price[1]}` }]] : []), ...needs.map((need) => needLine(need, state, progress, stock))];
  const giver: readonly Line[] = from ? [[{ words: "NPC nhận nhiệm vụ: " }, ...person(from)]]
    : type === LOOP ? (round ? [[{ words: "Vòng: " }, { words: round.name, colour: "red" }, { words: " Số vòng: " }, { words: `${Math.min(round.done + 1, round.most)}/${round.most}`, colour: "red" }]] : [])
    : type === GUILD_WORK ? [[{ words: "Nhiệm vụ xây bang", colour: "red" }]]
    : type === undefined || type === BOUNTY || type === GUILD ? [] : [[{ words: "Sử dụng vật phẩm đặc biệt để nhận", colour: "red" }]];
  const times: readonly Line[] = type === GUILD && progress?.times !== undefined ? [[{ words: `Số lần：${(progress.times + 1) % TIMES || TIMES}/${TIMES}`, colour: "red" }]] : [];
  return [[{ words: info }], ...places, ...(wanted.length > 0 ? [[{ words: "Yêu cầu nhiệm vụ: " }], ...wanted] : []), ...times, ...giver, ...(to ? [[{ words: "NPC trả nhiệm vụ: " }, ...person(to)]] : [])];
}

export interface Health { readonly level: number; readonly hp: number; readonly mostHp: number; readonly mp: number; readonly mostMp: number }
const [DEAR, MP_PRICE] = [70000, 1.3];
export const healPrice = ({ level, hp, mostHp, mp, mostMp }: Health, incomes: readonly number[]): number =>
  Math.max(0, Math.ceil((mostHp - hp + (mostMp - mp) * MP_PRICE) * Math.min(1, (incomes[level] ?? DEAR) / DEAR)));
