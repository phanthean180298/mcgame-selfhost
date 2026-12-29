/** The skills a character has and can learn, and what the next level asks for. */
import type { Dict } from "./battle.ts";
import { CLASS_RANKS, numberOf } from "./hero.ts";
import { number as count } from "./numbers.ts";

/** One level of a skill. Every level has its own number. */
export type Step = readonly [id: number, level: number, exp: number, money: number, contribution: number, rank: number, words: string];
/** All levels of one skill, where it comes from, and the book that teaches its first level (0 for none). */
export type Family = readonly [from: number, book: number, steps: readonly Step[]];
export const From = { active: 0, passive: 1, marriage: 2, training: 3, guild: 4, artifact: 5, life: 6 } as const;
/** These are also shown before the character has them. The others only once learned. */
const SHOWN_EARLY = new Set<number>([From.active, From.passive, From.training, From.guild]);
/** A rank of 10 asks for a rebirth instead. */
const REBORN = 10;

export interface Known { readonly family: Family; /** Which level the character has, -1 for none. */ readonly at: number }
export const has = ({ at }: Known): boolean => at >= 0;
export const stepOf = ({ family, at }: Known): Step => family[2][Math.max(0, at)]!;
export const nextOf = ({ family, at }: Known): Step | undefined => family[2][at + 1];

const isReborn = (self: Dict): boolean => Number(self.expRe ?? 0) > 0;
/** By the level they ask for, learned or not, as in the original. */
export function skillsOf(book: readonly Family[], learned: readonly { readonly id: number }[], self: Dict): readonly Known[] {
  const ids = new Set(learned.map(({ id }) => id));
  return book.map((family) => ({ family, at: family[2].findLastIndex(([id]) => ids.has(id)) }))
    .filter((one) => {
      const [, level, , , , rank] = one.family[2][0]!;
      return has(one) || (SHOWN_EARLY.has(one.family[0]) && level <= numberOf(self, "level") && (rank !== REBORN || isReborn(self)));
    })
    .sort((one, two) => one.family[2][0]![1] - two.family[2][0]![1]);
}
export interface Need { readonly name: string; readonly amount: number; readonly met: boolean }
/** What a level asks for. The server takes locked money when it covers the whole price, else the free money. */
export function needsOf([, level, exp, money, contribution, rank]: Step, self: Dict): readonly Need[] {
  const own = (key: string): number => numberOf(self, key);
  return [
    { name: "Cấp nhân vật", amount: level, met: own("level") >= level },
    { name: "Kinh nghiệm", amount: exp, met: own("expSkill") >= exp },
    { name: "Tiền", amount: money, met: Math.max(own("money"), own("moneyBind")) >= money },
    { name: "Cống hiến bang", amount: contribution, met: own("guildContrib") + own("donateContrib") >= contribution },
    rank === REBORN ? { name: "Chuyển sinh", amount: 1, met: isReborn(self) } : { name: "Cấp độ nghề", amount: rank, met: own("cl") >= rank },
  ].filter(({ amount }) => amount > 0);
}
export interface NeedLine { readonly words: string; readonly met: boolean }
/** What the original tells above the button that learns or raises. A book is only asked for the first level of the skills that have one. */
export function needLines(known: Known, name: string, step: Step, self: Dict, book?: { readonly name: string; readonly met: boolean }): readonly NeedLine[] {
  const [, level, exp, money, contribution, rank] = step;
  const own = (key: string): number => numberOf(self, key);
  const [from] = known.family;
  const first: readonly NeedLine[] = has(known) ? [{ words: `Kỹ năng cần: ${name} cấp ${known.at + 1}`, met: true }] : book ? [{ words: `Sách kỹ năng cần: ${book.name}`, met: book.met }] : [];
  const paid: readonly NeedLine[] = [
    { words: `Cấp độ nhân vật cần: ${level}`, met: own("level") >= level },
    { words: `Kinh nghiệm thăng cấp cần: ${count.format(exp)}`, met: own("expSkill") >= exp },
    { words: `Tiền thăng cấp cần: ${count.format(money)}`, met: Math.max(own("money"), own("moneyBind")) >= money },
  ];
  const rankLine = { words: `Cấp độ nghề cần: ${CLASS_RANKS[rank] ?? rank}`, met: rank === REBORN ? isReborn(self) : own("cl") >= rank };
  const last: readonly NeedLine[] = contribution > 0 ? [{ words: `Điểm cống hiến cần (cống hiến hoặc quyên góp): ${count.format(contribution)}`, met: own("guildContrib") + own("donateContrib") >= contribution }]
    : from === From.active || from === From.passive || from === From.training ? [rankLine] : [];
  return [...first, ...paid, ...last];
}
