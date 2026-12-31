/**
 * The skills of the Warrior, the Hunter, the Healer and the Musician in pictures drawn anew for Phan (31 Dec 2026). Every skill has ten numbers of its own,
 * and the last digit says where the picture belongs, so a skill is told by its first number and the digits it has.
 * The sheets were made out of the trial films by script/dong-goi of the art folder bon-nghe.
 */
import type { Effect, Layer } from "./effects.ts";

/** Behind and before the caster on the way there, behind and before with the blow, behind and before the struck, over the middle of all struck, what flies there, what flows back. */
const Digit = { ownUnder: "0", own: "1", casterUnder: "2", caster: "3", struckUnder: "4", struck: "5", middle: "7", bullet: "8", back: "9" } as const;

export const drawnSkills = (family: string) => (first: number, digits: string, more: Partial<Effect> = {}): Effect => {
  const has = (digit: string): boolean => digits.includes(digit);
  const look = (digit: string): string => `2080130${family}${first + Number(digit)}`;
  const layer = (digit: string, on: Layer["on"], under = false): readonly Layer[] => (has(digit) ? [{ look: look(digit), on, ...(under ? { under } : {}) }] : []);
  const own = has(Digit.own) ? { own: look(Digit.own) } : has(Digit.ownUnder) ? { own: look(Digit.ownUnder), ownUnder: true } : {};
  return {
    look: look(Digit.struck), ...own, ...(has(Digit.bullet) ? { bullet: look(Digit.bullet), aimed: true } : {}),
    layers: [
      ...(has(Digit.own) ? layer(Digit.ownUnder, "before", true) : []), ...layer(Digit.casterUnder, "caster", true), ...layer(Digit.caster, "caster"),
      ...layer(Digit.struckUnder, "struck", true), ...layer(Digit.middle, "middle"), ...layer(Digit.back, "back"),
    ],
    ...more,
  };
};
