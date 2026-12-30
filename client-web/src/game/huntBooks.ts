/** Places of the food and the books in the window "Shop Sách Đa Dụng". Every kind has one row: 1, 3, 6 and 12 hours. */
export const LENGTHS = [1, 3, 6, 12] as const;
export const HOURS = LENGTHS.length;
export const [STEP_X, STEP_Y, HEAD] = [126, 45, 20];

/** Where each thing stands: its row of the kind, and its column. On an upright phone two stand side by side. */
export function placeOf(index: number, across: number): { readonly left: number; readonly top: number } {
  const [kind, hour] = [Math.floor(index / HOURS), index % HOURS];
  const tall = HEAD + Math.ceil(HOURS / across) * STEP_Y;
  return { left: (hour % across) * STEP_X, top: kind * tall + HEAD + Math.floor(hour / across) * STEP_Y };
}
