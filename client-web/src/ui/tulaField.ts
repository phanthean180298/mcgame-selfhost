/** "Chiến Trường Tula" on its map: soldiers march along three lanes, towers and castles lose life, and a tap attacks. */
import { dict, listOf, type Dict } from "../game/battle.ts";
import type { Session } from "../game/session.ts";
import { barColor, CASTLE_HP, faceOf, goalOf, marchedOf, Side, unitOf, unitsIn, type Role, type TulaData, type Unit } from "../game/tula.ts";
import type { Value } from "../net/channel.ts";
import type { Pieces } from "../world/pieces.ts";
import { tulaData } from "./data.ts";

/** A soldier the server has stopped hurries to its place. */
const HURRY = 375;
const ROLES: readonly Role[] = ["ground", "tower", "center", "soldier"];

export class TulaField {
  private units: ReadonlyMap<number, Unit> = new Map();
  /** Life of the two castles. The three pictures of a castle share it. */
  private castles: readonly [number, number] = [CASTLE_HP, CASTLE_HP];
  private isPlaying = false;

  constructor(private readonly session: Session, private readonly pieces: Pieces, private readonly tell: (words: string) => void) {
    this.hear("onGetDotaData", (news, data) => this.begin(dict(dict(news).tData), Number(dict(news).nt), data));
    this.hear("onGetDotaRefreshNpc", (news, data) => this.wave(dict(news), data));
    this.hear("onDotaSynchroData", (news, data) => this.renew(dict(news), data));
    this.hear("onDotaNpcBattleWithPlayerStart", (news, data) => this.stand(unitOf(dict(news).npcData ?? null, "soldier", data), data));
    this.hear("onDotaNpcBattleWithPlayerEnd", (news, data) => this.tend(unitOf(dict(news).npcData ?? null, "soldier", data), data));
    this.hear("onDotaTowerBattleWithPlayerEnd", (news, data) => this.tend(unitOf(dict(news).towerData ?? null, "tower", data), data));
    this.hear("onDotaCenterBattleWithPlayerEnd", (news) => this.wound(Number(dict(news).group), Number(dict(news).lefthp)));
    this.hear("onDotaGameEnd", (news) => this.finish(Number(dict(news).HPA), Number(dict(news).HPB)));
  }
  end(): void { [this.units, this.isPlaying] = [new Map(), false]; }
  /** Attacks. Answers whether it is one of this field. */
  meet(id: number): boolean {
    const one = this.units.get(id);
    if (one && one.role !== "ground") this.session.sendOnly("dotaPlayerVSNPC", id);
    return one !== undefined;
  }
  private hear(call: string, act: (news: Value, data: TulaData) => void): void {
    this.session.listen(call, (news) => { tulaData().then((data) => act(news ?? null, data)).catch((error: unknown) => console.warn("The battlefield could not be drawn.", error)); });
  }
  private begin(state: Dict, now: number, data: TulaData): void {
    for (const id of this.units.keys()) this.pieces.take(id);
    this.end();
    this.isPlaying = Number(state.state) === 1;
    this.castles = [Number(state.HPA) || 0, Number(state.HPB) || 0];
    for (const role of ROLES) for (const [unit, value] of unitsIn(state, role, data)) if (!unit.isDead) this.set(role === "soldier" ? { ...unit, at: marchedOf(value, unit, now, data) } : unit, data);
  }
  private set(unit: Unit, data: TulaData): void {
    this.units = new Map([...this.units, [unit.id, unit]]);
    this.pieces.put(unit, data.kinds, unit.role === "soldier" ? faceOf(unit.side) : 0);
    this.showLife(unit);
    if (unit.role === "soldier") this.march(unit, data);
  }
  private wave(news: Dict, data: TulaData): void {
    this.tell("1 quân địch đang tiến đến!");
    for (const value of [...listOf(news.npcA), ...listOf(news.npcB)]) {
      const unit = unitOf(value, "soldier", data);
      if (unit && !unit.isDead) this.set(unit, data);
    }
  }
  private renew(state: Dict, data: TulaData): void {
    this.castles = [Number(state.HPA) || 0, Number(state.HPB) || 0];
    for (const role of ROLES) for (const [unit] of unitsIn(state, role, data)) this.tend(unit, data);
    for (const unit of this.units.values()) if (unit.role === "center") this.showLife(unit);
  }
  /** New facts about somebody who is there. */
  private tend(unit: Unit | undefined, data: TulaData): void {
    if (!unit || !this.units.has(unit.id)) return;
    if (unit.isDead) return this.fall(unit);
    this.units = new Map([...this.units, [unit.id, unit]]);
    this.showLife(unit);
    if (unit.role !== "soldier") return;
    if (unit.isBusy) { this.stand(unit, data); if (unit.seen) this.pieces.walk(unit.id, [unit.seen], HURRY); }
    else this.march(unit, data);
  }
  private fall({ id, role, side }: Unit): void {
    this.units = new Map([...this.units].filter(([one]) => one !== id));
    this.pieces.burst(id);
    if (role === "tower") this.tell(side === Side.alliance ? "1 tháp phòng ngự của liên quân bị phá!" : "1 tháp phòng ngự của ác ma bị phá!");
  }
  private stand(unit: Unit | undefined, data: TulaData): void {
    if (!unit || !this.units.has(unit.id)) return;
    this.pieces.walk(unit.id, []);
    this.pieces.change(unit.id, data.fighting[unit.kind] ?? data.kinds[unit.kind]!.look);
    this.pieces.face(unit.id, faceOf(unit.side));
  }
  private march(unit: Unit, data: TulaData): void {
    if (!this.isPlaying) return;
    if (unit.isBusy) return this.stand(unit, data);
    this.pieces.change(unit.id, data.kinds[unit.kind]!.look);
    this.pieces.walk(unit.id, [goalOf(unit, data)], unit.pace);
  }
  private wound(side: number, left: number): void {
    this.castles = side === Side.alliance ? [left, this.castles[1]] : [this.castles[0], left];
    for (const unit of this.units.values()) if (unit.role === "center" && unit.side === side) this.showLife(unit);
  }
  private showLife({ id, role, side, hp, most }: Unit): void {
    if (role === "ground") return;
    const share = role === "center" ? this.castles[side === Side.alliance ? 0 : 1] / CASTLE_HP : most > 0 ? hp / most : 0;
    this.pieces.life(id, share, barColor(side));
  }
  private finish(alliance: number, demons: number): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    for (const { id, role } of this.units.values()) if (role === "soldier") this.pieces.walk(id, []);
    if (alliance === 0 && demons === 0) this.tell("Hai bên hòa!");
    else if (alliance === 0) this.tell("Phe ác ma chiến thắng!");
    else if (demons === 0) this.tell("Phe liên quân chiến thắng!");
  }
}
