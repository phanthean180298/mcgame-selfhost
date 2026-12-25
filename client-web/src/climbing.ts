/** Climbs for the automatic player: goes to the keeper, asks how far one came, and fights the next floor until the monsters are too strong. */
import { beatenIn, Corridor, guardOf, isRoom, nextFloor, nextTrial, owedOf, roomOf, Tower, type Climb } from "./game/climbs.ts";
import { numberOf } from "./game/hero.ts";
import type { Session } from "./game/session.ts";

/** What a climb needs from the automatic player. */
export interface Hands {
  readonly session: Session;
  readonly map: () => number;
  say(words: string): void;
  ask<Answer>(name: string, call: () => Promise<Answer>): Promise<Answer>;
  /** For what the server does without an answer. Hears a refusal, and goes on once something happened. */
  order(name: string, call: () => Promise<unknown>): Promise<void>;
  walkTo(npc: number): Promise<void>;
  /** Waits until another map is open. */
  arrive(from: number): Promise<void>;
  /** Waits for the fight to open and to end. */
  fight(late: string): Promise<void>;
}

export class Climbing {
  private readonly tried = new Map<Climb, number>();
  private readonly asked = new Set<number>();

  /** One step. False when there is nothing more to climb in this run. */
  async step(climb: Climb, hands: Hands): Promise<boolean> {
    if (climb === "tower") return this.tower(hands);
    return climb === "corridor" ? this.corridor(hands) : this.trials(hands);
  }
  /** The same floor again means the last fight was not won. */
  private next(climb: Climb, beaten: number, { session, say }: Hands): number | undefined {
    const floor = nextFloor(climb, beaten, numberOf(session.self, "level"));
    if (floor === undefined || this.tried.get(climb) !== floor) return floor;
    say(`Chưa thắng được tầng ${floor}, không đánh tiếp.`);
    return undefined;
  }
  private async beaten({ session, ask }: Hands, func: string): Promise<number> {
    const beaten = beatenIn(await ask("choose", () => session.askKeeper(func)));
    if (beaten === undefined) throw new Error("Chưa đọc được số tầng đã vượt.");
    return beaten;
  }
  private async go({ session, order, arrive, map }: Hands, func: string): Promise<void> {
    const from = map();
    await order("choose", () => session.choose(func));
    await arrive(from);
  }

  private async tower(hands: Hands): Promise<boolean> {
    const { session, map, say, order, walkTo, fight } = hands;
    if (map() !== Tower.hall) {
      say("Vào Ảo Ma Tháp…");
      await walkTo(Tower.porter);
      await this.go(hands, Tower.enter);
      return true;
    }
    await walkTo(Tower.keeper);
    const floor = this.next("tower", await this.beaten(hands, Tower.ask), hands);
    if (floor === undefined) { await this.go(hands, Tower.leave); return false; }
    say(`Ảo Ma Tháp: đánh tầng ${floor}`);
    await order("choose", () => session.choose(Tower.fight));
    await fight(`Không mở được trận ở tầng ${floor}.`);
    this.tried.set("tower", floor);
    return true;
  }
  /** The daily bag is given at the gate, so one goes back there in the end. */
  private async corridor(hands: Hands): Promise<boolean> {
    const { session, map, say, order, walkTo, fight } = hands;
    const inside = isRoom(map());
    await walkTo(inside ? guardOf(map()) : Corridor.gate);
    const floor = this.next("corridor", await this.beaten(hands, Corridor.ask), hands);
    if (floor === undefined) {
      if (inside) { await this.go(hands, Corridor.leave); return true; }
      say("Hành Lang Vô Tận: nhận thưởng hằng ngày");
      await order("choose", () => session.choose(Corridor.award));
      return false;
    }
    if (!inside) { say("Vào Hành Lang Vô Tận…"); await this.go(hands, Corridor.enter); return true; }
    if (map() !== roomOf(floor)) { await this.go(hands, Corridor.next); return true; }
    say(`Hành Lang Vô Tận: đánh tầng ${floor}`);
    await order("choose", () => session.choose(Corridor.fight));
    await fight(`Không mở được trận ở tầng ${floor}.`);
    this.tried.set("corridor", floor);
    return true;
  }
  private async trials({ session, say, ask, order, fight }: Hands): Promise<boolean> {
    const trials = await ask("trials", () => session.trials());
    const owed = owedOf(trials).find((floor) => !this.asked.has(floor));
    if (owed !== undefined) {
      this.asked.add(owed);
      say(`Vùng Đất Rèn Luyện: nhận thưởng tầng ${owed}`);
      await order("trials award", () => session.takeTrial(owed));
      return true;
    }
    const floor = nextTrial(trials, numberOf(session.self, "level"));
    if (floor === undefined) return false;
    say(`Vùng Đất Rèn Luyện: đánh tầng ${floor}, còn ${trials.left} lượt`);
    await order("trials fight", () => session.startTrial(floor));
    await fight(`Không mở được trận ở tầng ${floor}.`);
    return true;
  }
}
