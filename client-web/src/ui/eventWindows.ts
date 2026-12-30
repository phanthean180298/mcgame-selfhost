/** Which window an event button opens, by the event number of the original. A new event window needs one line here. */
import type { Session } from "../game/session.ts";
import { AttendancePanel } from "./attendancePanel.ts";
import { PetBookPanel } from "./petBookPanel.ts";
import { EvolutionPanel } from "./evolutionPanel.ts";
import { MedalPanel } from "./medalPanel.ts";
import { TalentPanel } from "./talentPanel.ts";
import { BundlePanel } from "./bundlePanel.ts";
import { EnergyPanel } from "./energyPanel.ts";
import { BossPanel } from "./bossPanel.ts";
import { ImprintPanel } from "./imprintPanel.ts";
import { PrayerPanel } from "./prayerPanel.ts";
import { TriplePanel } from "./triplePanel.ts";
import { VipShopPanel } from "./vipShopPanel.ts";
import { StarMapPanel } from "./starMapPanel.ts";
import { QuizPanel } from "./quizPanel.ts";
import { MazePanel } from "./mazePanel.ts";
import { CrystalPanel } from "./crystalPanel.ts";
import { ObsidianPanel } from "./obsidianPanel.ts";
import { HeartPanel } from "./heartPanel.ts";
import { PetStonePanel } from "./petStonePanel.ts";
import { ExplorerPanel } from "./explorerPanel.ts";
import { KyLinhPanel } from "./kyLinhPanel.ts";
import { SealPanel } from "./sealPanel.ts";
import { SmallGamesPanel } from "./smallGamesPanel.ts";
import { FairPanel } from "./fairPanel.ts";
import { SweepPanel } from "./sweepPanel.ts";
import { NineBossPanel } from "./nineBossPanel.ts";
import { TrueSoulPanel } from "./trueSoulPanel.ts";
import { CoursePanel } from "./coursePanel.ts";
import { ContestPanel } from "./contestPanel.ts";
import { RealmPanel } from "./realmPanel.ts";
import { CarvingPanel } from "./carvingPanel.ts";
import { CardPanel } from "./cardPanel.ts";
import { FurnacePanel } from "./furnacePanel.ts";
import { GhostPanel } from "./ghostPanel.ts";
import { TrialsPanel } from "./trialsPanel.ts";
import { SpiritPanel } from "./spiritPanel.ts";
import { MazeRun } from "./mazeRun.ts";
import { cardDoors, soulWindows } from "./soulWindows.ts";
import { Maze } from "../game/maze.ts";
import type { Meeting } from "./personLines.ts";

/** The window of VIP has no button of its own in the bar. */
export const VIP = -3;
export function eventWindows(session: Session, ui: HTMLElement, tell: (words: string) => void, others: Readonly<Record<number, () => void>>, meeting: () => Meeting): (id: number, name: string) => void {
  const attendance = new AttendancePanel(session, ui, tell);
  const evolution = new EvolutionPanel(session, ui, tell);
  const petBook = new PetBookPanel(session, ui, tell, (pet) => evolution.show(pet));
  const bosses = new BossPanel(session, ui, tell);
  const imprints = new ImprintPanel(session, ui, tell);
  const triple = new TriplePanel(session, ui, tell);
  const prayers = new PrayerPanel(session, ui, tell);
  const vipShop = new VipShopPanel(session, ui, () => others[VIP]?.(), tell);
  const energy = new EnergyPanel(session, ui, tell, () => evolution.show(0));
  const bundles = new BundlePanel(session, ui, tell);
  const quiz = new QuizPanel(session, ui, tell, meeting);
  const palaces = new StarMapPanel(session, ui, tell);
  const medals = new MedalPanel(session, ui, tell);
  const talents = new TalentPanel(session, ui, tell);
  const obsidian = new ObsidianPanel(session, ui, tell);
  const hearts = new HeartPanel(session, ui, tell);
  const petStones = new PetStonePanel(session, ui, tell);
  const explorer = new ExplorerPanel(session, ui, tell);
  const spirits = new SpiritPanel(session, ui, tell);
  const kyLinh = new KyLinhPanel(session, ui, tell);
  const seals = new SealPanel(session, ui, tell);
  const smallGames = new SmallGamesPanel(session, ui, tell);
  const fair = new FairPanel(session, ui, tell);
  const sweeps = new SweepPanel(session, ui, tell);
  const nineBoss = new NineBossPanel(session, ui, tell);
  const trueSoul = new TrueSoulPanel(session, ui, tell);
  const course = new CoursePanel(session, ui, tell);
  const contest = new ContestPanel(session, ui, tell);
  const realm = new RealmPanel(session, ui, tell);
  const carvings = new CarvingPanel(session, ui, tell);
  const cards = new CardPanel(session, ui, tell, () => soulWindows(session, ui, tell).oracle());
  cardDoors.set(session, () => cards.toggle());
  const furnace = new FurnacePanel(session, ui, tell);
  const ghosts = new GhostPanel(session, ui, tell);
  const trials = new TrialsPanel(session, ui, tell);
  const crystals = new CrystalPanel(session, ui, tell);
  const maze = new Maze(session);
  const inside = new MazePanel(maze, session, ui, tell);
  new MazeRun(maze, session, ui, tell);
  const windows: Readonly<Record<number, () => void>> = {
    29: () => petBook.toggle(),
    19: () => vipShop.toggle(),
    24: () => prayers.toggle(),
    55: () => triple.toggle(),
    38: () => session.sendOnly("canEnterTreasureHunt"),
    82: () => imprints.toggle(),
    49: () => bosses.toggle(),
    2: () => palaces.open(),
    12: () => bundles.toggle(),
    28: () => energy.toggle(),
    65: () => attendance.toggle(),
    26: () => medals.toggle(),
    35: () => talents.toggle(),
    16: () => quiz.toggle(),
    27: () => inside.toggle(),
    57: () => obsidian.toggle(),
    64: () => hearts.toggle(),
    71: () => petStones.toggle(),
    72: () => explorer.toggle(),
    61: () => spirits.toggle(),
    68: () => kyLinh.toggle(),
    39: () => seals.toggle(),
    79: () => contest.toggle(),
    80: () => course.toggle(),
    25: () => smallGames.toggle(),
    63: () => fair.toggle(),
    48: () => sweeps.toggle(),
    13: () => nineBoss.toggle(),
    58: () => trueSoul.toggle(),
    59: () => realm.toggle(),
    75: () => carvings.toggle(),
    14: () => cards.toggle(),
    51: () => furnace.toggle(),
    81: () => ghosts.toggle(),
    43: () => trials.toggle(),
    66: () => crystals.toggle(),
    ...others,
    18: () => soulWindows(session, ui, tell).oracle(),
  };
  return (id, name) => { const open = windows[id]; if (open) open(); else tell(`${name} chưa có trong bản mới.`); };
}
