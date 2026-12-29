/** The signs over the heads of the people of a map. The server tells one only when it is asked, and it drops questions that come too fast, so they wait in a line. */
import type { Progress } from "./quests.ts";

/** A little less than the server lets through: ten at once, then five in a second. */
const AT_ONCE = 8;
const PAUSE = 230;

export class Signs {
  private here: readonly number[] = [];
  private waiting: readonly number[] = [];
  private left = AT_ONCE;
  private timer: ReturnType<typeof setInterval> | undefined;
  constructor(private readonly ask: (npc: number) => void) {}

  /** The people of a new map, the nearest first. */
  enter(npcs: readonly number[]): void {
    this.here = npcs;
    this.waiting = [];
    this.want(npcs);
  }
  /** Those who are not on this map have no sign to show. */
  want(npcs: readonly number[]): void {
    this.waiting = [...new Set([...npcs, ...this.waiting])].filter((npc) => this.here.includes(npc));
    this.send();
  }
  /** After a quest is over others may have a new one, so everybody is asked, the one who took it first. */
  changed(before: ReadonlyMap<number, Progress>, now: ReadonlyMap<number, Progress>): void {
    const over = [...before.values()].filter(({ id }) => !now.has(id)).map(({ npc }) => npc);
    const news = [...now.values()].filter(({ id, state }) => before.get(id)?.state !== state).map(({ npc }) => npc);
    if (over.length + news.length > 0) this.want([...over, ...news, ...(over.length > 0 ? this.here : [])]);
  }
  all(): void { this.want(this.here); }
  stop(): void {
    this.waiting = [];
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private send(): void {
    while (this.left > 0 && this.waiting.length > 0) {
      const [next, ...rest] = this.waiting;
      this.waiting = rest;
      this.left -= 1;
      this.ask(next!);
    }
    if (this.left < AT_ONCE) this.timer ??= setInterval(() => this.tick(), PAUSE);
  }
  private tick(): void {
    this.left = Math.min(AT_ONCE, this.left + 1);
    this.send();
    if (this.left < AT_ONCE) return;
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
