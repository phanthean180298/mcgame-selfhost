/** The numbers of the pictures that lie under the content of the windows of the original. */
export const GROUNDS = {
  ghostHigh: 3340, ghostOpen: 3341, match: 3332, course: 3338, courseSteps: 3334, fair: 723, medals: 207, medalsLit: 208, explorer: 1071,
  heart: 710, heartUp: 711, heartPlaces: 717, heartPlace: 716, heartPairs: 718, heartFall: 707, heartUpright: 708, heartRise: 709,
  imprint: 3342, imprintPage: 3700, imprintPiece: 3701, imprintGold: 3702, imprintBlue: 3703, imprintRose: 3704,
  spirit: 673, evolveChosen: 213, bosses: 490, signIn: 883, stars: 11,
} as const;
export type Ground = keyof typeof GROUNDS;
const FIRST = 4130220000000;
export const groundCode = (picture: number): number => FIRST + picture;
export const groundFile = (picture: number): string => `ui/UI_GLOBAL_${String(picture).padStart(6, "0")}.png`;
