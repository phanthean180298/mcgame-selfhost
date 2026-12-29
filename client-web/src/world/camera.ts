/** Where the map is looked at. The player stands in the middle, or, with "Nhân vật ở giữa" off, the map waits until the walk is over and then glides after. */
export interface Followed { readonly x: number; readonly y: number; readonly walking: boolean }
type Point = readonly [x: number, y: number];
/** The part of the half view a walker may cross before the map goes along. */
const FREE = 0.7;
const GLIDE = 4;

export class Camera {
  private at: Point | undefined;
  /** A new map starts with the player in the middle. */
  forget(): void { this.at = undefined; }
  follow({ x, y, walking }: Followed, isCentred: boolean, [width, height]: Point, seconds: number): Point {
    const [across, down] = [(width / 2) * FREE, (height / 2) * FREE];
    const last = this.at;
    if (isCentred || !last || Math.abs(x - last[0]) > width || Math.abs(y - last[1]) > height) return (this.at = [x, y]);
    const near = (value: number, middle: number, free: number): number => Math.min(Math.max(value, middle - free), middle + free);
    const part = walking ? 0 : 1 - Math.exp(-seconds * GLIDE);
    return (this.at = [near(last[0] + (x - last[0]) * part, x, across), near(last[1] + (y - last[1]) * part, y, down)]);
  }
}
