/** What is told about a map before one goes there. The levels are those of the monsters on that map, never of the player. */
export interface Roamer { readonly name: string; readonly look: string; readonly from: number; readonly to: number }
export interface MapTip { readonly level: number; readonly safe: boolean; readonly info: string; readonly roamers: readonly Roamer[] }
export type MapTips = Readonly<Record<string, MapTip>>;
export const levelsOf = ({ from, to }: Roamer): string => (from === to ? `Cấp ${from}` : `Cấp ${from}-${to}`);
