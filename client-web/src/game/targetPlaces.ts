/** Where the faces of the target list stand: BattleTargetCanvas.as with the places of BattleStage.as. Theirs left, ours right, each column a character with its pet below it, in the order of the field from left to right. */
const FACE_STEP = 32;
const RIM = 2;
const OURS_LEFT = 170;
const PLACES = 20;
const COLUMNS = [[[4, 9], [2, 7], [0, 5], [1, 6], [3, 8]], [[13, 18], [11, 16], [10, 15], [12, 17], [14, 19]]] as const;

export interface FacePlace { readonly place: number; readonly left: number; readonly top: number }
/** Whoever was attacked by another player sees the field turned round, so that the own side is always the right one. */
export const facePlaces = (guest: boolean): readonly FacePlace[] => COLUMNS.flatMap((side, half) => side.flatMap((column, at) => column.map((seat, row) => ({
  place: guest ? (seat + PLACES / 2) % PLACES : seat, left: (half === 0 ? RIM : OURS_LEFT) + at * FACE_STEP, top: RIM + row * FACE_STEP,
}))));
