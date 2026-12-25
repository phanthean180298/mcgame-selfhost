/** The fairies that guard a player: their numbers, feeding, growth, skills and looks. Worked out as in the original. */
export interface FairyData {
  readonly kinds: Readonly<Record<string, readonly [name: string, look: string, hue: number]>>;
  /** What fills them, and the books for them with the growth level each one asks for. */
  readonly food: readonly number[]; readonly books: Readonly<Record<string, number>>;
  readonly levels: readonly number[]; readonly growth: readonly number[]; readonly guides: readonly string[];
}
