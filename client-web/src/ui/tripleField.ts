/** "Tiêu trừ khoái lạc" on its map: draws the field, plays what bursts and moves up, and offers the orders of the original. */
import { dict, type Dict } from "../game/battle.ts";
import type { Session } from "../game/session.ts";
import { besides, changeOf, doorOf, fieldOf, insideOf, turnOf, type Field, type Monster, type TripleData, type Turn } from "../game/triple.ts";
import type { Value } from "../net/channel.ts";
import type { Pieces } from "../world/pieces.ts";
import { tripleData } from "./data.ts";
import { showCombo } from "./combo.ts";
import type { Conversation } from "./talk.ts";
import { TurnBox } from "./turnBox.ts";

/** Dots in a second, from the 2 dots of the original in 40 ms. */
const PACE = 50;
const LOOK_AGAIN = 120;

export class TripleField {
  private field: Field = new Map();
  private steps: readonly Dict[] = [];
  private after: Turn | undefined;
  private chain = 0;
  private direction = 1;
  private timer = 0;
  private readonly box: TurnBox;

  constructor(private readonly session: Session, private readonly pieces: Pieces, private readonly talk: Conversation, ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.box = new TurnBox(ui, (kind) => session.sendOnly("tripleTownChangeTurn", kind), () => session.sendOnly("tripleTownSyncTrunInfo"));
    this.hear("tripleTwonSync", (news, data) => this.begin(dict(dict(news).plaza), data));
    this.hear("onTripleKill", (news, data) => { if (this.field.size === 0) return; this.steps = [...this.steps, dict(news)]; if (!this.timer) this.next(data); });
    this.hear("onSwapTripleNpc", (news, data) => { for (const one of [dict(news).tripleNpc, dict(news).swapNpc]) this.move(insideOf(one ?? null, data)); });
    this.hear("tripleTownBattleEnd", (news) => { this.turnTo(Number(dict(news).npcDir)); this.drop(Number(dict(news).instId)); });
    this.hear("tripleTwonTurnInfo", (news) => { if (this.field.size > 0) this.showTurn(turnOf(dict(news))); });
  }
  /** The map is left. */
  end(): void {
    clearInterval(this.timer);
    [this.timer, this.steps, this.chain, this.after, this.field] = [0, [], 0, undefined, new Map()];
    this.box.close();
  }
  /** Offers what can be done with a monster. Answers whether it is one of this field. */
  meet(id: number): boolean {
    const one = this.field.get(id);
    if (!one) return false;
    if (!one.inside) return true;
    this.talk.offer({ npc: one.kind, name: one.name, words: "", rows: [
      { words: "Tiêu diệt", press: () => this.order(() => this.session.sendOnly("tripleTownNpcBattle", id)) },
      { words: "Giao nộp", press: () => this.order(() => this.offerPlaces(one)) },
      { words: "Hủy bỏ", press: () => undefined },
    ] });
    return true;
  }
  private offerPlaces({ id, kind, name }: Monster): void {
    if (this.field.get(id)?.busy) return;
    this.talk.offer({ npc: kind, name, words: "", rows: besides(this.field, id).map((other) => ({ words: `Đổi vị trí： với “${other.name}”`, press: () => this.order(() => this.session.sendOnly("tripleTownNpcSwap", id, other.id)) })) });
  }
  private order(act: () => void): void {
    if (this.timer) return this.tell("Đợi NPC di chuyển xong hãy thao tác tiếp~~");
    act();
  }
  private hear(call: string, act: (news: Value, data: TripleData) => void): void {
    this.session.listen(call, (news) => { tripleData().then((data) => { act(news ?? null, data); }).catch((error: unknown) => console.warn("The field could not be drawn.", error)); });
  }
  private begin(plaza: Dict, data: TripleData): void {
    for (const id of this.field.keys()) this.pieces.take(id);
    this.end();
    this.field = fieldOf(plaza, data);
    const turn = turnOf(plaza);
    this.direction = turn.direction;
    for (const one of this.field.values()) this.pieces.put(one, data.kinds, turn.direction);
    this.showTurn(turn);
  }
  private next(data: TripleData): void {
    const [step, ...rest] = this.steps;
    if (!step) return;
    this.steps = rest;
    const after = fieldOf(step, data);
    this.turnTo(Number(step.oldDir) || this.direction);
    const { gone, moved, come } = changeOf(this.field, after);
    this.chain += 1;
    if (this.chain > 1) showCombo(this.chain - 1);
    for (const { id } of gone) this.pieces.burst(id);
    for (const { id, at } of moved) this.pieces.walk(id, [at], PACE);
    for (const one of come) this.pieces.put(one, data.kinds, this.direction, doorOf(one, this.direction, data), PACE);
    this.field = after;
    this.after = turnOf(step);
    this.timer ||= window.setInterval(() => { if (!this.pieces.moving) this.settle(data); }, LOOK_AGAIN);
  }
  /** Everybody stands: the next step, or the player may act again. */
  private settle(data: TripleData): void {
    if (this.after) this.showTurn(this.after);
    this.after = undefined;
    if (this.steps.length > 0) return this.next(data);
    clearInterval(this.timer);
    [this.timer, this.chain] = [0, 0];
    this.tell("Đã có thể thao tác được rồi~~");
  }
  private move(one: Monster | undefined): void {
    if (!one || !this.field.has(one.id)) return;
    this.field = new Map([...this.field, [one.id, one]]);
    this.pieces.walk(one.id, [one.at], PACE);
  }
  private drop(id: number): void {
    this.field = new Map([...this.field].filter(([one]) => one !== id));
    this.pieces.burst(id);
  }
  private showTurn(turn: Turn): void {
    this.turnTo(turn.direction);
    this.box.show(turn);
  }
  private turnTo(direction: number): void {
    if (!direction || direction === this.direction) return;
    this.direction = direction;
    for (const { id, inside } of this.field.values()) if (inside) this.pieces.face(id, direction);
  }
}
