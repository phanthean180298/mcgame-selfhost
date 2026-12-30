/** Signs in, picks a line and a character, and turns what the server says about the map into plain events. */
import { every } from "../clock.ts";
import { keepAccount, type Account } from "./comeBack.ts";
import { Channel, type Value } from "../net/channel.ts";
import { md5 } from "../net/md5.ts";
import { namesIn } from "./group.ts";
import { progressOf, type Progress } from "./quests.ts";
import { Signs } from "./signs.ts";
import { BAG_PAGES, choicesOf, type Choices } from "./bag.ts";
import { boardRefusal } from "./bounties.ts";
import { PURSE_NUMBERS, type Pay, type Price, type Purse } from "./shop.ts";
import { CHANGES, lying, Places, thingsOf, type Owned, type Things } from "./items.ts";
import { refusalIn } from "./classes.ts";
import { trialsOf, type Trials } from "./climbs.ts";
import { marksOf, type Marks } from "./handbook.ts";
import { numberOf, type Draft } from "./hero.ts";
import { From } from "./skills.ts";
import { TitleKind, type WornTitles } from "./titles.ts";
import { decorationsOf, gearChange, type GearChange, type Shown } from "./worn.ts";
import { AURA_CHANGES, type Auras } from "./auras.ts";
import { FIGHTS_WHILE_STILL, FINDINGS } from "./special.ts";
import { MoneyLock, type Coin } from "./moneyLock.ts";
import { secondWord } from "./secondWord.ts";
import { reportOf, type Report } from "./starMap.ts";
import { coinsOf, expOf, faceIn, gotOf, keep, NOTES, ROOMS, saidOf, whisperIn, whisperOf, wordsIn, type Line as Said, type OpenRoom } from "./chat.ts";
import { isOn } from "./options.ts";
import { settingsFor, type Quick } from "./quick.ts";
import { workOf, type Work } from "./gathering.ts";
import { someone, someonesPet, type Someone } from "./people.ts";
import { idOf, isFighting, PET_CHANGES, petsOf, type Pets } from "./pets.ts";
import { eventsOf, shownEvents, withEvent, type EventState } from "./events.ts";
import { giftFor } from "./questGift.ts";
import { endsAt } from "./questHandIn.ts";
import { EQUIPMENT } from "./questWords.ts";
import { itemRow, questRow } from "../ui/data.ts";
import { menuOf, plain, QuestState, talkOf, type Menu, type Talk } from "./talk.ts";
import { dict, listOf, openingOf, scriptOf, type Dict, type Opening, type Order, type Script } from "./battle.ts";

export { dyeOn, someone, type Someone } from "./people.ts";
/** Proof of the program version, the same fixed text for everyone. */
const VERSION_PROOF = "d1689447018802dbd2879d29e888eae2";
const STAY_AWAKE = 20_000;
const PET_PLACES = 15;
/** Thu Hồi Vật Tư may be done five times a day, and only the server counts. */
const SUPPLY_CHEST_QUEST = 1863;
/** News for everybody, such as an event that starts. */
const NEWS = "onSystemMidMsg";
/** Quest and pet page are 8 and 9 of kind 1, as in the original. All pages of the bag itself are of kind 3. */
const [OWN_KIND, BAG_KIND, OWN_FIRST] = [1, 3, 8];
/** Who a thing is used on. */
const [ON_SELF, ON_PET, NOBODY] = [1, 2, -1];
/** Silence for this long means yes. */
const SILENCE = 2000;
const PERSON = 2;
/** Hình Nhân, sold and bound. */
const STAND_INS = [721, 1479];
const WINDOWS = [["onInitViewAuctionP", "Đấu giá"]] as const;

export interface Hero { readonly id: number; readonly name: string; readonly level: number; readonly portrait: string; readonly leaving: boolean; readonly kind: number; readonly isWoman: boolean }
const heroesOf = (all: Value | undefined): readonly Hero[] => (all as readonly Value[]).map((value) => {
  const about = dict(value);
  return { id: Number(about.id), name: String(about.name), level: Number(about.level), portrait: String(about.iconCode), leaving: Number(about.delTime) > 0, kind: Number(about.classId), isWoman: Number(about.gender) === 1 };
});
export type Route = readonly (readonly [number, number])[];
/** The first answer tells about soul gems beside the numbers of the character. */
const SOUL_NEWS = ["soulBagData", "tempSoulData", "crystalSid", "soulExp", "soulChip"] as const;
export interface OpenGate { readonly id: number; readonly name: string; readonly x: number; readonly y: number }
export interface MapEvents {
  enter(map: number, x: number, y: number): void;
  people(all: readonly Someone[]): void;
  npcs(all: readonly Someone[]): void;
  bosses(all: readonly Someone[]): void;
  /** The quest state of an NPC, for the mark over its head. */
  mark(id: string, state: number): void;
  leave(id: string): void;
  /** The pet behind a player, or none any more. */
  follow(owner: string, pet?: Someone): void;
  /** Someone changed clothes. */
  dress(id: string, look: string): void;
  /** Someone gets on an animal, or off again. */
  ride(id: string, animal?: string): void;
  /** Somebody puts on or takes off a weapon, wings or a flyer. */
  gear(id: string, change: GearChange): void;
  decorate(id: string, shown: readonly Shown[]): void;
  /** Somebody takes off into the air or lands. */
  soar(id: string, up: boolean): void;
  /** Somebody wears another title, or none any more. */
  title(id: string, change: Partial<WornTitles>): void;
  /** Somebody begins to gather, or stops. */
  work(id: string, work?: Work): void;
  /** A leader brings a line of people who walk behind. */
  walk(id: string, x: number, y: number, route: Route, line?: readonly string[]): void;
  place(id: string, x: number, y: number): void;
  /** Gates that stand on the map for this player alone, for example in the maze. */
  gatesOpen(map: number, gates: readonly OpenGate[]): void;
  lost(): void;
}
export interface TalkEvents {
  open(talk: Talk): void;
  menu(menu: Menu): void;
  say(npc: number, words: string): void;
  tell(words: string): void;
  /** The server wants a window the new client does not have yet. */
  missing(name: string): void;
}
export interface FightEvents { start(opening: Opening): void; watch(opening: Opening): void; watched(): void; replay(opening: Opening): void; script(script: Script): void }
export interface Learned { readonly id: number; readonly level: number }
interface Line { readonly id: number; readonly clients: number; readonly max: number; readonly status: number; readonly auction: boolean; readonly guild: boolean }

