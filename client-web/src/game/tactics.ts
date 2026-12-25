/** What the automatic player orders in a fight: medicine when somebody is low, otherwise the chosen skills one after the other. */
import type { Medicine } from "./aids.ts";
import { anyEnemy, goalsOf, isOurs, lackFor, type Fighter, type Skill, type Standing } from "./battle.ts";

export type Row = "hero" | "pet";
/** Numbers of the skills to use, in order. An empty list leaves the fight to the last order given by hand. */
export type Skills = Readonly<Record<Row, readonly number[]>>;
export const NO_SKILLS: Skills = { hero: [], pet: [] };
export interface Tactics { readonly skills: Skills; /** Part of the life below which medicine is taken. With 0 nothing is drunk at all. */ readonly heal: number }
/** Mana is only refilled when it is nearly gone: a round spent on drinking is a round without a blow. */
const LOW_MANA = 0.2;
export const MOST_SKILLS = 8;

export interface Field {
  readonly all: readonly Standing[];
  readonly guest: boolean;
  readonly lifeOf: (place: number) => number;
  readonly powerOf: (place: number) => { readonly mp: number; readonly sp: number };
}
/** The next usable skill of the order, whom it goes to, and where the order goes on. */
export function nextSkill(order: readonly number[], from: number, known: readonly Skill[], actor: Fighter, field: Field, random: () => number = Math.random): { readonly skill: Skill; readonly target: number; readonly next: number } | undefined {
  const { all, guest } = field;
  for (let step = 0; step < order.length; step += 1) {
    const at = (from + step) % order.length;
    const skill = known.find(({ id }) => id === order[at]);
    if (!skill || lackFor(skill, field.powerOf(actor.place))) continue;
    const places = goalsOf(skill, actor, all, guest);
    const goals = all.filter(({ about, alive }) => alive && places.includes(about.place)).map(({ about }) => about);
    if (goals.length === 0) continue;
    const enemy = anyEnemy(all, guest, actor.place, skill.close ?? false, random);
    const share = ({ place, hpMax }: Fighter): number => field.lifeOf(place) / hpMax;
    const friends = goals.filter(({ place }) => isOurs(place, guest)).sort((one, two) => share(one) - share(two));
    const target = goals.some(({ place }) => place === enemy) ? enemy : (friends[0] ?? goals[0]!).place;
    return { skill, target, next: (at + 1) % order.length };
  }
  return undefined;
}
/** Medicine the character should use now, and who gets it. The life of the character comes first, then that of its pet. */
export function nextMedicine(all: readonly Medicine[], heal: number, hero: Fighter, pet: Fighter | undefined, field: Pick<Field, "lifeOf" | "powerOf">): { readonly medicine: Medicine; readonly target: number } | undefined {
  if (heal <= 0) return undefined;
  const usable = all.filter(({ on }) => on !== "fallen");
  const low = ({ place, hpMax }: Fighter): boolean => field.lifeOf(place) > 0 && field.lifeOf(place) / hpMax < heal;
  const strongest = (kind: "life" | "mana", on: readonly Medicine[]): Medicine | undefined => on.reduce<Medicine | undefined>((best, one) => (one[kind] > (best?.[kind] ?? 0) ? one : best), undefined);
  const choices = [
    low(hero) && { medicine: strongest("life", usable), target: hero.place },
    pet && low(pet) && { medicine: strongest("life", usable.filter(({ on }) => on === "friend")), target: pet.place },
    hero.mpMax > 0 && field.powerOf(hero.place).mp / hero.mpMax < LOW_MANA && { medicine: strongest("mana", usable), target: hero.place },
  ];
  for (const choice of choices) if (choice && choice.medicine) return { medicine: choice.medicine, target: choice.target };
  return undefined;
}
