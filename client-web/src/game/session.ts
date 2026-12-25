/** Signs in, picks a line and a character, and turns what the server says about the map into plain events. */
import { Channel, type Value } from "../net/channel.ts";
import { md5 } from "../net/md5.ts";
import { dict, listOf, openingOf, scriptOf, type Dict, type Opening, type Order, type Script } from "./battle.ts";

/** Proof of the program version, the same fixed text for everyone. */
const VERSION_PROOF = "d1689447018802dbd2879d29e888eae2";
const STAY_AWAKE = 20_000;
const PET_PLACES = 15;
const OUR_SIDE = 0;

export interface Hero { readonly id: number; readonly name: string; readonly level: number; readonly portrait: string; readonly leaving: boolean }
export interface Someone { readonly id: string; readonly name: string; readonly look: string; readonly x: number; readonly y: number; readonly dir: number; readonly level?: number }
export type Route = readonly (readonly [number, number])[];
export interface MapEvents {
  enter(map: number, x: number, y: number): void;
  people(all: readonly Someone[]): void;
  npcs(all: readonly Someone[]): void;
  bosses(all: readonly Someone[]): void;
  leave(id: string): void;
  walk(id: string, x: number, y: number, route: Route): void;
  place(id: string, x: number, y: number): void;
  lost(): void;
}
export interface FightEvents { start(opening: Opening): void; script(script: Script): void }
export interface Learned { readonly id: number; readonly level: number }
/** What one fight brought. */
export interface Prize { readonly won: boolean; readonly exp: number; readonly money: number; readonly things: number }
interface Line { readonly id: number; readonly clients: number; readonly max: number; readonly status: number; readonly auction: boolean; readonly guild: boolean }

const someone = (value: Value, id: string): Someone => {
  const about = dict(value);
  return {
    id, name: String(about.name ?? ""), look: String(about.resCode ?? ""), x: Number(about.posX ?? about.x ?? 0), y: Number(about.posY ?? about.y ?? 0),
    dir: Number(about.posDir ?? 0), level: about.level === undefined ? undefined : Number(about.level),
  };
};
const learnedOf = (all: Value | undefined): readonly Learned[] => listOf(all).map(dict).map(({ skillId, sid, level }) => ({ id: Number(skillId ?? sid), level: Number(level ?? 1) }));
/** A pet keeps its skills in numbered places: 0 is empty and -1 is closed. */
const petSkillsOf = (pet: Dict): readonly Learned[] => Array.from({ length: PET_PLACES }, (_, index) => Number(pet[`skill${index + 1}`] ?? 0)).filter((id) => id > 0).map((id) => ({ id, level: 1 }));
/** Guild and auction lines are for other uses, and a full line refuses people. */
export function bestLine(lines: readonly Line[]): Line | undefined {
  return lines.filter((line) => !line.auction && !line.guild && line.clients < line.max).sort((one, two) => one.clients - two.clients)[0];
}

export class Session {
  me = "";
  /** Skills of the character, in the order the server keeps them. */
  learned: readonly Learned[] = [];
  /** Skills of the pet that fights along. */
  petLearned: readonly Learned[] = [];
  private constructor(private readonly line: Channel, readonly heroes: readonly Hero[]) {}

  static async signIn(user: string, pass: string): Promise<Session> {
    const proof = md5(pass);
    const master = new Channel("master/test/", ["G", user, proof, null, "false", VERSION_PROOF]);
    const list = master.next("onLineList");
    list.catch(() => undefined);
    await master.ready;
    const { lineList } = dict((await list)[1]);
    const line = bestLine((lineList ?? []) as unknown as readonly Line[]);
    if (!line) {
      master.close();
      throw new Error("Các kênh đang đầy, hãy thử lại sau.");
    }
    const channel = new Channel(`line/${line.id}`, ["L", user, proof, null, "false", line.id]);
    const heroes = channel.next("onIcl");
    heroes.catch(() => undefined);
    await channel.ready;
    const [all] = await heroes;
    return new Session(channel, (all as readonly Value[]).map((value) => {
      const about = dict(value);
      return { id: Number(about.id), name: String(about.name), level: Number(about.level), portrait: String(about.iconCode), leaving: Number(about.delTime) > 0 };
    }));
  }

