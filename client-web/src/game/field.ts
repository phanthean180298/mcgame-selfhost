/** What the events played on a map share: creatures by their number in the original, and where each one stands. */
export type Spot = readonly [x: number, y: number];
export type Kinds = Readonly<Record<string, { readonly name: string; readonly look: string }>>;
/** One creature on the field. */
export interface Piece { readonly id: number; readonly kind: number; readonly name: string; readonly at: Spot; /** Kind of the sign over the head, 0 without. */ readonly sign: number }
