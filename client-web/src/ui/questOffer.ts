/** The quest window of a person in the places of the original: the story on the left, what is asked and given on the right. */
import { needColour, questLines, type Line, type Round, type Stock, EQUIPMENT } from "../game/questWords.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { colorOf, prefixAt } from "../game/quality.ts";
import { NO_CHOICE, SHOWN } from "../game/questGift.ts";
import type { Progress } from "../game/quests.ts";
import type { Goal } from "../world/scene.ts";
import { QuestState } from "../game/talk.ts";
import { itemRow, number, type QuestRow, type Thing } from "./data.ts";
import { make } from "./dom.ts";
import { FACE } from "./face.ts";
import { button, slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { see } from "./itemView.ts";
import { at, originalWindow } from "./original.ts";
import surprise from "./original/surprise.webp";

const [FIRST_STEPS, BOUNTY] = [1, 9];
const ITEM_TABLE = 29;
const NAME_SIZE = 13;
const SMALLEST_NAME = 7;
/** The kinds of money a quest pays. */
const COINS: Readonly<Record<number, readonly [coin: string, name: string]>> = { 1: ["moneyBind", "Ngân phiếu"], 2: ["money", "Bạc"], 3: ["goldBind", "Kim phiếu"], 4: ["gold", "Vàng"] };
type Place = readonly [left: number, top: number, width: number, height: number];
interface Shape { readonly width: number; readonly height: number; readonly face: readonly [number, number]; readonly name: Place; readonly story: Place; readonly deeds: Place; readonly about: Place; readonly labels: number; readonly rows: readonly [money: number, exp: number, gifts: number]; readonly fields: Place; readonly gifts: readonly number[] }
const WIDE: Shape = { width: 480, height: 356, face: [17, 44], name: [75, 41, 87, 18], story: [10, 102, 149, 212], deeds: [10, 321, 149, 31], about: [237, 41, 233, 215], labels: 167, rows: [264, 287, 318], fields: [237, 0, 233, 18], gifts: [238, 278, 317, 357, 396, 436] };
/** The multiple a bounty of each colour pays (CALLBOARD_AWARD_NUM). */
const BOUNTY_PAY = [1, 2, 8, 12, 20];
export const timesOf = (row: QuestRow | undefined, color: number): number => (row?.[8]?.type === BOUNTY ? BOUNTY_PAY[color] ?? 1 : 1);
/** On an upright phone the same parts stand below each other. */
const UPRIGHT: Shape = { width: 320, height: 540, face: [17, 44], name: [75, 41, 180, 18], story: [10, 98, 300, 92], deeds: [10, 503, 300, 31], about: [75, 196, 235, 206], labels: 8, rows: [408, 431, 462], fields: [75, 0, 235, 18], gifts: [76, 116, 155, 195, 234, 274] };

export interface Offer {
  readonly npc: { readonly name: string; readonly icon: string };
  readonly name: string; readonly state: number; readonly row: QuestRow; readonly progress: Progress | undefined; readonly stock: Stock; readonly round: Round | undefined; readonly job: number;
  readonly take: () => void; readonly finish: (gift: number) => void; readonly drop: () => void; readonly tell: (words: string) => void;
}

export type QuestAbout = Pick<Offer, "name" | "state" | "row" | "progress" | "stock" | "round" | "job"> & { readonly color?: number; readonly places?: readonly Line[]; /** Leads to a place named in the words. */ readonly go?: (goal: Goal) => void };
export type AboutPlaces = Pick<Shape, "about" | "labels" | "rows" | "fields" | "gifts">;
/** What a quest asks and gives, in the places of the shape, and how its gifts are chosen. */
export async function aboutQuest(offer: QuestAbout, shape: AboutPlaces = WIDE): Promise<{ readonly parts: readonly HTMLElement[]; readonly chosen: () => number }> {
  const [, , , , exp, money, , , facts] = offer.row;
  const [coin, coinName] = COINS[facts?.pays ?? 0] ?? COINS[2]!;
  const [moneyTop, expTop, giftTop] = shape.rows;
  const own = await ownGifts(offer);
  const [lines, prizes] = await Promise.all([Promise.all(questLines(offer.row, offer.state, offer.progress, offer.stock, offer.round, offer.places).map((line) => lineOf(line, offer.go))), Promise.all(own.map(prize))]);
  const all = [...prizes, ...(facts?.surprise ? [mystery(facts.surprise)] : [])].slice(0, SHOWN);
  let chosen = NO_CHOICE;
  if (chooses(offer)) prizes.forEach((one, index) => {
    one.ariaPressed = "false";
    one.addEventListener("click", () => {
      prizes.forEach((other) => { other.ariaPressed = String(other === one); });
      chosen = own[index]![6] ?? NO_CHOICE;
    });
  });
  const color = offer.color ?? offer.progress?.color ?? facts?.color ?? 0;
  const times = timesOf(offer.row, color);
  const title = make("h3", "", make("i", "", facts?.kind ?? ""), `[${offer.name}]`);
  title.dataset.colour = String(color);
  const label = (words: string, top: number): HTMLElement => at(make("span", "asks", words), shape.labels, top, 65);
  const field = (icon: string, name: string, sum: number, top: number): HTMLElement => {
    const picture = make("i", icon);
    picture.title = name;
    return at(make("div", "sum", picture, number.format(sum)), shape.fields[0], top, shape.fields[2], shape.fields[3]);
  };
  const parts = [
    label("Mô tả nvụ", shape.about[1] + 2), at(make("div", "thin scroll about", title, ...lines), ...shape.about),
    label("Tiền", moneyTop), field(`coin ${coin}`, coinName, money * times, moneyTop + 2), label("Exp", expTop), field("coin exp", "Kinh nghiệm", exp * times, expTop + 2), label("Quà", giftTop),
    ...shape.gifts.map((left, index) => at(all[index] ?? slot(undefined), left, giftTop - 7)),
  ];
  return { parts, chosen: () => chosen };
}
const chooses = ({ row, state }: QuestAbout): boolean => row[8]?.choose === true && state === QuestState.done;

export async function offerWindow(offer: Offer, upright: boolean, close: () => void): Promise<HTMLElement> {
  const shape = upright ? UPRIGHT : WIDE;
  const { parts, chosen } = await aboutQuest(offer, shape);
  const done = button("Xong", "plain", () => (chooses(offer) && chosen() === NO_CHOICE ? offer.tell("Vui lòng chọn 1 phần thưởng!") : offer.finish(chosen())));
  done.disabled = offer.state !== QuestState.done;
  const window = originalWindow("NPC nhiệm vụ", shape, close,
    at(faceOf(offer.npc.icon), shape.face[0], shape.face[1], 48, 48), at(fitting(offer.npc.name, shape.name[2]), ...shape.name),
    at(make("div", "well words scroll", offer.row[2]), ...shape.story), ...parts, at(make("div", "deeds", ...deeds(offer, done)), ...shape.deeds));
  window.classList.add("npc-box", "offer");
  return window;
}
function deeds({ state, row, take, drop }: Offer, done: HTMLElement): readonly HTMLElement[] {
  if (state === QuestState.open) return [button("Nhận", "plain", take)];
  if (state === QuestState.later) return [];
  return [done, Object.assign(button("Bỏ", "plain", drop), { disabled: row[8]?.type === FIRST_STEPS })];
}
/** Some gifts come once for every class. Only those for the own one show. */
async function ownGifts({ row: [, , , , , , , gifts, facts], job }: QuestAbout): Promise<readonly Thing[]> {
  if (!facts?.byClass) return gifts;
  const rows = await Promise.all(gifts.map(([, , , , id, table]) => itemRow(table === EQUIPMENT, id)));
  return gifts.filter((_, index) => rows[index]?.[5].includes(job));
}

export async function lineOf(line: Line, go?: (goal: Goal) => void): Promise<HTMLElement> {
  return make("p", "", ...(await Promise.all(line.map(async ({ words, colour, thing, goal }) => {
    if (goal && go) return leadsTo(words, colour ?? "", () => go(goal));
    const piece = make("span", colour ?? "", words);
    if (thing) piece.dataset.colour = String(needColour(thing));
    if (thing && (thing[5] === EQUIPMENT || thing[5] === ITEM_TABLE)) {
      const seen = await seeThing(thing);
      if (seen.item.tip) hint(piece, seen.item.tip);
    }
    return piece;
  }))));
}
/** A name in the words that can be pressed. */
export function leadsTo(words: string, colour: string, done: () => void): HTMLElement {
  const link = make("button", `leads ${colour}`, words);
  link.type = "button";
  link.addEventListener("click", done);
  return link;
}
/** A long name is written smaller, as in the original. */
function fitting(name: string, width: number): HTMLElement {
  const element = make("strong", "who", name);
  const brush = make("canvas").getContext("2d")!;
  brush.font = `${NAME_SIZE}px ${FACE}`;
  element.style.fontSize = `${Math.max(SMALLEST_NAME, Math.min(NAME_SIZE, (NAME_SIZE * width) / brush.measureText(name).width))}px`;
  return element;
}
/** A thing nobody owns yet. */
const seeThing = ([, count, , , id, table, , quality = 0]: Thing): ReturnType<typeof see> => see({ id: 0, equipment: table === EQUIPMENT, template: id, place: 0, count, color: colorOf(quality), stars: 0, prefix: prefixAt(quality), bound: false, bonuses: [] });
async function prize(gift: Thing): Promise<HTMLButtonElement> {
  const [name, count, icon, , , table] = gift;
  if (table === EQUIPMENT || table === ITEM_TABLE) return slot({ ...(await seeThing(gift)).item, count }, () => undefined);
  return slot({ name, picture: `/art/icons/${icon}`, quality: "common", count, tip: () => name }, () => undefined);
}
const mystery = (words: string): HTMLElement => slot({ name: words, picture: surprise, quality: "common", count: 1, tip: () => words }, () => undefined);
export function faceOf(icon: string): HTMLElement {
  const face = make("img", "face");
  Object.assign(face, { src: `/art/icons/${icon}`, alt: "", hidden: !icon });
  return face;
}
/** How much of what a quest asks for one has. */
export function stockOf({ things, pets }: Session): Stock {
  return {
    things: (template, equipment) => [...things.values()].filter((one) => one.template === template && one.equipment === equipment).reduce((sum, { count }) => sum + count, 0),
    pets: (creature) => [...pets.values()].filter((pet) => numberOf(pet, "tid") === creature).length,
  };
}
