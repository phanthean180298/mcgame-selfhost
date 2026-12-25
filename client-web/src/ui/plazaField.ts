/** "Quảng Trường Kỳ Thạch" on its map: stones roll along the spiral, burst where three of a colour meet, and can be beaten, opened or painted. */
import { dict, listOf } from "../game/battle.ts";
import { beat, CHEST, COLORS, MINE, packed, plazaOf, reachesEnd, reap, rollIn, routeOf, rowSpot, stoneOf, waitingSpot, type Plaza, type PlazaData, type Row, type Stone } from "../game/plaza.ts";
import type { Spot } from "../game/field.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import type { Pieces } from "../world/pieces.ts";
import { showCombo } from "./combo.ts";
import { plazaData } from "./data.ts";
import type { Conversation } from "./talk.ts";

/** Dots in a second, from the 10 dots of the original in 40 ms. */
const PACE = 250;
const LOOK_AGAIN = 100;

export class PlazaField {
  private plaza: Plaza | undefined;
  private chain = 0;
  private timer = 0;
  /** Stones beaten while the row rolls. They burst when it stands. */
  private beaten: readonly number[] = [];
  /** The points or the team have changed. */
  onChange: () => void = () => undefined;

  constructor(private readonly session: Session, private readonly pieces: Pieces, private readonly talk: Conversation, private readonly tell: (words: string) => void) {
    this.hear("onGetHulaData", (news, data) => this.begin(plazaOf(dict(news).tData ?? null), data));
    this.hear("onHulaPop", (news, data) => this.roll(listOf(dict(news).pre).map(stoneOf), data));
    this.hear("onHulaBattleEnd", (news) => { if (dict(news).isWin) this.hit(Number(dict(dict(news).obj).index)); });
    this.hear("onHulaChange", (news, data) => this.paint(Number(dict(news).index), Number(dict(news).targetNPCId), data));
    this.hear("onHulaNPCAward", (news) => this.open(Number(dict(news).index)));
  }
  get standing(): Plaza | undefined { return this.plaza; }
  /** The map is left. */
  end(): void {
    clearInterval(this.timer);
    [this.timer, this.chain, this.beaten, this.plaza] = [0, 0, [], undefined];
    this.onChange();
  }
  /** Offers what can be done with a stone. Answers whether it is one of this field. */
  meet(id: number): boolean {
    if (!this.plaza) return false;
    const stone = packed(this.plaza.row).find((one) => one.id === id);
    if (!stone) return this.plaza.waiting.some((one) => one.id === id);
    if (this.timer) return true;
    const [words, order, call] = stone.kind === CHEST ? ["Trong bụng ta cũng có bảo bối rất lớn nà~~ Muốn không~~", "Nhận", "hulaNpcAward"] : ["Nhảy đi! Tiến lên! Hãy cùng đẩy đến Kỳ Thạch Bảo Bảo~~", "Chịu chết đi", "hulaAskBattle"];
    const isMine = stone.kind === MINE;
    this.offer(stone, isMine ? "Tiếng nổ quanh ta thật vui tai~~" : words!, [
      { words: isMine ? "Kíp nổ" : order!, press: () => this.session.sendOnly(call!, id) },
      { words: "Đổi", press: () => this.offer(stone, words!, COLORS.map(([color, number]) => ({ words: color, press: () => this.session.sendOnly("hulaChangeColor", id, number) }))) },
    ]);
    return true;
  }
  private offer({ kind }: Stone, words: string, rows: readonly { readonly words: string; readonly press: () => void }[]): void {
    plazaData().then(({ kinds }) => this.talk.offer({ npc: kind, name: kinds[kind]?.name ?? "", words, rows: [...rows, { words: "Hủy bỏ", press: () => undefined }] })).catch((error: unknown) => console.warn("The words of a stone could not be read.", error));
  }
  private hear(call: string, act: (news: Value, data: PlazaData) => void): void {
    this.session.listen(call, (news) => { plazaData().then((data) => { act(news ?? null, data); this.onChange(); }).catch((error: unknown) => console.warn("The stones could not be drawn.", error)); });
  }
  private begin(plaza: Plaza, data: PlazaData): void {
    for (const { id } of [...packed(this.plaza?.row ?? []), ...(this.plaza?.waiting ?? [])]) this.pieces.take(id);
    this.end();
    this.plaza = plaza;
    plaza.row.forEach((stone, index) => { if (stone && !stone.isDead) this.put(stone, rowSpot(data, index, plaza.row.length), data); });
    this.putWaiting(plaza.waiting, data);
  }
  private put(stone: Stone, at: Spot, data: PlazaData): void {
    const kind = data.kinds[stone.kind];
    if (kind) this.pieces.put({ id: stone.id, kind: stone.kind, name: `${kind.name}${stone.order}`, at, sign: 0 }, data.kinds, 0);
  }
  private putWaiting(stones: readonly Stone[], data: PlazaData): void { stones.forEach((stone, index) => { if (!stone.isDead) this.put(stone, waitingSpot(data, index), data); }); }
  private roll(waiting: readonly Stone[], data: PlazaData): void {
    const { plaza } = this;
    if (!plaza || plaza.isOver) return;
    this.tell("Bắt đầu luân chuyển!");
    clearInterval(this.timer);
    this.chain = 0;
    const row = rollIn(plaza);
    const come = row.length - plaza.row.length;
    this.plaza = { ...plaza, waiting };
    this.move(row, new Map(row.flatMap((stone, index) => (stone ? [[stone.id, index - come] as const] : []))), data);
  }
  /** Everybody closes up, from the place it has now. */
  private move(row: Row, places: ReadonlyMap<number, number>, data: PlazaData): void {
    const stones = packed(row);
    stones.forEach(({ id }, index) => { const route = routeOf(data, places.get(id) ?? index, index); if (route.length > 0) this.pieces.walk(id, route, PACE); });
    this.plaza = { ...this.plaza!, row };
    this.timer = window.setInterval(() => { if (this.pieces.moving) return; clearInterval(this.timer); this.settle(data); this.onChange(); }, LOOK_AGAIN);
  }
  private settle(data: PlazaData): void {
    const plaza = this.plaza!;
    if (reachesEnd(plaza.row)) { this.plaza = { ...plaza, row: packed(plaza.row), isOver: true }; this.timer = 0; return this.tell("Kết thúc!"); }
    const { row, gone, earned } = reap(plaza.row, this.chain);
    if (gone.length === 0) return this.rest(data);
    this.chain += 1;
    showCombo(this.chain);
    for (const { id } of gone) this.pieces.burst(id);
    this.plaza = { ...plaza, points: { ...plaza.points, total: plaza.points.total + earned, chained: plaza.points.chained + earned, longest: Math.max(plaza.points.longest, this.chain) } };
    this.move(row, new Map(packed(plaza.row).map(({ id }, index) => [id, index])), data);
  }
  /** The row stands, and the player may act again. */
  private rest(data: PlazaData): void {
    const plaza = this.plaza!;
    this.timer = 0;
    this.plaza = { ...plaza, row: packed(plaza.row) };
    this.putWaiting(plaza.waiting, data);
    this.tell("Hết vòng, trò chơi tiếp tục!");
    const { beaten } = this;
    this.beaten = [];
    for (const id of beaten) this.hit(id);
  }
  private hit(id: number): void {
    if (!this.plaza) return;
    if (this.timer) { this.beaten = [...this.beaten, id]; return; }
    const { row, gone, earned } = beat(this.plaza.row, id);
    for (const one of gone) this.pieces.burst(one.id);
    const { points } = this.plaza;
    this.plaza = { ...this.plaza, row, points: { ...points, total: points.total + earned, beaten: points.beaten + earned } };
  }
  /** An opened chest gives no points. */
  private open(id: number): void {
    if (!this.plaza) return;
    this.pieces.burst(id);
    this.plaza = { ...this.plaza, row: this.plaza.row.map((stone) => (stone?.id === id ? { ...stone, isDead: true } : stone)) };
  }
  private paint(id: number, kind: number, data: PlazaData): void {
    const { plaza } = this;
    if (!plaza) return;
    const row = plaza.row.map((stone) => (stone?.id === id ? { ...stone, kind } : stone));
    const index = row.findIndex((stone) => stone?.id === id);
    this.plaza = { ...plaza, row };
    if (index >= 0 && !row[index]!.isDead) this.put(row[index]!, rowSpot(data, index, row.length), data);
  }
}
