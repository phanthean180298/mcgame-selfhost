/** The prepared texts of the game: people, quests and roads. */
import type { Titles } from "../game/titles.ts";
import type { MapTips } from "../game/mapTips.ts";
import type { VipData } from "../game/vip.ts";
import type { GatherData } from "../game/gathering.ts";
import type { DecoData } from "../game/deco.ts";
import type { WardrobeData } from "../game/wardrobe.ts";
import type { WornData } from "../game/worn.ts";
import type { ObsidianData } from "../game/obsidian.ts";
import type { HeartData } from "../game/hearts.ts";
import type { StoneData } from "../game/petStones.ts";
import type { ExplorerData } from "../game/explorer.ts";
import type { GameRules } from "../game/gems.ts";
import type { CourseData } from "../game/course.ts";
import type { LandData } from "../game/guildLand.ts";
import type { NineBossData } from "../game/nineBoss.ts";
import type { FairData } from "../game/fair.ts";
import type { SmallGamesData } from "../game/smallGames.ts";
import type { SoulTreeData } from "../game/trueSoul.ts";
import type { PointShop } from "../game/pointShop.ts";
import type { TripleData } from "../game/triple.ts";
import type { PlazaData } from "../game/plaza.ts";
import type { TulaData } from "../game/tula.ts";
import type { PrayerData } from "../game/prayers.ts";
import type { SealData } from "../game/seals.ts";
import type { RealmData } from "../game/secretRealm.ts";
import type { CarvingData } from "../game/carving.ts";
import type { CardData } from "../game/cards.ts";
import type { FurnaceData } from "../game/furnace.ts";
import type { TrialsData } from "../game/trials.ts";
import type { KyLinhData } from "../game/kyLinh.ts";
import type { SpiritData } from "../game/warSpirits.ts";
import type { CrystalData } from "../game/crystals.ts";
import type { Achievements } from "../game/achievements.ts";
import type { DailyData } from "../game/daily.ts";
import type { AutoData } from "../game/auto.ts";
import type { Potions } from "../game/aids.ts";
import type { Boss } from "../game/bosses.ts";
import type { Page } from "../game/imprint.ts";
import type { MountData } from "../game/mount.ts";
import type { AwakenData } from "../game/awaken.ts";
import type { FeatherData } from "../game/petFeather.ts";
import type { BookData } from "../game/petBook.ts";
import type { EvolutionData } from "../game/petEvolution.ts";
import type { SoulData } from "../game/petSoul.ts";
import type { GuardData } from "../game/petGuard.ts";
import type { MedalData } from "../game/medals.ts";
import type { TalentData } from "../game/petTalents.ts";
import type { LoopRow, OpenQuest } from "../game/questBook.ts";
import type { Ways } from "../game/quests.ts";
import type { Good, Sales, Shops } from "../game/shop.ts";
import type { Family } from "../game/skills.ts";
import type { FairyData } from "../game/fairies.ts";
import type { StarData } from "../game/stars.ts";
import type { ExtraTables } from "../game/gearExtras.ts";
import type { NameTables, SkillFacts, StateFacts, SuitFacts, ThingFacts } from "../game/tips.ts";
import type { Craft } from "../game/workshop.ts";
import { number } from "../game/numbers.ts";
import { make } from "./dom.ts";

export type Service = readonly [choice: number, name: string, cost: number];
export type NpcRow = readonly [icon: string, words: string, ways: readonly Service[]];
export type Thing = readonly [name: string, count: number, icon: string, kind: number, id: number, table?: number, gift?: number, quality?: number];
export type QuestRow = readonly [name: string, info: string, start: string, complete: string, exp: number, money: number, needs: readonly Thing[], gifts: readonly Thing[], facts?: QuestFacts];
/** Somebody on a map, and where one finds them. */
export type Person = readonly [name: string, map: string, id?: number, at?: number, x?: number, y?: number];
/** Who gives a quest and who takes it, each with the name of the map; what it costs; the number of the round it belongs to; and the kind of money it pays. */
export interface QuestFacts { readonly type: number; readonly kind: string; readonly color: number; readonly pays: number; readonly loop?: number; readonly from?: Person; readonly to?: Person; readonly price?: readonly [name: string, count: number]; readonly surprise?: string; /** Of the gifts only those for the own class count. */ readonly byClass?: true; /** The player takes one of the gifts. */ readonly choose?: true }
export interface Roads { readonly ways: Ways; readonly names: Readonly<Record<string, string>>; readonly hunts: Readonly<Record<string, readonly number[]>> }

