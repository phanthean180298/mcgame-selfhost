/** The settings of the automatic fight of the original (Battle.as, battleAuto and battlePetAuto): what is done when somebody is low, and the skill used otherwise. */
import type { Medicine } from "./aids.ts";
import { anyEnemy, isOurs, type Dict, type Fighter, type Skill } from "./battle.ts";
import type { Quick } from "./quick.ts";
import type { Field, Row } from "./tactics.ts";

const [ITEM, SKILL] = [29, 52];
/** The four cares in the order they are looked at: own life, own mana, players of the group, pets of the group. */
export type Need = "life" | "mana" | "mates" | "pets";
export const NEEDS: readonly Need[] = ["life", "mana", "mates", "pets"];
interface Keys { readonly place: number; readonly share: string }
const KEYS: Readonly<Record<Row, Readonly<Record<Need, Keys>>>> = {
  hero: { life: { place: 1, share: "p2" }, mana: { place: 9, share: "p3" }, mates: { place: 3, share: "p4" }, pets: { place: 5, share: "p5" } },
  pet: { life: { place: 2, share: "p6" }, mana: { place: 10, share: "p7" }, mates: { place: 4, share: "p8" }, pets: { place: 6, share: "p9" } },
};
const BLOWS: Readonly<Record<Row, number>> = { hero: 7, pet: 8 };
export const placeOf = (row: Row, what: Need | "blow"): number => (what === "blow" ? BLOWS[row] : KEYS[row][what].place);
export const shareKeyOf = (row: Row, need: Need): string => KEYS[row][need].share;

export interface Care { readonly need: Need; readonly use: Quick | undefined; /** Percent of the points below which it is used. */ readonly below: number }
export interface Plan { readonly cares: readonly Care[]; /** The skill of every turn, 0 for a plain blow. */ readonly blow: number; readonly guards: boolean }
export function planOf(settings: Dict, row: Row, guards: boolean): Plan {
  const number = (key: string): number => Number(settings[key] ?? 0) || 0;
  return {
    guards, blow: number(`bs${BLOWS[row]}`),
    cares: NEEDS.map((need) => {
      const { place, share } = KEYS[row][need];
      const id = number(`bs${place}`);
      const isSkill = need !== "mana" && number(`bt${place}`) === SKILL;
      return { need, use: id > 0 ? { kind: isSkill ? "skill" : "item", id } : undefined, below: number(share) };
    }),
  };
}
/** What is saved for a chosen thing. A skill of a fight has its own call, because the server checks it. */
export const savedItem = (row: Row, what: Need, id: number): Readonly<Record<string, number>> => ({ ...(what === "mana" ? {} : { [`bt${placeOf(row, what)}`]: ITEM }), [`bs${placeOf(row, what)}`]: id });
export const savedSkill = (row: Row, what: Need | "blow", id: number): Readonly<Record<string, number>> => ({ [`bt${placeOf(row, what)}`]: SKILL, [`bs${placeOf(row, what)}`]: id });

/** What the chosen skill of the turn asks for and is not there. */
export type Lack = "mp" | "hp" | "both";
export type Deed = { readonly kind: "skill"; readonly skill: Skill; readonly target: number } | { readonly kind: "item"; readonly thing: number; readonly target: number } | { readonly kind: "guard" } | { readonly kind: "strike"; readonly lack?: Lack };
export interface Means { readonly skills: readonly Skill[]; readonly medicines: readonly Medicine[]; readonly field: Field; readonly random?: () => number }

/** Target types and a kind of the skill table. */
const [OWN_PET, ENEMY] = [3, 4];
const DEFENDER = 10;
const isShort = (cost: number, now: number, most: number): boolean => (cost >= 1 ? now < cost : cost > 0 && cost > now / most);
function lackOf({ mp, hp = 0 }: Skill, actor: Fighter, field: Field): Lack | undefined {
  const [noMana, noLife] = [isShort(mp, field.powerOf(actor.place).mp, actor.mpMax), isShort(hp, field.lifeOf(actor.place), actor.hpMax)];
  return noMana && noLife ? "both" : noMana ? "mp" : noLife ? "hp" : undefined;
}

/**
 * One turn, decided as in the original. A care with a skill is ordered without a look at the mana, and so is a missing SP: the server decides what becomes of it.
 * Only what the server would refuse or cannot do is left out: a skill that is not known any more, medicine that does not work on that one, and a blow by hand at somebody covered.
 */
export function deedFor({ cares, blow, guards }: Plan, actor: Fighter, { skills, medicines, field, random = Math.random }: Means): Deed {
  const { all, guest } = field;
  const mates = all.filter(({ about, alive }) => alive && isOurs(about.place, guest)).map(({ about }) => about);
  const enemy = ({ close = false }: Skill): number => anyEnemy(all, guest, actor.place, close, random);
  const low = (now: number, most: number, below: number): boolean => most > 0 && (now / most) * 100 < below;
  const isWeak = ({ place, hpMax }: Fighter, below: number): boolean => low(field.lifeOf(place), hpMax, below);
  for (const { need, use, below } of cares) {
    if (!use) continue;
    const weak = need === "mana" ? (low(field.powerOf(actor.place).mp, actor.mpMax, below) ? [actor] : [])
      : (need === "life" ? [actor] : mates.filter(({ kind }) => kind === (need === "mates" ? "hero" : "pet"))).filter((one) => isWeak(one, below));
    for (const { place, kind, owner } of weak) {
      if (use.kind === "skill") {
        const skill = skills.find(({ id }) => id === use.id);
        const isForOther = need === "pets" && actor.kind === "hero" && skill?.target === OWN_PET && owner !== actor.id;
        if (skill && !isForOther) return { kind: "skill", skill, target: skill.target === ENEMY ? enemy(skill) : place };
        continue;
      }
      const medicine = medicines.find(({ thing }) => thing.template === use.id);
      if (medicine && (medicine.on === "friend" || (medicine.on === "hero" && kind === "hero"))) return { kind: "item", thing: medicine.thing.id, target: place };
    }
  }
  if (guards) return { kind: "guard" };
  const skill = skills.find(({ id }) => id === blow);
  if (!skill) return { kind: "strike" };
  const lack = lackOf(skill, actor, field);
  if (lack) return { kind: "strike", lack };
  return { kind: "skill", skill, target: skill.type === DEFENDER ? mates[Math.floor(random() * mates.length)]!.place : enemy(skill) };
}

/** An automatic fight ends by itself after this many rounds (AutoBattleCanvas.as). */
export const MOST_ROUNDS = 150;
