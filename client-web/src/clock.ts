/** Timers that keep their pace when the player looks at another tab, so that fights and walks go on. */
type Stop = () => void;
interface Waiting { readonly run: () => void; readonly again: boolean }
const waiting = new Map<number, Waiting>();
let last = 0;
let worker: Worker | undefined;

function helper(): Worker | undefined {
  if (worker || typeof Worker === "undefined") return worker;
  worker = new Worker(new URL("./clock.worker.ts", import.meta.url), { type: "module" });
  worker.addEventListener("message", ({ data }: MessageEvent<number>) => {
    const one = waiting.get(data);
    if (!one) return;
    if (!one.again) waiting.delete(data);
    one.run();
  });
  return worker;
}
function start(run: () => void, time: number, again: boolean): Stop {
  const other = helper();
  if (!other) {
    const timer = again ? setInterval(run, time) : setTimeout(run, time);
    return () => clearTimeout(timer);
  }
  last += 1;
  const id = last;
  waiting.set(id, { run, again });
  other.postMessage({ id, time, again });
  return () => { if (waiting.delete(id)) other.postMessage({ id }); };
}
export const later = (run: () => void, time: number): Stop => start(run, time, false);
export const every = (run: () => void, time: number): Stop => start(run, time, true);
export const pause = (time: number): Promise<void> => new Promise((done) => { later(done, time); });

/** Runs only while the page is hidden, when the browser draws nothing and asks for no pictures. */
export function whileHidden(run: () => void, time: number, changed: (hidden: boolean) => void): void {
  let stop: Stop | undefined;
  const look = (): void => {
    stop?.();
    stop = document.hidden ? every(run, time) : undefined;
    changed(document.hidden);
  };
  document.addEventListener("visibilitychange", look);
  look();
}