const learnedOf = (all: Value | undefined): readonly Learned[] => listOf(all).map(dict).map(({ skillId, sid, level }) => ({ id: Number(skillId ?? sid), level: Number(level ?? 1) }));
/** A pet keeps its skills in numbered places: 0 is empty and -1 is closed. */
function petSkillsOf(pet: Value | undefined): readonly Learned[] {
  const about = dict(pet);
  const skills = "data" in about ? dict(about.data) : about;
  return Array.from({ length: PET_PLACES }, (_, index) => Number(skills[`skill${index + 1}`] ?? 0)).filter((id) => id > 0).map((id) => ({ id, level: 1 }));
}
/** Some answers carry the reason of a refusal instead of an error. */
export function refused(answer: Value): void {
  const { success, message, msg, error } = dict(answer);
  if (success === false || error) throw new Error(String(message ?? msg ?? dict(error).message ?? error ?? "Chưa làm được việc này."));
}
/** Calls that come too fast are dropped by the server without a word, so nobody waits for them for ever. */
const LONGEST_ANSWER = 6000;
/** How long after an answer its news may still come. */
const NEWS_AFTER_ANSWER = 500;
const late = (): Promise<never> => new Promise((_, fail) => { setTimeout(() => fail(new Error("Máy chủ chưa trả lời. Hãy đợi một chút rồi bấm lại.")), LONGEST_ANSWER); });
const pointsOf = (draft: Draft): Readonly<Record<string, number>> => Object.fromEntries(Object.entries(draft).map(([name, count]) => [`add${name}`, count]));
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
  /** Quests in progress by number. */
  quests: ReadonlyMap<number, Progress> = new Map();
  onQuests: () => void = () => undefined;
  /** Quests that are finished for good, or for today. */
  done: ReadonlySet<number> = new Set();
  /** Quests that come in rounds, with the rounds already done. */
  loops: ReadonlyMap<number, number> = new Map();
  /** When each round was taken last, also after it is over. */
  loopTimes: ReadonlyMap<number, number> = new Map();
  /** Everything the server told about the own character, under the names it uses. */
  self: Dict = {};
  /** Whether other players may attack this one outside the towns. */
  allowsPk = false;
  things: Things = new Map();
  /** Windows add themselves here while they are open. */
  readonly selfChanged = new Set<() => void>();
  readonly thingsChanged = new Set<() => void>();
  pets: Pets = new Map();
  readonly petsChanged = new Set<() => void>();
  readonly skillsChanged = new Set<() => void>();
  auras: Auras = new Map();
  readonly aurasChanged = new Set<() => void>();
  said: readonly Said[] = [];
  onNews: (words: string) => void = () => undefined;
  /** Somebody shows a face in the chat. */
  onFace: (who: string, code: string) => void = () => undefined;
  readonly chatChanged = new Set<() => void>();
  /** What the server keeps about the screen, under its own names. */
  settings: Dict = {};
  readonly settingsChanged = new Set<() => void>();
  /** Which event buttons are open now. */
  onEvents: (ids: readonly number[]) => void = () => undefined;
  /** A bag lets the player pick what comes out. */
  onChoices: (choices: Choices) => void = () => undefined;
  /** A person opens a shop. */
  onChannel: (channel: number) => void = () => undefined;
  onShop: (shop: number) => void = () => undefined;
  onChest: () => void = () => undefined;
  /** While a window takes things from the bag, two quick presses on a thing in the bag give it there. */
  onTwice: ((thing: Owned) => void) | undefined;
  /** Which money pays: the server keeps this choice for the character. */
  pay: Pay = { silver: "moneyBind", gold: "goldBind" };
  /** The locks on the money that is not bound, and the second password. */
  readonly lock = new MoneyLock(secondWord, async (proof) => (await this.askValue("unlockMoney", proof)) === true, () => { for (const draw of this.selfChanged) draw(); });
  /** How many notes the server sent. A refusal with its own note needs no second one. */
  notes = 0;
  /** The pet that fights along, 0 for none. */
  pet = 0;
  private events: readonly EventState[] = [];
  private level = 0;
  private readonly signs = new Signs((npc) => this.line.send("setNpcState", npc));
  /** Tells the player that the connection is gone. */
  private tellLost: () => void = () => undefined;
  private entered: readonly [x: number, y: number] = [0, 0];
  private extraExp = 0;
  /** The number of the channel as players see it, from 1. */
  private constructor(private readonly line: Channel, readonly heroes: readonly Hero[], public channel: number, private readonly account: Account) {}
  /** The page starts anew and goes straight to the characters of this account. */
  backToHeroes(): void {
    keepAccount(this.account);
    location.reload();
  }

  /** With force the server first ends the other connection of this account, as the second button of the original does. */
  static signIn(user: string, pass: string, force = false): Promise<Session> { return Session.signInWith({ user, proof: md5(pass) }, force); }
  /** The same with the proof instead of the password, for coming back from the game to the choice of characters. */
  static async signInWith(account: Account, force: boolean): Promise<Session> {
    const { user, proof } = account;
    const master = new Channel("master/test/", [force ? "F" : "G", user, proof, null, "false", VERSION_PROOF]);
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
    return new Session(channel, heroesOf(all), Number(line.id) + 1, account);
  }
  /** How long a message takes one way, and how far the clock of the server is ahead. */
  async clock(): Promise<{ readonly delay: number; readonly lag: number }> {
    const start = Date.now();
    const server = Number(await this.line.ask("checkNetDelay"));
    const now = Date.now();
    return { delay: Math.round((now - start) / 2), lag: server - now };
  }
  /** Makes a character and gives the new list. */
  async createHero(name: string, kind: number, isWoman: boolean): Promise<readonly Hero[]> {
    const list = this.line.next("onIcl");
    list.catch(() => undefined);
    const refused = refusalIn(await this.line.ask("newChar", { name, gender: isWoman ? 1 : 0, classId: kind, color: 1 }));
    if (refused) throw new Error(refused);
    return heroesOf((await list)[0]);
  }

  async enter(hero: Hero, events: MapEvents, fights: FightEvents, talks: TalkEvents): Promise<void> {
    const { line } = this;
    this.me = String(hero.id);
    const ask = (): void => ["createNpcs", "createBoss", "createChars", "createGuildBuildings"].forEach((call) => line.send(call));
    line.on("onCreateCharactor", (value) => {
      const mine = someone(value!, this.me);
      events.people([mine]);
      this.decorated = (shown) => events.decorate(this.me, shown);
    });
    line.on("onCreateChars", (all) => events.people(Object.entries(dict(all)).map(([id, value]) => someone(value, id))));
    line.on("onScenePlayerEntered", (value) => events.people([someone(value!, String(dict(value).id))]));
    line.on("onCreateNpcs", (all) => {
      const ids = Object.keys(dict(all));
      events.npcs(ids.map((id) => someone(dict(all)[id]!, `npc${id}`)));
      const far = (id: string): number => { const { posX, posY } = dict(dict(all)[id]); return Math.hypot(Number(posX) - this.entered[0], Number(posY) - this.entered[1]) || 0; };
      this.signs.enter([...ids].sort((one, two) => far(one) - far(two)).map(Number));
    });
    line.on("onCreateSceneItems", (all) => {
      const gates = listOf(all).map((one) => dict(dict(one).iData));
      events.gatesOpen(Number(gates[0]?.posMapId), gates.map(({ id, name, posX, posY }) => ({ id: Number(id), name: String(name ?? ""), x: Number(posX), y: Number(posY) })));
    });
    /** Bosses and people of an event come and go while one stands on the map. */
    line.on("onNpcOn", (value) => { const { id, nid } = dict(value); events.npcs([someone(value!, `npc${String(id ?? nid)}`)]); });
    /** A crop grows: the same place, another picture. */
    line.on("onNpcReload", (value) => { const { nid, resCode } = dict(value); if (Number(resCode) > 0) events.dress(`npc${String(nid)}`, String(resCode)); });
    line.on("onSetCharState", (value) => { const { cid, state } = dict(value); events.work(String(cid), workOf(state)); });
    line.on("onNpcOff", (id) => events.leave(`npc${String(id)}`));
    line.on("onCreatePet", (value) => {
      const { cid, petData } = dict(value);
      events.follow(String(cid), someonesPet(petData, String(cid)));
      if (String(cid) === this.me) this.showsPet(Number(dict(petData).id ?? 0));
    });
    line.on("onCancelPet", (cid) => { events.follow(String(cid)); if (String(cid) === this.me) this.showsPet(0); });
    line.on("onMountOn", (value) => { const { cid, resCode } = dict(value); events.ride(String(cid), String(resCode)); });
    line.on("onMountOff", (value) => events.ride(String(dict(value).cid)));
    /** Costumes come the same way as weapons, only they change the whole figure. */
    line.on("onEquipOn", (value) => { const { cid, resCode, dressFlag } = dict(value); if (dressFlag === true) events.dress(String(cid), String(resCode)); else events.gear(String(cid), gearChange("weapon", value, true)); });
    line.on("onEquipOff", (value) => { const { cid, dressFlag } = dict(value); if (dressFlag !== true) events.gear(String(cid), gearChange("weapon", value, false)); });
    for (const [part, on, off] of [["wings", "onWingOn", "onWingOff"], ["flyer", "onFlyerOn", "onFlyerOff"]] as const) {
      line.on(on, (value) => events.gear(String(dict(value).cid), gearChange(part, value, true)));
      line.on(off, (value) => events.gear(String(dict(value).cid), gearChange(part, value, false)));
    }
    line.on("onBeginFlying", (value) => events.soar(String(dict(value).id), true));
    line.on("onStopFlying", (value) => events.soar(String(dict(value).id), false));
    /** The server took the second password. */
    line.on("setClientDP", (proof) => secondWord.taken(String(proof)));
    line.on("onChangeLine", (now) => { this.channel = Number(now) + 1; this.onChannel(this.channel); });
    line.on("onTitleUpdate", (value) => { const { cid, tid } = dict(value); events.title(String(cid), { lasting: Math.max(Number(tid) || 0, 0) }); });
    line.on("onActTitleUpdate", (value) => { const { cid, tid, tname } = dict(value); events.title(String(cid), { timed: Math.max(Number(tid) || 0, 0), own: String(tname ?? "") }); });
    line.on("onSetNpcState", (id, state) => events.mark(`npc${String(id)}`, Number(state)));
    line.on("npcFuncInit", (value) => talks.open(talkOf(value!)));
    line.on("onList", (...parts) => talks.menu(menuOf(parts)));
    line.on("onNpcMsg", (id, words) => talks.say(Number(id), plain(words)));
    for (const [call, room] of Object.entries(NOTES)) line.on(call, (words) => { this.notes += 1; secondWord.hear(plain(words)); talks.tell(plain(words)); if (room) this.hear({ room, who: "", words: plain(words) }); });
    for (const [call, find] of Object.entries(FINDINGS)) line.on(call, (value) => {
      const words = find(value);
      if (words === undefined) return;
      talks.tell(words);
      this.hear({ room: "personal", who: "", words });
    });
    line.on(NEWS, (words) => { this.onNews(plain(words)); this.hear({ room: "event", who: "", words: plain(words) }); });
    line.on("onSay", (value) => { const line = saidOf(value!); this.hear(line); const code = faceIn(line.words); if (code) this.onFace(String(dict(value).id ?? ""), code); });
    line.on("onWisper", (value) => { if (isOn(this.settings.achat, true)) this.hear(whisperOf(value!, this.me)); });
    for (const [call, change] of Object.entries(AURA_CHANGES)) line.on(call, (value) => {
      this.auras = change(this.auras, value);
      for (const draw of this.aurasChanged) draw();
    });
    line.on("itemMultitoSel", (all, bag) => this.onChoices(choicesOf(dict(all), Number(bag))));
    line.on("onAddItem", (value) => { const got = gotOf(value); if (!got) return; talks.tell(wordsIn(got)); this.hear(got); });
    for (const [call, name] of WINDOWS) line.on(call, () => talks.missing(name));
    line.on("onCreateBoss", (all) => events.bosses(Object.entries(dict(all)).map(([id, value]) => someone(value, `boss${id}`))));
    line.on("onBattleStart", (value) => fights.start(openingOf(value!)));
    line.on("onWatch", (value) => fights.watch(openingOf(value!)));
    line.on("onWatchEnd", () => fights.watched());
    line.on("onBattleReplay", (value) => fights.replay(openingOf(value!)));
    line.on("onBattlePlayList", (value) => fights.script(scriptOf(value!)));
    line.on("onSkillUpdate", (all) => { this.learned = learnedOf(all); for (const draw of this.skillsChanged) draw(); });
    line.on("updateActivatePetObj", (pet) => { this.petLearned = petSkillsOf(pet); this.pet = Number(dict(pet).id ?? 0); });
    line.on("onAddChaQuest", (value) => { const quest = progressOf(value!); this.keepQuests([...this.quests, [quest.id, quest]]); });
    line.on("onCancelQuest", (value) => { const { flag, qid } = dict(value); if (flag) this.forgetQuest(Number(qid)); });
    line.on("onTakeLoop", (value) => { const { flag, d } = dict(value); if (flag) this.keepLoop(dict(d)); });
    line.on("onFinishLoopQuest", (value) => this.keepLoop(dict(value)));
    line.on("onCancelLoopQuest", (value) => { const { flag, id } = dict(value); if (!flag) return; this.loops = new Map([...this.loops].filter(([loop]) => loop !== Number(id))); this.signs.all(); this.onQuests(); });
    line.on("updateActivityList", (all) => this.keepEvents(eventsOf(all)));
    line.on("updateActivityState", (one) => this.keepEvents(eventsOf([one!]).reduce(withEvent, this.events)));
    for (const [call, change] of Object.entries(CHANGES)) line.on(call, (...parts) => this.keepThings(change(this.things, ...parts)));
    for (const [call, change] of Object.entries(PET_CHANGES)) line.on(call, (...parts) => {
      this.pets = change(this.pets, ...parts);
      this.findPet();
      for (const draw of this.petsChanged) draw();
    });
    line.on("onUPP", (value) => {
      const [before, after] = [Number(this.self.exp), Number(dict(value).exp ?? Number.NaN)];
      if (before >= 0 && after >= 0) this.note(expOf(after - before));
      /** After a change of clothes the numbers come one level deeper. */
      this.learnSelf({ ...dict(value), ...dict(dict(value).property) });
      const { level, expRe } = dict(value);
      if (level === undefined && expRe === undefined) return;
      [this.level, this.extraExp] = [Number(level ?? this.level), Number(expRe ?? this.extraExp)];
      this.keepEvents(this.events);
    });
    line.on("updateScenePmLevel", (value) => { const { cid, pmLevel } = dict(value); if (Number(cid) === Number(this.self.id)) this.learnSelf({ pmLevel: Number(pmLevel) }); });
    line.on("onOpenShop", (shop) => this.onShop(Number(shop)));
    line.on("initViewBankPanel", () => this.onChest());
    line.on("updateUserBar", (value) => {
      const { defaultMoney, defaultGold } = dict(value);
      if (defaultMoney !== undefined) this.pay = { silver: Number(defaultMoney) === 2 ? "money" : "moneyBind", gold: Number(defaultGold) === 2 ? "gold" : "goldBind" };
    });
    line.on("onAddMoney", (id, key, change, now) => { if (String(id) !== this.me) return; this.learnSelf({ [String(key)]: now! }); this.note(coinsOf(String(key), Number(change))); });
    line.on("onMinusMoney", (id, key, change, now) => { if (String(id) !== this.me) return; this.learnSelf({ [String(key)]: now! }); this.note(coinsOf(String(key), -Math.abs(Number(change)))); });
    line.on("onMinusMoneyNew", (id, all) => { if (String(id) === this.me) this.learnSelf(Object.fromEntries(listOf(all).map(dict).map(({ moneyType, currentNum }) => [String(moneyType), currentNum!]))); });
    line.on("onSetRes", (value) => { const { id, res } = dict(value); events.dress(String(id), String(res)); });
    line.on("onCharLeaveScene", (id) => events.leave(String(id)));
    line.on("onCR", (value) => {
      const { id, x, y, route, mList, away } = dict(value);
      const resting = new Set(listOf(away).map(String));
      events.walk(String(id), Number(x), Number(y), (Array.isArray(route) ? route : []) as unknown as Route, namesIn(mList).filter((one) => !resting.has(one)));
    });
    line.on("onCharTeleport", (value) => {
      const { cid, posX, posY } = dict(value);
      events.place(String(cid), Number(posX), Number(posY));
    });
    line.on("onSceneEnter", (map, x, y) => {
      this.entered = [Number(x), Number(y)];
      events.enter(Number(map), Number(x), Number(y));
      ask();
    });
    const stopAwake = every(() => line.send("checkNetDelay"), STAY_AWAKE);
    this.tellLost = () => events.lost();
    line.onClose = () => { stopAwake(); this.signs.stop(); this.tellLost(); };
    const chosen = line.next("onChooseCharactor");
    line.send("chooseCharactor", hero.id);
    const about = dict((await chosen)[0]);
    this.learned = learnedOf(about.s);
    this.self = { ...dict(about.cData), ...dict(about.cProp), ...Object.fromEntries(SOUL_NEWS.flatMap((key) => (about[key] === undefined ? [] : [[key, about[key]!]]))) };
    this.offline = Number(about.offlineTime ?? 0);
    this.settings = dict(about.interfaceData);
    const { apvp } = this.settings;
    this.allowsPk = apvp === true || Number(apvp) === 1 || apvp === "true";
    this.things = thingsOf(about.i);
    this.pets = petsOf(dict(about.cData).petList);
    [this.level, this.extraExp] = [hero.level, Number(this.self.expRe ?? 0)];
    this.keepEvents(eventsOf(about.startedActList));
    const entered = line.next("onSceneLogin");
    const placed = line.next("onCreateCharactor");
    placed.catch(() => undefined);
    line.send("sceneLogin");
    const [map] = await entered;
    const { posX, posY } = dict((await placed)[0]);
    this.entered = [Number(posX), Number(posY)];
    events.enter(Number(map), Number(posX), Number(posY));
    ask();
    this.loadQuests().catch((error: unknown) => console.warn("The quests could not be read.", error));
  }

  note(line: Said | undefined): void { if (line) this.hear(line); }
  private hear(line: Said): void {
    this.said = keep(this.said, line);
    for (const draw of this.chatChanged) draw();
  }
  private learnSelf(news: Dict): void {
    this.self = { ...this.self, ...news };
    for (const draw of this.selfChanged) draw();
  }
  learnTitle(kind: number, id: number): void { this.learnSelf(kind === TitleKind.timed ? { actT: id } : { t: id }); }
  private showsPet(id: number): void {
    this.learnSelf({ showPetId: id });
    for (const draw of this.petsChanged) draw();
  }
  /** Lets a pet walk behind the player, 0 for none. */
  async followPet(id: number): Promise<void> {
    await (id > 0 ? this.act("startPetFollow", id, Number(this.self.showPetId ?? 0)) : this.act("cancelPetFollow", Number(this.self.showPetId ?? 0)));
  }
  /** What the sign-in calls the active pet is the handbook of pets, so the fighting one is found by its state. */
  private findPet(): void {
    const fighting = [...this.pets.values()].find(isFighting);
    this.pet = fighting ? idOf(fighting) : 0;
  }
  private keepThings(all: Things): void {
    this.things = all;
    for (const draw of this.thingsChanged) draw();
  }
  private keepEvents(all: readonly EventState[]): void {
    this.events = all;
    this.onEvents(shownEvents(all, this.level, this.extraExp));
  }
  /** The original asks for the signs over the heads again whenever a quest is taken, done, handed in or dropped. */
  private keepQuests(all: Iterable<readonly [number, Progress]>): void {
    const before = this.quests;
    this.quests = new Map(all);
    this.signs.changed(before, this.quests);
    this.onQuests();
  }
  private keepLoop({ id, ft, takeDate }: Dict): void {
    this.loops = new Map([...this.loops, [Number(id), Number(ft ?? 0)]]);
    if (Number(takeDate) > 0) this.loopTimes = new Map([...this.loopTimes, [Number(id), Number(takeDate)]]);
    this.onQuests();
  }
  private forgetQuest(id: number): void { this.keepQuests([...this.quests].filter(([other]) => other !== id)); }
  async loadQuests(): Promise<void> {
    const all = await this.line.ask("initQuestManager");
    /** Asked again too soon, the server says nothing. */
    if (all === null) return;
    const { q, l, completedIds } = dict(all);
    this.done = new Set(listOf(completedIds).map(Number));
    const loops = Object.values(dict(l)).map(dict);
    this.loops = new Map(loops.map(({ id, ft }) => [Number(id), Number(ft ?? 0)] as const));
    this.loopTimes = new Map([...this.loopTimes, ...loops.map(({ id, takeDate }) => [Number(id), Number(takeDate ?? 0)] as const)]);
    this.keepQuests(Object.values(dict(q)).map(progressOf).map((quest) => [quest.id, quest] as const));
  }
  async dropQuest(id: number): Promise<void> {
    if (!dict(await this.line.ask("cancelQuest", id)).flag) throw new Error("Chưa bỏ được nhiệm vụ này.");
    this.forgetQuest(id);
  }

  /** For what a player does in a window: hears about a refusal and about silence. */
  private async act(call: string, ...args: readonly Value[]): Promise<void> { await this.askValue(call, ...args); }
  /** Before free money is paid. Without words: gold, when the player pays with free gold. */
  unlock(coins: readonly Coin[] = this.pay.gold === "gold" ? ["gold"] : []): Promise<void> { return this.lock.pay(coins); }
  /** For the calls of one window, which stand in a file of their own. */
  async ask(call: string, ...args: readonly Value[]): Promise<Dict> { return dict(await this.askValue(call, ...args)); }
  /** For tries that may be lost: "success: false" is an answer then, not a refusal. */
  async askPlain(call: string, ...args: readonly Value[]): Promise<Value> {
    const waits = this.lock.before(call, args, this.pay);
    if (waits) await waits;
    return await Promise.race([this.line.ask(call, ...args), late()]);
  }
  /** For calls that are answered with a list. */
  async askList(call: string, ...args: readonly Value[]): Promise<readonly Value[]> { return listOf(await this.askValue(call, ...args)); }
  /** For calls that are answered with a single value of any kind. */
  async askValue(call: string, ...args: readonly Value[]): Promise<Value> {
    const answer = await this.askPlain(call, ...args);
    refused(answer);
    return answer;
  }
  /** For calls that are answered with nothing but a number. */
  async askNumber(call: string, ...args: readonly Value[]): Promise<number> { return Number(await this.askValue(call, ...args)); }
  /** For calls the server answers only with news or a note. Without a connection no news will come, so the player is told once more. */
  sendOnly(call: string, ...args: readonly Value[]): void {
    if (!this.line.isOpen) return this.tellLost();
    const waits = this.lock.before(call, args, this.pay);
    if (!waits) return this.line.send(call, ...args);
    waits.then(() => this.line.send(call, ...args)).catch(() => undefined);
  }
  /** For the news of one window, which stand in a file of their own. */
  listen(call: string, listener: (...parts: readonly Value[]) => void): void { this.line.on(call, listener); }
  /** For calls that get no answer when they are refused, only a note: the note ends the waiting. The player has read it already. */
  async askUnless(note: string, call: string, ...args: readonly Value[]): Promise<Value> {
    const waits = this.lock.before(call, args, this.pay);
    if (waits) await waits;
    const told = this.line.next(note).then((): never => { throw new Error("Chưa thực hiện được."); });
    told.catch(() => undefined);
    const answer = await Promise.race([this.line.ask(call, ...args), told, late()]);
    refused(answer);
    return answer;
  }
  /** For calls without any answer: the news tells that they are done, the note that they are refused. */
  async sendFor(news: string, note: string, call: string, ...args: readonly Value[]): Promise<Value | undefined> {
    const waits = this.lock.before(call, args, this.pay);
    if (waits) await waits;
    const told = this.line.next(note).then((): never => { throw new Error("Chưa thực hiện được."); });
    told.catch(() => undefined);
    const heard = this.line.next(news);
    heard.catch(() => undefined);
    this.line.send(call, ...args);
    return (await Promise.race([heard, told, late()]))[0];
  }
  /** The vessels of the player changed: the figure on the map shows it too. */
  learnVessels(info: Dict): void {
    this.learnSelf({ decoInfo: info });
    this.decorated(decorationsOf(info));
  }
  private decorated: (shown: readonly Shown[]) => void = () => undefined;
  /** For calls whose result comes as a call of the server just before the answer. Some of them are never answered: then the news alone is enough. */
  async askFor(news: string, call: string, ...args: readonly Value[]): Promise<Dict> {
    const waits = this.lock.before(call, args, this.pay);
    if (waits) await waits;
    const heard = this.line.next(news);
    heard.catch(() => undefined);
    const answered = this.ask(call, ...args).then(() => new Promise<readonly Value[]>((done) => { setTimeout(() => done([]), NEWS_AFTER_ANSWER); }));
    answered.catch(() => undefined);
    const [result] = await Promise.race([heard, answered]);
    if (result === undefined) throw new Error("Chưa làm được việc này.");
    return dict(result);
  }
  onPalaceFight: (report: Report, won: boolean) => void = () => undefined;
  /** Calls about the star palace answer with all stars. */
  learnStars(all: Value): void { this.learnSelf({ starsData: all }); }
  /** Calls about soul gems tell only what changed. */
  learnSouls(news: Dict): void { this.learnSelf(news); }
  /** Some answers alone tell what changed on a pet. */
  keepPet(id: number, news: Dict): void {
    const pet = this.pets.get(id);
    if (!pet) return;
    this.pets = new Map([...this.pets, [id, { ...pet, ...news, property: { ...dict(pet.property), ...news } }]]);
    for (const draw of this.petsChanged) draw();
  }
  /** For calls the server answers only when it refuses. */
  async askQuiet(call: string, ...args: readonly Value[]): Promise<void> {
    const waits = this.lock.before(call, args, this.pay);
    if (waits) await waits;
    refused(await Promise.race([this.line.ask(call, ...args), new Promise<Value>((done) => { setTimeout(() => done(true), SILENCE); })]));
  }
  async allowPk(on: boolean): Promise<void> {
    await this.act("uif", "apvp", on, false);
    this.allowsPk = on;
  }
  /** Saves some of the settings of the screen. The clothes have their own call, because everybody sees them. */
  async setOptions(changes: Readonly<Record<string, boolean | number>>): Promise<void> {
    const { dressHide, wingHide, ...others } = changes;
    if (Object.keys(others).length > 0) await this.act("us", others);
    this.keepSettings(others);
    for (const [call, key, hidden] of [["setDressHide", "dressHide", dressHide], ["setWingHide", "wingHide", wingHide]] as const) {
      if (hidden === undefined) continue;
      await this.act(call, hidden);
      this.keepSettings({ [key]: hidden });
    }
  }
  /** The seconds away from the game that were not turned into experience yet. */
  offline = 0;
  /** In which row the character starts a fight with its pet. The server knows it until the connection ends. */
  inFront = false;
  async standInFront(on: boolean): Promise<void> {
    await this.act("setBp", on);
    this.inFront = on;
  }
  /** A setting works at once and is only kept by the server later, with setOptions. */
  tryOptions(changes: Readonly<Record<string, boolean>>): void { this.keepSettings(changes); }
  private keepSettings(changes: Dict): void {
    this.settings = { ...this.settings, ...changes };
    for (const draw of this.settingsChanged) draw();
  }
  /** Out of a place where one is stuck. The answer tells where to. */
  async freeMe(): Promise<readonly [x: number, y: number]> {
    const answer = await Promise.race([this.line.ask("toMovable"), late()]);
    refused(answer);
    return [Number(dict(answer).posX), Number(dict(answer).posY)];
  }
  async board(call: "rankGet" | "getCoupleRank", what: string | number): Promise<readonly Dict[]> {
    const answer = await Promise.race([this.line.ask(call, what), late()]);
    refused(answer);
    return listOf(dict(answer).data).map(dict);
  }
  async setQuick(place: number, quick: Quick | undefined): Promise<void> {
    for (const [key, value] of settingsFor(place, quick)) {
      await this.act("uif", key, value, false);
      this.settings = { ...this.settings, [key]: value };
    }
    for (const draw of this.settingsChanged) draw();
  }
  /** Settings of the automatic fight: those of the character lie among the settings of the screen, those of a pet on the pet in the field. */
  fightSettings(row: "hero" | "pet"): Dict | undefined {
    if (row === "hero") return this.settings;
    const pet = this.pets.get(this.pet);
    return pet && dict(pet.pi);
  }
  private keepFight(row: "hero" | "pet", changes: Dict): void {
    if (row === "hero") return this.keepSettings(changes);
    const pet = this.pets.get(this.pet);
    if (!pet) return;
    this.pets = new Map([...this.pets, [this.pet, { ...pet, pi: { ...dict(pet.pi), ...changes } }]]);
    for (const draw of this.petsChanged) draw();
  }
  async setFight(row: "hero" | "pet", changes: Readonly<Record<string, number>>): Promise<void> {
    for (const [key, value] of Object.entries(changes)) await this.act("uif", key, value, row === "pet");
    this.keepFight(row, changes);
  }
  async setFightSkill(row: "hero" | "pet", place: number, skill: { readonly id: number; readonly level: number }, changes: Dict): Promise<void> {
    await this.act("skillSetBattle", skill.id, skill.level, place, row === "pet");
    this.keepFight(row, changes);
  }
  say(room: OpenRoom, words: string): Promise<void> {
    const whisper = whisperIn(words);
    return whisper ? this.askQuiet("wisper", 0, PERSON, ROOMS.world, whisper) : this.askQuiet("say", Number(this.me), PERSON, ROOMS[room], words);
  }
  /** Life and mana of the character and its fighting pet, free of charge. The server refuses it in a fight and for a fallen character. */
  healFull(): Promise<void> { return this.askQuiet("useBloodBag"); }
  /** One thing with this template, as the quick bar uses it. The smallest pile goes first. */
  pileOf(template: number): { readonly thing: Owned | undefined; readonly count: number } {
    const piles = [...lying(this.things, Places.bag).values()].filter((one) => !one.equipment && one.template === template).sort((one, two) => one.count - two.count);
    return { thing: piles[0], count: piles.reduce((sum, { count }) => sum + count, 0) };
  }
  dropAura(id: number): Promise<void> { return this.askQuiet("delBuffClient", id); }
  givePoints(draft: Draft): Promise<void> { return this.askQuiet("changeProperty", pointsOf(draft)); }
  /** The server wants the second password for this. */
  async levelUp(second: string): Promise<boolean> { return Boolean(await this.line.ask("lvUp", numberOf(this.self, "level"), md5(second))); }
  use(thing: number, count: number, onPet: boolean, pet = this.pet): Promise<void> {
    const target = [onPet ? ON_PET : ON_SELF, onPet ? pet : NOBODY, thing];
    return count > 1 ? this.act("useMultiItem", ...target, count) : this.act("useItem", ...target);
  }
  /** How many boxes of this kind the server opens with one call: 1 when it has to be opened alone. */
  boxesToOpen(thing: number): Promise<number> { return this.askNumber("bagsToOpen", thing); }
  /** Tells how many were opened. When it stops early a note of the server says why. */
  openBoxes(thing: number, count: number): Promise<number> { return this.askNumber("openBags", thing, count); }
  useSpecial(call: "itemToTarget" | "useWeddingBag" | "useRedBag", thing: number): Promise<void> { return this.act(call, thing); }
  moveThing(from: number, to: number): Promise<void> { return this.act("moveItem", from, to); }
  /** Pages count from 1. After those of the bag come the one for quest things and the one for pet things. */
  moveToPage(from: number, page: number): Promise<void> {
    return page > BAG_PAGES ? this.act("moveItemToPage", from, OWN_KIND, page - BAG_PAGES - 1 + OWN_FIRST) : this.act("moveItemToPage", from, BAG_KIND, page);
  }
  split(from: number, to: number, count: number): Promise<void> { return this.act("moveItemNum", from, to, count); }
  bind(thing: number): Promise<void> { return this.act("bindItem", thing); }
  /** For precious things the server wants the second password. */
  drop(thing: number, second = ""): Promise<void> { return this.act("dropItem", thing, ...(second ? [md5(second)] : [])); }
  sortBag(): Promise<void> { return this.act("bagSort"); }
  async payWith(purse: Purse): Promise<void> {
    await this.act("changeMoneyType", PURSE_NUMBERS[purse]);
    this.pay = purse === "money" || purse === "moneyBind" ? { ...this.pay, silver: purse } : { ...this.pay, gold: purse };
  }
  /** The big shop has its own call. A refusal comes as a note. */
  buy(good: number, count: number, big: boolean, shown?: readonly Price[]): Promise<void> { return this.act(big ? "buySystemItemClient" : "buyAmountItemClient", good, count, ...(shown ? [shown] : [])); }
  /** Sells all of a pile. Precious things want the second password. */
  sell(thing: number, second = ""): Promise<void> { return this.act("sellItem", thing, second && md5(second)); }
  /** Picks from a bag with choices. True while there is more to pick. */
  async pick(bag: number, at: number): Promise<boolean> {
    const left = Number(await Promise.race([this.line.ask("selMultiItemByIdx", bag, at), late()]));
    if (left < 0) throw new Error("Chưa lấy được món này.");
    return left > 0;
  }
  wear(item: number): Promise<void> { return this.act("equipOn", item, -1); }
  /** Puts a worn thing into the first free place of the bag. */
  takeOff(item: number): Promise<void> { return this.act("equipOff", item, -1); }
  /** Takes the number of the wanted level. A refusal comes as a notice of the server. */
  learnSkill(skill: number, from: number, known: boolean): Promise<void> {
    if (from === From.guild) return this.act(known ? "improveGuildSkill" : "addGuildSkill", skill);
    return this.act(!known && from === From.training ? "addTrainingSkill" : "skillLearnByClient", skill);
  }
  givePetPoints(pet: number, draft: Draft): Promise<void> { return this.act("changePetProperty", pet, pointsOf(draft)); }
  setPetState(pet: number, state: number): Promise<void> { return this.act("changePetState", pet, state); }
  renamePet(pet: number, name: string): Promise<void> { return this.act("changePetName", pet, name); }
  lockPet(pet: number): Promise<void> { return this.act("bindedPetByPlayer", pet); }
  dressPet(pet: number, thing: number): Promise<void> { return this.act("petEquipOn", pet, thing); }
  undressPet(pet: number, thing: number): Promise<void> { return this.act("petEquipOff", pet, thing); }
  /** Skill places count from 1. */
  openPetSkill(pet: number, place: number): Promise<void> { return this.act("petOpenSkill", pet, place); }
  raisePetSkill(pet: number, place: number): Promise<void> { return this.act("petUpSkill", pet, place); }
  /** The server wants the second password for this. */
  clearPetSkill(pet: number, place: number, second: string): Promise<void> { return this.act("petDelSkill", pet, place, md5(second)); }
  /** The skill goes into the first empty place. The answer alone tells how many books are left. */
  async readPetBook(pet: number, book: number): Promise<string> {
    const { f, rf, n } = dict(await Promise.race([this.line.ask("petBook", pet, book), late()]));
    if (Number(f) === 1 && rf !== true) throw new Error("Pet đã biết chiêu này hoặc chiêu cùng loại, hoặc không còn ô trống.");
    if (Number(f) !== 1) throw new Error("Pet này không học được sách này.");
    this.left(book, Number(n ?? 1));
    return "Pet đã học chiêu mới.";
  }
  private left(thing: number, count: number): void {
    this.keepThings(count > 0 ? CHANGES.onUpChaSlotStackNum!(this.things, thing, count) : CHANGES.onDelCharactorSlot!(this.things, thing));
  }
  /** The server takes a medicine in a fight without a word about the bag. */
  tookMedicine(thing: number): void {
    const pile = this.things.get(thing);
    if (pile) this.left(thing, pile.count - 1);
  }
  /** The pet is gone for good. Precious ones need the second password. */
  freePet(pet: number, second = ""): Promise<void> { return this.act("delPetByClient", pet, ...(second ? [md5(second)] : [])); }

  startWalk(x: number, y: number, route: Route): void { this.line.send("udcr", { id: Number(this.me), route, x, y }); }
  endWalk(x: number, y: number, dir: number): void { this.line.send("udcp", x, y, x, y, dir, null); }
  get fightsWhileStill(): boolean { return [...this.auras.values()].some(({ state }) => state === FIGHTS_WHILE_STILL); }
  /** Asks whether a monster waits here. The server decides, and starts the fight by itself. */
  lookForMonsters(x: number, y: number): void { this.line.send("cbom", x, y); }
  clickBoss(id: string): Promise<Value> { return this.line.ask("clickBoss", Number(id.replace("boss", ""))); }
  order(orders: readonly Order[]): Promise<Value> { return this.line.ask("battleUpdateCmd", orders as unknown as Value); }
  async endFight(): Promise<void> {
    const answer = dict(await this.line.ask("battlePlayEnd"));
    const palace = reportOf(answer.s);
    if (palace) { const won = Number(answer.r) === 1; this.onPalaceFight(palace, won); return; }
    const rewards = dict(answer.rewards);
    /** The server adds this money without a word of its own; the experience and the things are told by their own calls. */
    this.note(coinsOf("moneyBind", Number(rewards.money ?? 0)));
  }
  revive(): Promise<void> { return this.act("reliveUseItem"); }
  /** Fallen until it gets up with a Hình Nhân or at the safe place. */
  get isDown(): boolean { return numberOf(this.self, "finalHp") > 0 && numberOf(this.self, "currentHp") <= 0; }
  /** What gets a fallen character up on the spot. */
  get standIns(): number { return STAND_INS.reduce((sum, template) => sum + this.pileOf(template).count, 0); }
  /** Back to the safe place of the map. The answer tells where that is. */
  async goSafe(): Promise<readonly [x: number, y: number]> {
    const answer = await Promise.race([this.line.ask("toSafe"), late()]);
    refused(answer);
    return [Number(dict(answer).posX), Number(dict(answer).posY)];
  }
  clickNpc(id: string): Promise<Value> { return this.line.ask("clickNpc", Number(id.replace("npc", ""))); }
  /** Chooses a line of a menu the server sent. */
  choose(func: string): Promise<Value> { return this.line.ask("npcScript", func); }
  /** For lines of a menu that are answered with a note. The note is what it says. */
  async askKeeper(func: string): Promise<string> {
    const note = this.line.next("a");
    note.catch(() => undefined);
    /** The server answers the choice itself only when it refuses. */
    return plain((await Promise.race([note, this.choose(func).then(() => note)]))[0]);
  }
  async trials(): Promise<Trials> { return trialsOf(await this.line.ask("trialsPanelInit")); }
  async startTrial(floor: number): Promise<void> { await this.line.ask("trialsStart", floor); }
  async takeTrial(floor: number): Promise<void> { await this.line.ask("trialsFirstKillAwardTake", floor); }
  beginFlight(): void { this.line.send("beginFlying"); }
  endFlight(): void { this.line.send("stopFlying"); }
  /** Goes to any map with a scroll. Without one the server takes gold instead, so nobody may ask then. */
  /** A leader takes the whole group along. Whoever flies alone is taken out of the group. */
  fly(map: number, group: boolean): Promise<Value> { return this.line.ask(group ? "useTransportGroup" : "useTransport", map); }
  service(npc: number, choice: number): Promise<Value> { return this.line.ask("npcFuncOther", npc, choice); }
  openService(npc: number): Promise<Value> { return this.line.ask("npcFuncClick", npc); }
  /** The chest opens only with the second password. */
  openChest(npc: number, password: string): Promise<Value> { return this.line.ask("npcFuncClick", npc, md5(password)); }
  takeQuest(quest: number, npc: number): Promise<Value> { return this.line.ask("takeQuest", quest, npc); }
  /** Takes a quest and waits for it to come: the server gives no other answer. Things that lay in the bag before, and those the giver hands over, are counted only when the quests are read again. */
  async takeQuestFrom(quest: number, npc: number, counts: boolean): Promise<Progress | undefined> {
    await Promise.race([this.askFor("onAddChaQuest", "takeQuest", quest, npc), late()]);
    if (counts && endsAt(this.quests.get(quest), npc) && this.quests.get(quest)?.state !== QuestState.done) {
      await Promise.race([this.loadQuests(), late()]).catch((error: unknown) => console.warn("The quests could not be read.", error));
    }
    return this.quests.get(quest);
  }
  /** "gift" is the number of the gift the player chose, where the quest lets one choose. */
  async finishQuest(quest: number, npc: number, gift?: number): Promise<void> {
    const taker = { job: Number(this.self.classId), level: this.level };
    const s = gift ?? (await giftFor(await questRow(quest), taker, ([, , , , id, table]) => itemRow(table === EQUIPMENT, id)));
    const { flag, msg } = dict(await this.line.ask("finishQuest", { i: quest, s, n: npc }));
    if (!flag) throw new Error(String(msg ?? "Chưa trả được nhiệm vụ này."));
    this.forgetQuest(quest);
    if (quest !== SUPPLY_CHEST_QUEST) { this.done = new Set([...this.done, quest]); return; }
    await this.loadQuests().catch((error: unknown) => console.warn("The quests could not be read.", error));
  }
  /** The first round comes as a quest of its own. */
  async takeLoop(loop: number, npc: number): Promise<boolean> {
    const answer = this.line.next("onTakeLoop");
    this.line.send("takeLoop", loop, npc);
    return Boolean(dict((await answer)[0]).flag);
  }
  async dropLoop(loop: number): Promise<void> {
    const answer = this.line.next("onCancelLoopQuest");
    this.line.send("cancelLoop", loop);
    if (!dict((await answer)[0]).flag) throw new Error("Không thể xóa vòng vừa nhận!");
  }
  /** Gives the quest of a round again when it was lost. */
  repairLoop(loop: number): void { this.line.send("loopRepaire", loop); }
  /** The quests on the board now. The server mixes them anew every time. */
  async boardQuests(): Promise<readonly number[]> {
    const { f, data } = dict(await this.line.ask("initCB"));
    return f ? listOf(data).map(dict).map(({ id }) => Number(id)) : [];
  }
  /** Tells the server which quest the automatic player hunts a pet for, 0 for none. It then lets only that creature come, and the catch succeeds. */
  async huntFor(quest: number): Promise<void> { await this.line.ask("autoCatch", quest); }
  async handbook(): Promise<Marks> { return marksOf(await this.line.ask("bossDailyGetData")); }
  async fightHandbook(boss: number): Promise<void> { await this.line.ask("bossDailyBattle", boss); }
  /** Takes a quest by its place on the board. */
  async takeFromBoard(place: number): Promise<void> {
    const { f, info } = dict(await this.line.ask("takeCBQuest", place));
    if (!f) throw new Error(typeof info === "string" ? `Bảng nhiệm vụ không giao: ${info}.` : "Bảng nhiệm vụ không giao nhiệm vụ này.");
  }
  /** Hangs up a new board with a banner, by its place among BANNERS. */
  async refreshBoard(banner: number): Promise<void> {
    const refusal = boardRefusal(await this.line.ask("initCBByItem", banner));
    if (refusal !== undefined) throw new Error(refusal);
  }
  useGate(id: number): Promise<Value> { return this.line.ask("sceneChange", id); }
}
