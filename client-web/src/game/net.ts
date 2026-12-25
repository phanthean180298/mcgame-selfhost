/** How good a connection is, with the limits, words and colours of the original. */
const STATES = [[50, "Rất tốt", "#66ff00"], [100, "Tốt", "#66ff00"], [300, "Bình Thường", "#ffba00"], [500, "Yếu", "#ffba00"], [Infinity, "Rất yếu", "#ff4a3a"]] as const;

export function netState(delay: number): { readonly name: string; readonly colour: string } {
  const [, name, colour] = STATES.find(([most]) => delay <= most) ?? STATES[STATES.length - 1]!;
  return { name, colour };
}
