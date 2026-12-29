/** The numbers of the pictures that lie under the content of the windows of the original. */
export const GROUNDS = {
  ghostHigh: 3340, ghostOpen: 3341, match: 3332, course: 3338, courseSteps: 3334, fair: 723, medals: 207, medalsLit: 208, explorer: 1071,
  heart: 710, heartUp: 711, heartPlaces: 717, heartPlace: 716, heartPairs: 718,
  imprint: 3342, imprintPage: 3700, imprintPiece: 3701, imprintGold: 3702, imprintBlue: 3703, imprintRose: 3704,
  spirit: 673, spiritArrow: 692, obsidian: 599, evolveChosen: 213, talentLimit: 216, bosses: 490, signIn: 883, stars: 11,
} as const;
export type Ground = keyof typeof GROUNDS;
const FIRST = 4130220000000;
/** The joints of the heart window: upright, rising or falling, in the colour of the combination that uses them (0 is none). */
const JOINTS = [[708, 1028, 908, 1018, 808, 1038], [709, 1029, 909, 1019, 809, 1037], [707, 1027, 907, 1017, 807, 1039]] as const;
export type Way = 0 | 1 | 2;
export const heartJoint = (way: Way, combo: number): number => JOINTS[way][combo] ?? JOINTS[way][0];
/** The sign of each of the five vessels, in one of five colours by level. */
const [FIRST_SIGN, SIGNS, VESSELS] = [727, 5, 5];
export const heartSign = (vessel: number, level: number): number => FIRST_SIGN + vessel * SIGNS + ((level - 1) % SIGNS);
/** The ten small figures of the obsidian window, and what lies over them: done, open or locked, in the first and the second stage. */
export const OBSIDIAN_SMALL = [588, 589, 590, 591, 592, 593, 594, 595, 596, 598] as const;
export const OBSIDIAN_SIGNS = { 1: { done: 601, open: 600, shut: 602 }, 2: { done: 3002, open: 3001, shut: 601 } } as const;
export const MORE_GROUNDS: readonly number[] = [...OBSIDIAN_SMALL, ...Object.values(OBSIDIAN_SIGNS).flatMap((signs) => Object.values(signs)), ...JOINTS.flat(), ...Array.from({ length: VESSELS * SIGNS }, (_, index) => FIRST_SIGN + index)];
export const groundCode = (picture: number): number => FIRST + picture;
export const groundFile = (picture: number): string => `ui/UI_GLOBAL_${String(picture).padStart(6, "0")}.png`;