  async enter(hero: Hero, events: MapEvents, fights: FightEvents): Promise<void> {
    const { line } = this;
    this.me = String(hero.id);
    const ask = (): void => ["createNpcs", "createBoss", "createChars", "createGuildBuildings"].forEach((call) => line.send(call));
    line.on("onCreateCharactor", (value) => {
      const mine = someone(value!, this.me);
      events.people([mine]);
    });
    line.on("onCreateChars", (all) => events.people(Object.entries(dict(all)).map(([id, value]) => someone(value, id))));
    line.on("onScenePlayerEntered", (value) => events.people([someone(value!, String(dict(value).id))]));
    line.on("onCreateNpcs", (all) => events.npcs(Object.entries(dict(all)).map(([id, value]) => someone(value, `npc${id}`))));
    line.on("onCreateBoss", (all) => events.bosses(Object.entries(dict(all)).map(([id, value]) => someone(value, `boss${id}`))));
    line.on("onBattleStart", (value) => fights.start(openingOf(value!)));
    line.on("onBattlePlayList", (value) => fights.script(scriptOf(value!)));
    line.on("onSkillUpdate", (all) => { this.learned = learnedOf(all); });
    line.on("onCharLeaveScene", (id) => events.leave(String(id)));
    line.on("onCR", (value) => {
      const { id, x, y, route } = dict(value);
      events.walk(String(id), Number(x), Number(y), (Array.isArray(route) ? route : []) as unknown as Route);
    });
    line.on("onCharTeleport", (value) => {
      const { cid, posX, posY } = dict(value);
      events.place(String(cid), Number(posX), Number(posY));
    });
    line.on("onSceneEnter", (map, x, y) => {
      events.enter(Number(map), Number(x), Number(y));
      ask();
    });
    const awake = setInterval(() => line.send("checkNetDelay"), STAY_AWAKE);
    line.onClose = () => { clearInterval(awake); events.lost(); };
    const chosen = line.next("onChooseCharactor");
    line.send("chooseCharactor", hero.id);
    const about = dict((await chosen)[0]);
    this.learned = learnedOf(about.s);
    this.petLearned = petSkillsOf(dict(about.activePetObject));
    const entered = line.next("onSceneLogin");
    const placed = line.next("onCreateCharactor");
    placed.catch(() => undefined);
    line.send("sceneLogin");
    const [map] = await entered;
    const { posX, posY } = dict((await placed)[0]);
    events.enter(Number(map), Number(posX), Number(posY));
    ask();
  }

  startWalk(x: number, y: number, route: Route): void { this.line.send("udcr", { id: Number(this.me), route, x, y }); }
  endWalk(x: number, y: number, dir: number): void { this.line.send("udcp", x, y, x, y, dir, null); }
  /** Asks whether a monster waits here. The server decides, and starts the fight by itself. */
  lookForMonsters(x: number, y: number): void { this.line.send("cbom", x, y); }
  clickBoss(id: string): Promise<Value> { return this.line.ask("clickBoss", Number(id.replace("boss", ""))); }
  order(orders: readonly Order[]): Promise<Value> { return this.line.ask("battleUpdateCmd", orders as unknown as Value); }
  async endFight(): Promise<Prize> {
    const rewards = dict(dict(await this.line.ask("battlePlayEnd")).rewards);
    return { won: Number(rewards.winner) === OUR_SIDE, exp: Number(rewards.exp ?? 0), money: Number(rewards.money ?? 0), things: listOf(rewards.items).length + listOf(rewards.pets).length };
  }
  revive(): Promise<Value> { return this.line.ask("reliveUseItem"); }
  goSafe(): Promise<Value> { return this.line.ask("toSafe"); }
  useGate(id: number): Promise<Value> { return this.line.ask("sceneChange", id); }
}