/** The last two stand only with things for pets: which pets a piece of gear is made for, and how good a pet must be for a book. Bonuses of equipment stand with the item itself, so only what never changes is here. A thing is used from the bag when its use is 1 or 3, and on a pet when it is 2 or 3. */
export type ItemRow = readonly [name: string, icon: string, info: string, level: number, color: number, classes: readonly number[], use: number, type: number, only?: readonly number[], quality?: number];

const files = new Map<string, Promise<unknown>>();
/** Every data file is read once. A failed one is asked for again next time. */
function read(name: string): Promise<unknown> {
  const known = files.get(name);
  if (known) return known;
  const asked = fetch(`/art/data/${name}.json`).then((answer) => {
    if (!answer.ok) throw new Error("Chưa tải được dữ liệu. Hãy thử lại.");
    return answer.json() as Promise<unknown>;
  });
  asked.catch(() => files.delete(name));
  files.set(name, asked);
  return asked;
}
export const npcRow = async (id: number): Promise<NpcRow> => ((await read("npcs")) as Record<string, NpcRow>)[id] ?? ["", "", []];
/** A question and its choices. The right one is known to the server alone. */
export type AnswerRow = readonly [question: string, a: string, b: string, c: string, d: string];
export const answerRow = async (id: number): Promise<AnswerRow | undefined> => ((await read(`answers/${Math.floor(id / 100)}`)) as Record<string, AnswerRow>)[id];
export const questRow = async (id: number): Promise<QuestRow | undefined> => ((await read(`quests/${Math.floor(id / 100)}`)) as Record<string, QuestRow>)[id];
const ITEMS_IN_FILE = 200;
export const itemRow = async (equipment: boolean, id: number): Promise<ItemRow | undefined> =>
  ((await read(`items/${equipment ? "e" : "i"}${Math.floor(id / ITEMS_IN_FILE)}`)) as Record<string, ItemRow>)[id];
