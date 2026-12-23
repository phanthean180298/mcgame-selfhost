import { clampToMap, distance, type Point } from "../world/geometry.ts";
import type { WorldView } from "../world/view.ts";
import type { World } from "../world/world.ts";

const GATE_TAP_RADIUS = 80;
/** A gate is drawn above its point. */
const GATE_CENTRE_HEIGHT = 60;
const STEER_EVERY_MS = 120;
const KEY_REACH = 200;
/** A finger that shakes less than this is a tap, not a drag. */
const DRAG_FROM_PX = 14;
const KEYS: Readonly<Record<string, Point>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

export interface WorldInput {
  /** Called on every frame while the world is live, to follow a held finger or key. */
  steer(now: number): void;
  destroy(): void;
}

export function worldInput(host: HTMLElement, world: () => World, view: () => WorldView | undefined): WorldInput {
  let finger: { id: number; from: Point; at: Point; isDragging: boolean } | undefined;
  let keys: ReadonlySet<string> = new Set();
  let steeredAt = 0;
  const listening = new AbortController();
  const { signal } = listening;

  const pointOf = (event: PointerEvent): Point => {
    const box = host.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const tap = (at: Point): void => {
    const target = view()?.toMap(at);
    if (!target) return;
    const gate = world().map.gates.find(
      ({ x, y }) => Math.hypot(x - target.x, y - GATE_CENTRE_HEIGHT - target.y) <= GATE_TAP_RADIUS,
    );
    if (gate) world().passGate(gate.id);
    else world().walkTo(target);
  };
  host.addEventListener("pointerdown", (event) => {
    if (finger || event.button !== 0) return;
    host.focus({ preventScroll: true });
    host.setPointerCapture(event.pointerId);
    const at = pointOf(event);
    finger = { id: event.pointerId, from: at, at, isDragging: false };
    tap(at);
  }, { signal });
  host.addEventListener("pointermove", (event) => {
    if (finger?.id !== event.pointerId) return;
    const at = pointOf(event);
    finger = { ...finger, at, isDragging: finger.isDragging || distance(finger.from, at) > DRAG_FROM_PX };
  }, { signal });
  const release = (event: PointerEvent): void => {
    if (finger?.id === event.pointerId) finger = undefined;
  };
  host.addEventListener("pointerup", release, { signal });
  host.addEventListener("pointercancel", release, { signal });
  host.addEventListener("keydown", (event) => {
    if (!KEYS[event.key]) return;
    event.preventDefault();
    keys = new Set(keys).add(event.key);
  }, { signal });
  const dropKeys = (gone: (key: string) => boolean): void => {
    const left = new Set([...keys].filter((key) => !gone(key)));
    if (keys.size > 0 && left.size === 0) world().stop();
    keys = left;
  };
  host.addEventListener("keyup", (event) => dropKeys((key) => key === event.key), { signal });
  host.addEventListener("blur", () => dropKeys(() => true), { signal });

  return {
    steer(now) {
      if (now - steeredAt < STEER_EVERY_MS) return;
      steeredAt = now;
      const held = finger?.isDragging && view()?.toMap(finger.at);
      if (held) return world().walkTo(held);
      const { at } = world().me;
      const push = [...keys].reduce<Point>(
        (sum, key) => ({ x: sum.x + (KEYS[key]?.x ?? 0), y: sum.y + (KEYS[key]?.y ?? 0) }),
        { x: 0, y: 0 },
      );
      if (push.x === 0 && push.y === 0) return;
      world().walkTo(clampToMap({ x: at.x + push.x * KEY_REACH, y: at.y + push.y * KEY_REACH }, world().map));
    },
    destroy: () => listening.abort(),
  };
}
