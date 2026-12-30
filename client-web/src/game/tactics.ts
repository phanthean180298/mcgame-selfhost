/** The medicine the assistant for quests gives in a fight, before the window "Tự động chiến đấu" is asked (autoFight.ts). */
import type { Medicine } from "./aids.ts";
import type { Fighter, Standing } from "./battle.ts";

export type Row = "hero" | "pet";
/** Mana is only refilled when it is nearly gone: a round spent on drinking is a round without a blow. */
const LOW_MANA = 0.2;

export interface Field {
  readonly all: readonly Standing[];
  readonly guest: boolean;
  readonly lifeOf: (place: number) => number;
  readonly powerOf: (place: number) => { readonly mp: number; readonly sp: number };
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
