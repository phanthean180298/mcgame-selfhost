/** Where a tip stands: right below the mouse, on its other side where the screen ends, and above a finger. */
interface Point { readonly x: number; readonly y: number }
interface Size { readonly width: number; readonly height: number }
/** The distances of the original. */
const [RIGHT, BELOW, LEFT] = [30, 10, 10];
const [EDGE, FINGER] = [4, 28];

export function spotFor({ x, y }: Point, tip: Size, screen: Size, touch: boolean): { readonly left: number; readonly top: number } {
  const within = (value: number, size: number, most: number): number => Math.round(Math.max(EDGE, Math.min(value, most - size - EDGE)));
  if (touch) {
    const above = y - FINGER - tip.height;
    return { left: within(x - tip.width / 2, tip.width, screen.width), top: within(above >= EDGE ? above : y + FINGER, tip.height, screen.height) };
  }
  const fits = x + RIGHT + tip.width + EDGE <= screen.width;
  return { left: within(fits ? x + RIGHT : x - LEFT - tip.width, tip.width, screen.width), top: within(y + BELOW, tip.height, screen.height) };
}
