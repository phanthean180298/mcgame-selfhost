/** A small box the player may put anywhere on the screen. It stays whole on the screen and keeps its place on this device. */
const KEY = "place-";
/** So far a press may slip and still counts as a press. */
const SLIP = 6;

type Point = readonly [x: number, y: number];
export function insideOf([x, y]: Point, box: { readonly width: number; readonly height: number }, screen: { readonly width: number; readonly height: number }): Point {
  const hold = (value: number, most: number): number => Math.max(0, Math.min(Math.max(0, most), value));
  return [hold(x, screen.width - box.width), hold(y, screen.height - box.height)];
}
export function keptPlace(words: string | null): Point | undefined {
  try {
    const place: unknown = JSON.parse(words ?? "null");
    return Array.isArray(place) && place.length === 2 && place.every(Number.isFinite) ? [Number(place[0]), Number(place[1])] : undefined;
  } catch { return undefined; }
}

/** Returns what puts the box back to its kept place. Call it whenever the box comes on the screen. */
export function makeDraggable(box: HTMLElement, name: string): () => void {
  let wanted = keptPlace(localStorage.getItem(KEY + name));
  let isDragged = false;
  const put = (): void => {
    if (!wanted || !box.isConnected) return;
    const [x, y] = insideOf(wanted, box.getBoundingClientRect(), { width: innerWidth, height: innerHeight });
    Object.assign(box.style, { left: `${x}px`, top: `${y}px`, right: "auto", bottom: "auto" });
  };
  box.style.touchAction = "none";
  box.addEventListener("pointerdown", (down) => {
    isDragged = false;
    if (down.button !== 0 || !down.isPrimary) return;
    const from = box.getBoundingClientRect();
    const watch = new AbortController();
    const { signal } = watch;
    addEventListener("pointermove", (move) => {
      if (move.pointerId !== down.pointerId) return;
      const [x, y] = [move.clientX - down.clientX, move.clientY - down.clientY];
      if (!isDragged && Math.hypot(x, y) < SLIP) return;
      isDragged = true;
      wanted = insideOf([from.left + x, from.top + y], from, { width: innerWidth, height: innerHeight });
      put();
    }, { signal });
    const end = (up: PointerEvent): void => {
      if (up.pointerId !== down.pointerId) return;
      watch.abort();
      if (isDragged) localStorage.setItem(KEY + name, JSON.stringify(wanted));
    };
    addEventListener("pointerup", end, { signal });
    addEventListener("pointercancel", end, { signal });
  });
  /** The end of a drag is no press on what lies under the pointer. A press by the keyboard has no pointer and always counts. */
  box.addEventListener("click", (event) => {
    if (!isDragged || event.detail === 0) return;
    isDragged = false;
    event.stopPropagation();
    event.preventDefault();
  }, true);
  addEventListener("resize", put);
  return put;
}
