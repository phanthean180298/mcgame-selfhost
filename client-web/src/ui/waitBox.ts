/** The box of the original that asks for patience: words and a bar that fills up. */
import { make } from "./dom.ts";

const STEP = 500;
export function waitBox(ui: HTMLElement, words: string, seconds: number, done: () => void): void {
  const bar = Object.assign(make("progress"), { max: seconds, value: 0 });
  const box = make("section", "wait-box", make("p", "", words), bar);
  box.role = "status";
  const start = Date.now();
  const beat = setInterval(() => {
    const gone = (Date.now() - start) / 1000;
    bar.value = Math.min(seconds, gone);
    if (gone < seconds) return;
    clearInterval(beat);
    box.remove();
    done();
  }, STEP);
  ui.append(box);
}
