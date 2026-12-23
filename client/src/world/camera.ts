import { clamp, type Point, type Size } from "./geometry.ts";

/** Map units seen from top to bottom on a phone held sideways. */
const VIEW_HEIGHT = 620;

/** Map units kept free around the map, so that its edges do not end up under the buttons and labels. */
const MARGIN = { top: 170, bottom: 110, side: 40 };

export interface Camera {
  readonly scale: number;
  /** Screen position of the map's top left corner. */
  readonly offset: Point;
}

const axis = (focus: number, screen: number, length: number, before: number, after: number): number => {
  const spare = screen - before - length - after;
  return spare >= 0 ? before + spare / 2 : before + clamp(screen / 2 - before - focus, spare, 0);
};

/** Keeps `focus` in the middle without showing more than a margin beyond the map's edge. */
export function cameraFor(focus: Point, screen: Size, map: Size): Camera {
  const scale = clamp(Math.min(screen.width, screen.height) / VIEW_HEIGHT, 0.5, 1.6);
  const side = MARGIN.side * scale;
  return {
    scale,
    offset: {
      x: axis(focus.x * scale, screen.width, map.width * scale, side, side),
      y: axis(focus.y * scale, screen.height, map.height * scale, MARGIN.top * scale, MARGIN.bottom * scale),
    },
  };
}

export const toMap = (screenPoint: Point, camera: Camera): Point => ({
  x: (screenPoint.x - camera.offset.x) / camera.scale,
  y: (screenPoint.y - camera.offset.y) / camera.scale,
});