export type SkillRow = readonly [name: string, icon: string, kind: number, target: number, mp: number, sp: number];
export const skillRow = async (id: number): Promise<SkillRow | undefined> => ((await read("skills")) as Record<string, SkillRow>)[id];
export const stateRow = async (id: number): Promise<readonly [name: string, icon: string] | undefined> => ((await read("states")) as Record<string, readonly [string, string]>)[id];
/** What the explanations under the mouse say beyond names. */
const facts = async <Facts>(letter: string, id: number): Promise<Facts | undefined> => ((await read(`tips/${letter}${Math.floor(id / ITEMS_IN_FILE)}`)) as Record<string, Facts>)[id];
export const tipNames = async (): Promise<NameTables> => (await read("tips/names")) as NameTables;
export const thingFacts = (equipment: boolean, id: number): Promise<ThingFacts | undefined> => facts(equipment ? "e" : "i", id);
export const skillFacts = (id: number): Promise<SkillFacts | undefined> => facts("s", id);
export const stateFacts = (id: number): Promise<StateFacts | undefined> => facts("b", id);
export const medalData = async (): Promise<MedalData> => (await read("medals")) as MedalData;
export const petTalents = async (): Promise<TalentData> => (await read("petTalents")) as TalentData;
export const obsidianData = async (): Promise<ObsidianData> => (await read("obsidian")) as ObsidianData;
export const heartData = async (): Promise<HeartData> => (await read("hearts")) as HeartData;
export const stoneData = async (): Promise<StoneData> => (await read("petStones")) as StoneData;
export const explorerData = async (): Promise<ExplorerData> => (await read("explorer")) as ExplorerData;
export const spiritData = async (): Promise<SpiritData> => (await read("warSpirits")) as SpiritData;
export const kyLinhData = async (): Promise<KyLinhData> => (await read("kyLinh")) as KyLinhData;
export const carvingData = async (): Promise<CarvingData> => (await read("carvings")) as CarvingData;
export const gameRules = async (): Promise<GameRules> => (await read("gameRules")) as GameRules;
export const courseData = async (): Promise<CourseData> => (await read("course")) as CourseData;
export const fairData = async (): Promise<FairData> => (await read("fair")) as FairData;
export const smallGamesData = async (): Promise<SmallGamesData> => (await read("smallGames")) as SmallGamesData;
export const nineBossData = async (): Promise<NineBossData> => (await read("nineBoss")) as NineBossData;
export const trueSoulData = async (): Promise<SoulTreeData> => (await read("trueSoul")) as SoulTreeData;
export const pointShops = async (): Promise<Readonly<Record<string, PointShop>>> => (await read("pointShops")) as Record<string, PointShop>;
export const plazaData = async (): Promise<PlazaData> => (await read("plaza")) as PlazaData;
export const tulaData = async (): Promise<TulaData> => (await read("tula")) as TulaData;
export const tripleData = async (): Promise<TripleData> => (await read("triple")) as TripleData;
export const prayerData = async (): Promise<PrayerData> => (await read("prayers")) as PrayerData;
export const sealData = async (): Promise<SealData> => (await read("seals")) as SealData;
export const realmData = async (): Promise<RealmData> => (await read("secretRealm")) as RealmData;
export const cardData = async (): Promise<CardData> => (await read("cards")) as CardData;
export const furnaceData = async (): Promise<FurnaceData> => (await read("furnace")) as FurnaceData;
export const trialsData = async (): Promise<TrialsData> => (await read("trials")) as TrialsData;
export const crystalData = async (): Promise<CrystalData> => (await read("crystals")) as CrystalData;
export const extraTables = async (): Promise<ExtraTables> => (await read("tips/extras")) as ExtraTables;
export const suitFacts = async (id: number): Promise<SuitFacts | undefined> => ((await read("tips/suits")) as Record<string, SuitFacts>)[id];
/** The explanation of a pet skill. */
export const petSkillWords = async (id: number): Promise<string> => ((await read("petSkills")) as Record<string, string>)[id] ?? "";
/** Every skill a class can have. */
export const skillBook = async (hero: number): Promise<readonly Family[]> => (await read(`skillBook/${hero}`)) as readonly Family[];
/** The experience of every level, added up. */
export const petTemplate = async (id: number): Promise<Readonly<Record<string, string | number>> | undefined> => ((await read("petTemplates")) as Record<string, Readonly<Record<string, string | number>>>)[id];
export const petLevels = async (): Promise<readonly number[]> => (await read("petLevels")) as readonly number[];
export const levels = async (): Promise<readonly number[]> => (await read("levels")) as readonly number[];
/** What every medicine gives back in a fight. */
export const potions = async (): Promise<Potions> => (await read("potions")) as Potions;
export const shops = async (): Promise<Shops> => (await read("shops")) as Shops;
export const sales = async (): Promise<Sales> => (await read("sales")) as Sales;
export const vipGoods = async (): Promise<readonly Good[]> => (await read("vipGoods")) as readonly Good[];
export const bosses = async (): Promise<readonly Boss[]> => (await read("bosses")) as readonly Boss[];
export const imprintPages = async (): Promise<readonly Page[]> => (await read("imprints")) as readonly Page[];
export const gatherData = async (): Promise<GatherData> => (await read("gathering")) as GatherData;
export const autoData = async (): Promise<AutoData> => (await read("auto")) as AutoData;
export const craftData = async (): Promise<Craft> => (await read("workshop")) as Craft;
export const guardData = async (): Promise<GuardData> => (await read("petGuard")) as GuardData;
export const soulData = async (): Promise<SoulData> => (await read("petSouls")) as SoulData;
/** How many pictures the film of each gem has. */
export const soulFilms = async (): Promise<Readonly<Record<string, number>>> => (await read("soulFilms")) as Readonly<Record<string, number>>;
export const petBookData = async (): Promise<BookData> => (await read("petBook")) as BookData;
export const evolutionData = async (): Promise<EvolutionData> => (await read("petEvolution")) as EvolutionData;
export const featherData = async (): Promise<FeatherData> => (await read("petFeathers")) as FeatherData;
export const awakenData = async (): Promise<AwakenData> => (await read("awaken")) as AwakenData;
export const mountData = async (): Promise<MountData> => (await read("mounts")) as MountData;
export const starData = async (): Promise<StarData> => (await read("stars")) as StarData;
export const fairyData = async (): Promise<FairyData> => (await read("fairies")) as FairyData;
export const decoData = async (): Promise<DecoData> => (await read("deco")) as DecoData;
export const wardrobeData = async (): Promise<WardrobeData> => (await read("wardrobe")) as WardrobeData;
export const wornData = async (): Promise<WornData> => (await read("worn")) as WornData;
export const mapTips = async (): Promise<MapTips> => (await read("mapTips")) as MapTips;
export const roads = async (): Promise<Roads> => (await read("roads")) as Roads;

