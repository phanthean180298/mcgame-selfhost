/** Counts time apart from the page: a browser slows the timers of a hidden page down, but not those in here. */
interface Wish { readonly id: number; readonly time?: number; readonly again?: boolean }
const running = new Map<number, ReturnType<typeof setTimeout>>();
self.addEventListener("message", ({ data: { id, time, again } }: MessageEvent<Wish>) => {
  clearTimeout(running.get(id));
  running.delete(id);
  if (time === undefined) return;
  running.set(id, again ? setInterval(() => self.postMessage(id), time) : setTimeout(() => { running.delete(id); self.postMessage(id); }, time));
});
