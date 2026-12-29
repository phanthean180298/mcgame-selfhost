/** Draws what gear carries beyond its bonuses and gems. The rules are in game/gearExtras.ts. */
import { grownLines, roundWords, skillWords, spiritWords, sublimeLines } from "../game/gearExtras.ts";
import type { Owned } from "../game/items.ts";
import { Kind, type Line, type NameTables, type ThingFacts } from "../game/tips.ts";
import { numbersOf, rankOf } from "../game/workshopMagic.ts";
import { craftData, extraTables, itemRow, skillFacts, skillRow } from "./data.ts";
import { make } from "./dom.ts";

export type Draw = (line: Line) => HTMLElement;
/** Asks the server which feathers a wing wears, -1 for a closed hole. */
export type Feathers = (wing: number) => Promise<readonly number[]>;
const LARGE = 15;
const skillName = async (id: number): Promise<string> => {
  const [row, facts] = await Promise.all([skillRow(id), skillFacts(id)]);
  return row ? skillWords(row[0], facts?.level ?? 0) : "";
};
const named = async (ids: readonly number[]): Promise<readonly string[]> => (await Promise.all(ids.filter((id) => id > 0).map(skillName))).filter(Boolean);

async function magicSkills(thing: Owned, place: number): Promise<readonly Line[]> {
  const [first = 0, ...others] = thing.gems ?? [];
  const [[talent], grown] = await Promise.all([named([first]), named(others)]);
  const waiting = !talent && place === LARGE ? (await extraTables()).skills[thing.template] : undefined;
  const [later] = waiting ? await named([waiting]) : [];
  return [
    ...(talent ? [{ words: "Kỹ năng thiên phú: " + talent, tone: "good" } as const] : later ? [{ words: `Kỹ năng thiên phú: ${later} (Chưa học)`, tone: "off" } as const] : []),
    ...(grown.length > 0 ? [{ words: "Kỹ năng trưởng thành:", tone: "head" } as const, ...grown.map((words) => ({ words, tone: "good" }) as const)] : []),
  ];
}
/** The lines before the bonuses, the skills after them, and what stands at the end. */
export async function extraLines(thing: Owned, facts: ThingFacts, names: NameTables, draw: Draw): Promise<{ readonly before: readonly HTMLElement[]; readonly after: readonly HTMLElement[]; readonly end: readonly HTMLElement[] }> {
  const { sublime, spirits = [], grown = [], stoneSkill = 0 } = thing.extras ?? {};
  const isPet = facts.kind === Kind.petGear;
  const [row, skills, stone] = await Promise.all([
    sublime ? extraTables().then((all) => all[isPet ? "pet" : "gear"][sublime.level]) : undefined, facts.kind === Kind.artifact ? magicSkills(thing, facts.place) : [], stoneSkill > 0 ? skillRow(stoneSkill) : undefined,
  ]);
  const spirit = spirits.map(spiritWords).map(({ words, value = "", after = "", color }) => { const amount = make("b", "", value); amount.dataset.quality = color; return make("p", "fact", words, amount, after); });
  return {
    before: grownLines(grown, thing.stars, names).map(draw),
    after: skills.map(draw),
    end: [...[...(sublime ? sublimeLines(sublime, row, facts.place, names) : [])].map(draw), ...(spirit.length > 0 ? [draw({ words: "Thuộc tính Kỳ Linh:", tone: "head" }), ...spirit] : []), ...(stone ? [draw({ words: `KN Bảo Thạch: ${stone[0]}`, tone: "good" })] : [])],
  };
}
/** The round of a large magic weapon, which stands behind its name. */
export async function roundOf(thing: Owned): Promise<string> {
  const craft = await craftData();
  const row = craft.magic[thing.template];
  if (!row || row[0] !== 1 || thing.id <= 0) return "";
  const [life, speed] = numbersOf(thing);
  const charge = (craft.charges[thing.template] ?? []).findIndex(([one, other]) => one === life && other === speed);
  return roundWords(rankOf(life, row[2]), charge + 1);
}
/** The feathers of a wing in their holes. */
export async function featherRow(wing: number, feathers: Feathers): Promise<readonly HTMLElement[]> {
  const holes = (await feathers(wing)).filter((one) => one >= 0);
  const pictures = await Promise.all(holes.map(async (id) => (id > 0 ? (await itemRow(false, id))?.[1] : undefined)));
  return holes.length > 0 ? [make("div", "tip-row", ...pictures.map((path) => (path ? Object.assign(make("img"), { src: `/art/icons/${path}`, alt: "" }) : make("i"))))] : [];
}
