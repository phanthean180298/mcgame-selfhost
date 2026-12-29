/** The two other pages of evolution: feathers raise the talents of an evolved pet in three rounds, and four contracts strengthen every evolved pet in a fight. The server decides; the numbers here are those the original client shows. */
import { dict, type Dict } from "./battle.ts";
import { CLASSES, numberOf } from "./hero.ts";
import { hasEvolved } from "./petEvolution.ts";
import { idOf, looksOf, type Pet, type Pets } from "./pets.ts";
import type { Session } from "./session.ts";

export interface ContractStep { readonly exp: number; readonly stones: number; readonly gives: readonly number[]; /** What a hunter gets on top. */ readonly extra: readonly number[] }
export interface FeatherData {
  /** What every stage adds: creature, talent, round, stage. */
  readonly steps: Readonly<Record<string, readonly (readonly (readonly number[])[])[]>>;
  readonly contract: readonly ContractStep[];
  readonly guides: readonly string[];
  readonly ring: string;
  readonly lock: string;
  readonly eggs: readonly string[];
  readonly seal: string;
}
export interface Stage { readonly round: number; readonly stage: number }
export const STAGES = 9;
const LAST_ROUND = 2;
const PARAM = 5;
const POINTS = [[10, 10, 10, 20, 20, 20, 30, 30, 30], [15, 15, 15, 30, 30, 30, 45, 45, 45], [20, 20, 20, 40, 40, 40, 60, 60, 60]] as const;
const GOLD = [[600, 500, 400, 1900, 1800, 1500, 3900, 3700, 3100], [1100, 1000, 800, 3500, 3400, 2800, 7700, 7500, 6400], [1600, 1500, 1300, 5700, 5600, 4700, 12_000, 11_500, 10_000]] as const;
const PRAYERS = [[0, 1, 2, 0, 1, 4, 0, 2, 9], [0, 1, 3, 0, 1, 8, 0, 3, 16], [0, 1, 4, 0, 2, 12, 0, 3, 18]] as const;
const ODDS = [[35, 29, 24, 30, 24, 20, 25, 20, 20], [29, 24, 23, 24, 21, 18, 20, 18, 16], [30, 24, 19, 24, 20, 16, 24, 18, 12]] as const;
export const [PRAYER, CONTRACT_STONE] = [3911, 4979] as const;

export const stageOf = (pet: Pet): Stage => ({ round: Math.min(LAST_ROUND, numberOf(dict(pet.envoInfo), "round")), stage: Math.min(STAGES, numberOf(dict(pet.envoInfo), "stage")) });
export const isDone = ({ round, stage }: Stage): boolean => round >= LAST_ROUND && stage >= STAGES;
const at = (table: readonly (readonly number[])[], { round, stage }: Stage): number => table[round]?.[stage] ?? 0;
export const pointsFor = (now: Stage): number => PARAM * at(POINTS, now);
export const goldFor = (now: Stage): number => at(GOLD, now);
export const prayersFor = (now: Stage): number => at(PRAYERS, now);
export const oddsOf = (now: Stage): number | undefined => (isDone(now) ? undefined : at(ODDS, now));
/** Stage 3, 6 and 9 are the ones a failure does not fall below. Gold buys the way to the next. */
const SAFE = 3;
export const nextSafe = ({ stage }: Stage): number => (Math.floor(stage / SAFE) + 1) * SAFE;
/** The last stage of a round is the first of the next one, except in the last round. */
export function nextStage({ round, stage }: Stage): Stage {
  return round < LAST_ROUND && stage + 1 === STAGES ? { round: round + 1, stage: 0 } : { round, stage: stage + 1 };
}
/** What one talent has now, and what the next stage adds to it. */
export function gainOf(kind: number, talent: number, now: Stage, { steps }: FeatherData): readonly [now: number, more: number] {
  const rows = steps[kind]?.[talent] ?? [];
  return [at(rows, now), isDone(now) ? 0 : at(rows, nextStage(now)) - at(rows, now)];
}
/** Which picture the egg at a place shows, or none. */
export const eggAt = (place: number, { round, stage }: Stage): number | undefined => { const picture = round - 1 + (place < stage ? 1 : 0); return picture < 0 ? undefined : picture; };

