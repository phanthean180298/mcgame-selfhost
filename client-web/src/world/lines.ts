/** Players who walk one behind the other, as the groups of the original do. */
export type Lines = readonly (readonly string[])[];

export const without = (lines: Lines, ids: readonly string[]): Lines => lines.map((line) => line.filter((id) => !ids.includes(id))).filter((line) => line.length > 1);
/** Puts a line in the place of every line its people were in. */
export const withLine = (lines: Lines, line: readonly string[]): Lines => (line.length > 1 ? [...without(lines, line), line] : without(lines, line));
/** Everybody who follows, with the one ahead. Those who are not on the map are passed over. */
export const pairsOf = (lines: Lines, isHere: (id: string) => boolean): readonly (readonly [id: string, ahead: string])[] =>
  lines.flatMap((line) => (isHere(line[0]!) ? line.filter(isHere) : []).flatMap((id, index, here) => (index === 0 ? [] : [[id, here[index - 1]!] as const])));
export const followsIn = (lines: Lines, id: string): boolean => lines.some((line) => line.indexOf(id) > 0);