export interface HelpPage { readonly id: string; readonly name: string; readonly chapter: boolean; readonly lines: readonly (readonly [words: string, heading: number])[] }
/** The rounds of quests: their name and how many quests one has. */
export const loopRows = async (): Promise<Readonly<Record<string, LoopRow>>> => (await read("loops")) as Record<string, LoopRow>;
export const loopRow = async (id: number): Promise<LoopRow | undefined> => (await loopRows())[id];
/** The quests one may be able to take. */
export const openQuests = async (): Promise<readonly OpenQuest[]> => (await read("questbook")) as readonly OpenQuest[];
/** What healing costs by level: the income of that level. */
export const incomes = async (): Promise<readonly number[]> => (await read("incomes")) as readonly number[];
/** A name in the words that one can press: it leads to a map or a person, or to a page of the help. */
export interface Link { readonly name: string; readonly color: string; readonly goal?: { readonly map: number; readonly at?: readonly [number, number]; readonly npc?: string }; readonly help?: string }
export type Words = readonly (string | Link)[];
/** Something to do in the game. The stars tell how hard it is and what one gets for it, a boss has a figure. */
export interface Play { readonly name: string; readonly level: number; readonly who: Words; readonly where: readonly Link[]; readonly time: string; readonly line: string; readonly words: Words; readonly picture: string; readonly stars?: readonly (readonly [name: string, count: number])[]; readonly look?: string; readonly dye?: number; readonly isInTheAir?: boolean }
export interface Plays { readonly events: readonly Play[]; readonly levels: readonly Play[]; readonly money: readonly Play[]; readonly treasure: readonly Play[]; readonly sports: readonly Play[]; readonly dungeons: readonly Play[]; readonly bosses: readonly Play[] }
/** A pet that the shop sells for gold: its talents are those written for its kind. */
export interface PetOnSale { readonly name: string; readonly info: string; readonly look: string; readonly color: number; readonly level: number; readonly rank: number; readonly kind: number; readonly element: number; readonly talents: readonly number[]; readonly skills: readonly number[]; readonly good: number; readonly gold: number }
export interface Guides { readonly pets: readonly PetOnSale[]; readonly news: string; readonly help: readonly HelpPage[] }
export const achievements = async (): Promise<Achievements> => (await read("achievements")) as Achievements;
export const teamNames = async (): Promise<readonly string[]> => (await read("teamNames")) as readonly string[];
export const dailyData = async (): Promise<DailyData> => (await read("daily")) as DailyData;
export const titleTable = async (): Promise<Titles> => (await read("titles")) as Titles;
export const vipData = async (): Promise<VipData> => (await read("vip")) as VipData;
export const plays = async (): Promise<Plays> => (await read("plays")) as Plays;
/** Buildings, builders and skills of the land of a guild. */
export const landData = async (): Promise<LandData> => (await read("guildLand")) as LandData;
export const guides = async (): Promise<Guides> => (await read("guides")) as Guides;

export { number };
export const part = (title: string, ...inside: readonly Node[]): HTMLElement => make("section", "well", make("h3", "", title), ...inside);
export function thing([name, count, icon]: Thing, before = "", after = ""): HTMLElement {
  const picture = make("img");
  Object.assign(picture, { src: `/art/icons/${icon}`, alt: "", width: 32, height: 32 });
  return make("p", "thing", ...(icon ? [picture] : []), `${before}${name}${after || (count > 1 ? ` x${count}` : "")}`);
}
/** What a quest gives, or nothing at all. */
export function rewards([, , , , exp, money, , gifts]: QuestRow, times = 1): readonly HTMLElement[] {
  const words = [...(exp > 0 ? [`${number.format(exp * times)} kinh nghiệm`] : []), ...(money > 0 ? [`${number.format(money * times)} tiền`] : [])];
  return words.length + gifts.length > 0 ? [part("Phần thưởng", ...words.map((line) => make("p", "", line)), ...gifts.map((gift) => thing(gift)))] : [];
}
