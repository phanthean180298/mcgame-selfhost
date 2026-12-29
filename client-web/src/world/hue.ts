/** How far the original turns a picture for a colorCode. ResManager.setColorCode keeps the turn as a whole number of radians, so a code below 58 changes nothing and all others end at one, two or three radians. */
const HALF_TURN = 180;

/** The turn in degrees: 0, 57, 115 or 172, with the sign of the code. */
export function turnOf(colorCode: number): number {
  const code = Number.isFinite(colorCode) ? Math.max(-HALF_TURN, Math.min(HALF_TURN, colorCode)) : 0;
  const radians = Math.trunc((code / HALF_TURN) * Math.PI);
  return Math.round((radians * HALF_TURN) / Math.PI) || 0;
}
export const hueFilter = (colorCode: number): string => {
  const turn = turnOf(colorCode);
  return turn === 0 ? "" : `hue-rotate(${turn}deg)`;
};