export const kindOf = (pet: Pet): number => numberOf(looksOf(pet), "id") || numberOf(pet, "tid");
export function featheredPets(all: Pets): readonly Pet[] {
  const worth = (pet: Pet): number => Number(pet.growRate ?? 0) || 0;
  return [...all.values()].filter(hasEvolved).sort((one, two) => numberOf(two, "tid") - numberOf(one, "tid") || worth(two) - worth(one));
}
/** Tells what came of it in the words of the original, or nothing when the server refused with a note of its own. */
export function resultWords(before: Stage, answer: Dict): string {
  const now = { round: numberOf(answer, "round"), stage: numberOf(answer, "stage") };
  const place = `Cảnh Giới ${now.round + 1} cấp ${now.stage}`;
  if (answer.success === true) return now.round === before.round ? `Vũ Hóa thành công, tăng đến ${place}!` : "Vũ Hóa thành công, tăng 1 Cảnh Giới!";
  return now.stage === before.stage ? "Vũ Hóa thất bại!" : `Vũ Hóa thất bại, giảm xuống ${place}`;
}
/** A lost try is an ordinary answer here, so it is not read as a refusal. */
async function feather(session: Session, pet: Pet, call: string, ...more: readonly boolean[]): Promise<string | undefined> {
  const before = stageOf(pet);
  const answer = dict(await session.askPlain(call, idOf(pet), ...more));
  return learnFeather(session, pet, answer) ? resultWords(before, answer) : undefined;
}
export function learnFeather(session: Session, pet: Pet, answer: Dict): boolean {
  if (numberOf(answer, "pid") !== idOf(pet)) return false;
  session.keepPet(idOf(pet), { envoInfo: { ...dict(pet.envoInfo), round: numberOf(answer, "round"), stage: numberOf(answer, "stage") } });
  return true;
}
export const raise = (session: Session, pet: Pet, isSafe: boolean): Promise<string | undefined> => feather(session, pet, "toPetFeather", isSafe);
export const raiseByGold = (session: Session, pet: Pet): Promise<string | undefined> => feather(session, pet, "toPetFeatherNextStep");

export interface Contract { readonly type: number; readonly key: string; readonly name: string; readonly gives: string }
/** In the order of their numbers. */
export const CONTRACTS: readonly Contract[] = [{ type: 1, key: "hp", name: "HP", gives: "HP" }, { type: 2, key: "speed", name: "Tốc độ", gives: "Tốc" }, { type: 3, key: "physics", name: "Công VL", gives: "Công VL" }, { type: 4, key: "magic", name: "Công MP", gives: "Công MP" }];
export const TOP_CONTRACT = 50;
const HUNTER = CLASSES.indexOf("Thợ Săn");
export const levelOf = (self: Dict, { key }: Contract): number => Math.min(TOP_CONTRACT, numberOf(dict(self.contractPet), key));
export const expOf = (self: Dict, { key }: Contract): number => numberOf(dict(self.contractPet), `${key}Exp`);
/** The percentage a contract gives at a level. */
export function percentOf({ type }: Contract, level: number, hero: number, { contract }: FeatherData): number {
  const step = contract[level - 1];
  return step ? step.gives[type - 1]! + (hero === HUNTER ? step.extra[type - 1]! : 0) : 0;
}
async function sign(session: Session, call: string, one: Contract, ...more: readonly boolean[]): Promise<void> {
  learnContract(session, one, await session.ask(call, one.type, ...more));
}
export function learnContract(session: Session, { type, key }: Contract, answer: Dict): void {
  if (numberOf(answer, "type") !== type) return;
  session.learnSouls({ contractPet: { ...dict(session.self.contractPet), [key]: numberOf(answer, "newLvl"), [`${key}Exp`]: numberOf(answer, "newExp") } });
}
export const strengthen = (session: Session, one: Contract, buys: boolean): Promise<void> => sign(session, "contractPet", one, buys);
export const strengthenTen = (session: Session, one: Contract, buys: boolean): Promise<void> => sign(session, "contractPetTen", one, buys);
export const strengthenBought = (session: Session, one: Contract): Promise<void> => sign(session, "ensureBuyContractPet", one);
