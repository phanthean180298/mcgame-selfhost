/** What a pet does by itself, round after round, when it stands for its owner (AIConfPanel): a list of skills, each with its aim. */
import type { Value } from "../net/channel.ts";
import { Action, dict } from "./battle.ts";
import { skillPlaces, type Pet } from "./pets.ts";

export const [MOST_ORDERS, BLOW, GUARD] = [24, 1000, 1001];
/** The aims as the server knows them: 1 to 4, and 50 to 54 for the places of the other team, from its left. */
export const [BY_CHANCE, FIXED, FIXED_PLACES] = [1, 50, 5];
const FREE_AIMS = 4;
const ACTIVE = 1;
export const isFixed = (aim: number): boolean => aim >= FIXED;

/** The skills by round, with empty places between them, and the aim of each skill. As in the original a skill aims the same in every round. */
export interface Orders { readonly rounds: readonly (number | undefined)[]; readonly aims: ReadonlyMap<number, number> }
export const NO_ORDERS: Orders = { rounds: [], aims: new Map() };

const aimFrom = (value: Value | undefined): number => {
  const aim = Number(value);
  return (aim >= BY_CHANCE && aim <= FREE_AIMS) || (aim >= FIXED && aim < FIXED + FIXED_PLACES) ? aim : BY_CHANCE;
};
const skillFrom = (order: ReturnType<typeof dict>): number | undefined => {
  const action = Number(order.action);
  if (action === Action.attack) return BLOW;
  if (action === Action.defend) return GUARD;
  const skill = Number(order.id);
  return action === Action.skill && skill > 0 ? skill : undefined;
};
export function ordersOf(value: Value | undefined): Orders {
  const all: { readonly [round: number]: Value } = Array.isArray(value) ? value : dict(value);
  const rounds = Array.from({ length: MOST_ORDERS }, (_, round) => { const order = dict(all[round]); return { skill: skillFrom(order), aim: aimFrom(order.t) }; });
  const last = rounds.findLastIndex(({ skill }) => skill !== undefined);
  return { rounds: rounds.slice(0, last + 1).map(({ skill }) => skill), aims: new Map(rounds.flatMap(({ skill, aim }) => (skill === undefined ? [] : [[skill, aim] as const]))) };
}
export const aimOf = ({ aims }: Orders, skill: number): number => aims.get(skill) ?? BY_CHANCE;
export const listFor = (orders: Orders): Value[] => orders.rounds.map((skill) => (skill === undefined ? null : { action: Action.skill, level: 1, id: skill, t: aimOf(orders, skill) }));
export const isEmpty = ({ rounds }: Orders): boolean => rounds.every((skill) => skill === undefined);

export const aimed = (orders: Orders, skill: number, aim: number): Orders => ({ ...orders, aims: new Map([...orders.aims, [skill, aim]]) });
/** A filled place is emptied, an empty one takes the chosen skill. */
export function pressed(orders: Orders, round: number, skill: number | undefined): Orders {
  if (round < 0 || round >= MOST_ORDERS) return orders;
  const now = Array.from({ length: Math.max(orders.rounds.length, round + 1) }, (_, index) => orders.rounds[index]);
  return { ...orders, rounds: now.map((one, index) => (index !== round ? one : one === undefined ? skill : undefined)) };
}
/** The plain blow and the guard come first, then the skills of the pet that are used in a fight. */
export const usableSkills = (pet: Pet, kindOf: (skill: number) => number | undefined): readonly number[] => [BLOW, GUARD, ...skillPlaces(pet).filter((id) => id > 0 && kindOf(id) === ACTIVE)];
