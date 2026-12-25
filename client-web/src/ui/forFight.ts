/** The bag, the skill window and the pet window also serve the fight, as in the original: there a press chooses for this turn. */
import type { Skill } from "../game/battle.ts";
import type { Owned } from "../game/items.ts";
import type { Pet } from "../game/pets.ts";

export interface FightChoice<What> {
  /** Why it cannot be chosen now, or nothing. */
  readonly why: (what: What) => string | undefined;
  readonly pick: (what: What) => void;
  /** The player closed the window without choosing. */
  readonly away: () => void;
}
export type BagChoice = (FightChoice<Owned> & { readonly of: "things" }) | (FightChoice<Pet> & { readonly of: "pets" });
export interface FightWindows {
  readonly bag: { serveFight(choice: BagChoice): void; leaveFight(): void };
  readonly skills: { serveFight(choice: FightChoice<number>): void; leaveFight(): void };
  readonly pets: { serveFight(choice: FightChoice<number>, skills: readonly Skill[]): void; leaveFight(): void };
}
/** Tells why not, or chooses. */
export function choose<What>({ why, pick }: FightChoice<What>, what: What, tell: (words: string) => void): void {
  const reason = why(what);
  if (reason) tell(reason); else pick(what);
}
