import "../fonts/nunito.css";
import "./ui/style.css";
import { alertButton } from "./game/alerts.ts";
import { askBox, passwordOf, showBox } from "./ui/ask.ts";
import { showHeroes } from "./ui/heroes.ts";
import { EventBar } from "./ui/eventBar.ts";
import { eventWindows, VIP } from "./ui/eventWindows.ts";
import { showChat } from "./ui/chatBox.ts";
import { showBars } from "./ui/bars.ts";
import { Auto } from "./auto.ts";
import { AutoPanel } from "./ui/autoPanel.ts";
import { BagPanel } from "./ui/bagPanel.ts";
import { Deeds } from "./game/achievements.ts";
import { Diary } from "./game/daily.ts";
import { Mails } from "./game/mail.ts";
import { AchievementPanel } from "./ui/achievementPanel.ts";
import { TreatPanel } from "./ui/treatPanel.ts";
import { GEMS, STONES } from "./game/swap.ts";
import { SwapPanel } from "./ui/swapPanel.ts";
import { VipPanel } from "./ui/vipPanel.ts";
import { DiaryPage, type Ways } from "./ui/diaryPage.ts";
import { DailyPanel } from "./ui/dailyPanel.ts";
import { FindBackPanel } from "./ui/findBackPanel.ts";
import { PetArenaPanel } from "./ui/petArenaPanel.ts";
import { PetTeamPanel } from "./ui/petTeamPanel.ts";
import { MailPanel } from "./ui/mailPanel.ts";
import { ChestPanel } from "./ui/chestPanel.ts";
import { FarmPanel } from "./ui/farmPanel.ts";
import { GroupPanel } from "./ui/groupPanel.ts";
import { RecruitPanel } from "./ui/recruitPanel.ts";
import { FriendsPanel } from "./ui/friendsPanel.ts";
import { MarriagePanel } from "./ui/marriagePanel.ts";
import { WeddingPanel } from "./ui/weddingPanel.ts";
import { GuildPanel } from "./ui/guildPanel.ts";
import { HeroPanel } from "./ui/heroPanel.ts";
import { HelpPanel } from "./ui/helpPanel.ts";
import { showMapBar } from "./ui/mapBar.ts";
import { showGathering } from "./ui/gathering.ts";
import { LifePanel } from "./ui/lifePanel.ts";
import { MapPanel } from "./ui/mapPanel.ts";
import { OfflinePanel } from "./ui/offlinePanel.ts";
import { PetOrders } from "./ui/petOrders.ts";
import { PetPanel } from "./ui/petPanel.ts";
import { FairyPanel } from "./ui/fairyPanel.ts";
import { showPortraits } from "./ui/portraits.ts";
import { showPersonMenu } from "./ui/personMenu.ts";
import { PersonWindow } from "./ui/personPanel.ts";
import { PvpRoomsPanel } from "./ui/pvpRoomsPanel.ts";
import { Donates } from "./game/donate.ts";
import { ExchangePanel } from "./ui/exchangePanel.ts";
import { BountyPanel } from "./ui/bountyPanel.ts";
import { TradePanel } from "./ui/tradePanel.ts";
import { PlayPanel } from "./ui/playPanel.ts";
import { QuickBar } from "./ui/quickBar.ts";
import { RankPanel } from "./ui/rankPanel.ts";
import { AutoFightPanel } from "./ui/autoFightPanel.ts";
import { ChatConfigPanel } from "./ui/chatConfigPanel.ts";
import { SettingsPanel } from "./ui/settingsPanel.ts";
import { PointShopPanel } from "./ui/pointShopPanel.ts";
import { ShopPanel } from "./ui/shopPanel.ts";
import { showSideMenu } from "./ui/sideMenu.ts";
import { SkillPanel } from "./ui/skillPanel.ts";
import { WorkshopPanel } from "./ui/workshopPanel.ts";
import { farTravel } from "./ui/farTravel.ts";
import { QuestPanel } from "./ui/questPanel.ts";
import { showPlace } from "./ui/hud.ts";
import { ChannelPanel } from "./ui/channelPanel.ts";
import { showNet } from "./ui/netBox.ts";
import { signInForm } from "./ui/signIn.ts";
import { faceOver } from "./ui/faces.ts";
import { watchKeys } from "./ui/keys.ts";
import { watchLayers } from "./ui/layers.ts";
import { watchHover } from "./ui/hover.ts";
import { readFor } from "./ui/tips.ts";
import { watchTrays } from "./ui/trays.ts";
import { Fight } from "./fight.ts";
import { Party } from "./game/group.ts";
import { Recruit } from "./game/recruit.ts";
import { BLACK, FRIEND, Friends } from "./game/friends.ts";
import { PrivateChats } from "./game/privateChat.ts";
import { PrivateChatWindows } from "./ui/privateChat.ts";
import { Guilds } from "./game/guild.ts";
import { GuildLand } from "./game/guildLand.ts";
import { landData } from "./ui/data.ts";
import { wordsOf } from "./ui/dom.ts";
import { showGuildLand } from "./ui/guildBuildWindows.ts";
import { AutoAnswers } from "./game/autoAnswer.ts";
import { takeAccount } from "./game/comeBack.ts";
import { Session } from "./game/session.ts";
import { Conversation, QUIZ, SKILLS } from "./ui/talk.ts";
import { PlazaField } from "./ui/plazaField.ts";
import { PlazaPanel } from "./ui/plazaPanel.ts";
import { TripleField } from "./ui/tripleField.ts";
import { TulaField } from "./ui/tulaField.ts";
import { TulaPanel } from "./ui/tulaPanel.ts";
import { Scene } from "./world/scene.ts";

watchHover();
const [PLAZA_MAP, TULA_MAP] = [76, 78];
/** Windows of events that the list of the day names by the window number of the original. */
const DAILY_EVENTS = [[825, 16, "Đố vui"], [849, 14, "Thẻ bài"], [861, 22, "C.trường"], [881, 27, "Mê Trận"], [883, 28, "N.lượng"], [931, 49, "Sổ ma thú"], [979, 75, "Điêu khắc"], [993, 81, "Ảo ma"]] as const;
const host = document.querySelector<HTMLElement>("#world")!;
const ui = document.querySelector<HTMLElement>("#ui")!;
const scene = new Scene();
const LOST = "Mất kết nối với máy chủ. Hãy tải lại trang.";
/** The graphics start while the player types. */
const started = scene.start(host);

async function play(signing: Promise<Session>): Promise<void> {
  const session = await signing;
  scene.session = session;
  showHeroes(ui, session, async (hero) => {
    await started;
    const place = showPlace(ui);
    scene.onMap = place.map;
    scene.onError = (error) => place.tell(error instanceof Error ? error.message : String(error));
    scene.onSay = place.tell;
    scene.onLost = () => {
      place.stop(LOST);
      askBox(ui, "", LOST, () => location.reload(), undefined, ["Tải lại", "Đóng"]);
    };
    session.onNews = place.news;
    session.onFace = (who, code) => faceOver(ui, who, () => scene.headOf(who), code);
    readFor(session);
    /** What the server and the map say stands as a notice; words of the windows open a box where the original does. */
    const tell = (words: string): void => { if (!words) return; const button = alertButton(words); if (button) showBox(ui, "Thông báo", words, button); else place.tell(words); };
    session.lock.asks = (title) => passwordOf(ui, title);
    const party = new Party(session, { tell, ask: (...question) => askBox(ui, ...question), line: (ids) => scene.line(ids), scatter: (ids) => scene.scatter(ids) });
    const bag = new BagPanel(session, ui, tell);
    const donates = new Donates(session);
    const exchange = new ExchangePanel(session, donates, ui, tell);
    const shop = new ShopPanel(session, ui, tell, bag, donates, () => exchange.toggle());
    new PointShopPanel(session, ui, tell);
    const openEvent = eventWindows(session, ui, tell, { 0: () => daily.toggle(), 44: () => tulaWindow.toggle(), 41: () => plazaWindow.toggle(), 22: () => rooms.toggle(), [-2]: () => treats.toggle(), [VIP]: () => vip.toggle(), [-1]: () => tell("Hiện chưa có chương trình Phúc Lợi.") }, () => meeting);
    const events = new EventBar(ui, openEvent);
    session.onEvents = (ids) => events.show(ids);
    const talk = new Conversation(session, ui, place.tell, scene);
    session.onShop = (id) => { talk.close(); shop.open(id); };
    const triple = new TripleField(session, scene.pieces, talk, ui, tell);
    const tula = new TulaField(session, scene.pieces, tell);
    const tulaWindow = new TulaPanel(session, ui, () => scene.mapId === TULA_MAP, tell);
    const plaza = new PlazaField(session, scene.pieces, talk, tell);
    const plazaWindow = new PlazaPanel(session, ui, plaza, () => scene.mapId === PLAZA_MAP, tell);
    scene.pieces.onMeet = (id) => void (triple.meet(id) || tula.meet(id) || plaza.meet(id));
    scene.pieces.onCleared = () => { triple.end(); tula.end(); plaza.end(); };
    const mail = new MailPanel(new Mails(session, tell), session, ui, bag, tell);
    session.listen("initViewMailManagerPanel", () => { talk.close(); mail.show(); });
    const chest = new ChestPanel(session, ui, tell);
    session.onChest = () => { talk.close(); chest.show(); bag.show(chest.window); };
    const fairies = new FairyPanel(session, ui, tell);
    const pets = new PetPanel(session, ui, (partner, pet) => bag.showToUse(pet, partner), tell);
    const skills = new SkillPanel(session, ui, tell);
    const fight = new Fight(session, scene, ui, tell, { bag, skills, pets: new PetOrders(ui, tell) });
    const [deeds, diary] = [new Deeds(session), new Diary(session)];
    const product = showGathering(session, scene, ui, tell, bag);
    scene.mayWalk = () => !product.isOpen && fight.standing();
    const land = new GuildLand(session, { show: (one) => scene.build(one), hide: (id) => scene.leave(id), dress: (id, look) => scene.dress(id, look), has: (id) => scene.aboutOf(id) !== undefined, say: (words) => session.note({ room: "system", who: "", words }) }, landData, (error) => tell(wordsOf(error)));
    await session.enter(hero, scene, fight, talk);
    fight.standing();
    const map = new MapPanel(scene, ui, tell);
    place.onMap = () => map.toggle();
    const channel = new ChannelPanel(session, ui, () => scene.mapId, tell);
    showNet(ui.querySelector<HTMLElement>(".hud .place")!, session, scene, () => channel.toggle(), tell);
    const rank = new RankPanel(session, ui, () => ({ ...meeting, invite: (id) => party.invite(id), trade: (id, name) => trade.ask(id, name), shun: (name) => people.add(name, BLACK) }), tell);
    const autoFight = new AutoFightPanel(session, fight, ui, tell);
    const answers = new AutoAnswers();
    const settings = new SettingsPanel(session, ui, new ChatConfigPanel(answers, ui), {
      place: (x, y) => scene.place(session.me, x, y), tell, fights: () => autoFight.toggle(), isFighting: () => fight.fighting, picture: (kind) => { scene.picture = kind; },
      leave: (to) => { if (to === "heroes") session.backToHeroes(); else location.reload(); },
    });
    session.settingsChanged.add(() => scene.useSettings());
    scene.useSettings();
    const help = new HelpPanel(ui, tell);
    showMapBar(ui, session, { world: () => map.toggle(true), shop: () => shop.toggleBig(), rank: () => rank.toggle(), gear: () => settings.toggle(), howto: () => plays.toggle(), help: () => help.toggle() }, tell);
    const travel = farTravel(scene, ui, tell);
    const quests = new QuestPanel(session, scene, ui, tell, travel);
    const person = new HeroPanel(session, ui, tell);
    const meeting = { whisper: (name: string) => whisper(name), chat: (id: string, name: string) => privates.talk(id, name), info: (id: string) => other.show(id), befriend: (name: string) => people.add(name, FRIEND) };
    const recruit = new Recruit(session, tell);
    const searching = new RecruitPanel(session, recruit, ui, tell, meeting);
    const group = new GroupPanel(party, scene, ui, tell, () => searching.open(), () => Number(session.self.level ?? 0));
    const guilds = new Guilds(session, { tell, ask: (...question) => askBox(ui, ...question) });
    const people = new Friends(session, { tell, ask: (...question) => askBox(ui, ...question) });
    const privates = new PrivateChatWindows(new PrivateChats(session, (name) => people.relations.some((one) => one.kind === BLACK && one.name === name), tell, answers), session, ui);
    const guild = new GuildPanel(guilds, session, meeting, ui, tell);
    showGuildLand(land, guilds, session, ui, host, tell);
    const friends = new FriendsPanel(people, session, { ...meeting, map: () => scene.mapId, mapName: () => scene.mapName, spot: () => scene.spot, walk: (x, y) => void travel({ map: scene.mapId, at: [x * 10, y * 10] }), join: (leader) => party.askIn(leader), marry: () => marriage.toggle(), log: () => privates.toggleLog() }, ui, tell);
    const befriend = (name: string): void => people.add(name, FRIEND);
    const other = new PersonWindow(session, ui, { befriend, toGuild: (id) => guilds.invite(id), whisper: (name) => whisper(name), group: (id) => party.invite(id), hasGuild: () => Number(session.self.guildId ?? 0) > 0 }, tell);
    const marriage = new MarriagePanel(session, ui, meeting, tell);
    new WeddingPanel(session, ui, place.news);
    const rooms = new PvpRoomsPanel(session, ui, other, { bag: () => bag.toggle(), auto: () => autoFight.toggle() }, tell);
    const bounties = new BountyPanel(session, ui, tell);
    talk.onBounties = () => bounties.open();
    talk.doors = { [SKILLS]: () => skills.toggle(), [QUIZ]: () => openEvent(16, "Đố vui") };
    const trade = new TradePanel(session, ui, bag, tell);
    scene.onPerson = (id, x, y) => {
      const about = scene.aboutOf(id);
      if (!about) return;
      const say = (): void => whisper(about.name);
      showPersonMenu(ui, x, y, about.name, { info: () => other.show(id), group: () => party.invite(id), watch: () => session.sendOnly("startWatch", Number(id)), befriend: () => befriend(about.name), whisper: say, chat: () => privates.talk(id, about.name), trade: () => trade.ask(id, about.name), ...(about.grouped && !party.inGroup ? { join: () => party.askIn(id) } : {}) });
    };
    /** As in the original, the button asks for a player on the map. */
    const duel = (): void => {
      if (fight.fighting) return;
      if (party.inGroup && !party.leads) return tell("Đã ở trong nhóm phải nghe lời nhóm trưởng.");
      tell("Chọn một người chơi trên bản đồ để PK.");
      scene.pick((id) => session.sendOnly("PVPStartClient", Number(id)));
    };
    /** The keys D and X ask for a player on the map too. */
    const pickFor = (purpose: string, done: (id: string) => void) => (): void => {
      tell(`Chọn một người chơi trên bản đồ để ${purpose}.`);
      scene.pick(done);
    };
    const teams = new PetTeamPanel(session, ui, tell);
    const petArena = new PetArenaPanel(session, ui, teams, meeting, tell);
    const findBack = new FindBackPanel(session, ui, tell);
    const achieved = new AchievementPanel(deeds, session, ui, tell);
    const eventDoors = Object.fromEntries(DAILY_EVENTS.map(([panel, event, name]) => [panel, () => openEvent(event, name)]));
    const ways: Ways = { travel, windows: { 230: () => person.toggle(), 560: () => group.toggle(), 801: () => farm.toggle(), 834: () => petArena.toggle(), 838: () => fairies.toggle(), ...eventDoors } };
    const [gems, stones] = [new SwapPanel(session, ui, GEMS, tell), new SwapPanel(session, ui, STONES, tell)];
    const vip = new VipPanel(session, ui, hero.portrait, { 18: () => gems.toggle(), 25: () => stones.toggle() }, tell);
    const treats = new TreatPanel(session, ui, { shop: () => shop.toggleBig(), arena: () => petArena.toggle(), event: openEvent }, tell);
    const plays = new PlayPanel(session, ui, { travel, help: (id) => help.showAt(id) }, tell, diary, new DiaryPage(diary, session, { ...ways, left: () => plays.toggle() }, tell));
    const daily = new DailyPanel(diary, session, ui, { ...ways,
      extras: { dayvip: () => vip.toggle(), daygift: () => plays.showGains(), dayfind: () => findBack.toggle(), dayauto: () => openEvent(48, "Phụ bản"), daycourse: () => openEvent(80, "Khóa học") } }, tell);
    showBars(ui, { duel, daily: () => daily.toggle(), achievement: () => achieved.toggle(), guild: () => guild.toggle(), friends: () => friends.toggle(), team: () => group.toggle(), bag: () => bag.toggle(), quest: () => quests.toggle(), person: () => person.toggle(), pet: () => pets.toggle(), skill: () => skills.toggle() }, tell);
    showPortraits(ui, session, hero.portrait, { person: () => person.toggle(), pet: () => pets.toggle(), bag: (pet) => bag.showToUse(pet), fairy: () => fairies.toggle(), vip: () => vip.toggle() }, tell);
    const player = new Auto(session, scene, fight, tell);
    const auto = new AutoPanel(player, ui);
    host.addEventListener("pointerdown", () => { if (!fight.fighting) auto.held(); });
    ui.addEventListener("pointerdown", () => auto.touched());
    const workshop = new WorkshopPanel(session, ui, tell);
    const life = new LifePanel(session, ui, tell, bag);
    const [farm, offline] = [new FarmPanel(session, ui, teams, tell), new OfflinePanel(session, ui, tell)];
    const side = showSideMenu(ui, { "Bay": () => scene.changeFlight(), "Nạp": () => exchange.toggle(), "Luyện": () => pets.train(), "Chế tạo": () => workshop.toggle(), "Sản xuất": () => life.toggle(), "Ủy thác": () => offline.toggle(), "Trang Viên": () => farm.toggle(), Auto: () => autoFight.toggle(), "Trợ lý": () => auto.toggle(), "Đấu Pet": () => petArena.toggle() }, tell);
    const showFlight = (up: boolean): void => side.rename("Bay", up ? "Xuống" : "Bay");
    scene.onFlight = showFlight;
    showFlight(scene.flying);
    const whisper = showChat(ui, session, tell);
    watchLayers(ui);
    watchKeys(ui, () => fight.fighting, {
      KeyB: () => bag.toggle(), KeyC: () => person.toggle(), KeyE: () => guild.toggle(), KeyH: () => help.toggle(), KeyK: () => friends.toggle(), KeyM: () => map.toggle(true), Tab: () => map.toggle(true), Backquote: () => map.toggle(),
      KeyN: () => shop.toggleBig(), KeyP: () => settings.toggle(), KeyQ: () => quests.toggle(), KeyS: () => skills.toggle(), KeyW: () => pets.toggle(), KeyZ: () => plays.toggle(),
      KeyA: duel, KeyD: pickFor("xem thông tin", (id) => other.show(id)), KeyX: pickFor("giao dịch", (id) => trade.ask(id, scene.aboutOf(id)?.name ?? "")), KeyT: () => group.toggle(),
      KeyF: () => scene.changeFlight(), KeyG: () => workshop.toggle(), KeyI: () => rank.toggle(), KeyR: () => achieved.toggle(), KeyV: () => pets.train(),
    }, { KeyA: () => fight.setAuto(!fight.auto), KeyG: () => fight.press("catch"), KeyD: () => fight.press("defend"), KeyW: () => fight.press("skill"), KeyS: () => fight.press("skill"), KeyT: () => fight.press("pet"), KeyE: () => fight.press("item") });
    new QuickBar(session, fight, ui, tell);
    watchTrays(ui, (trays) => { scene.trays = trays; });
  });
}
signInForm(ui, (user, pass, force) => play(Session.signIn(user, pass, force)), () => {
  const account = takeAccount();
  return account && play(Session.signInWith(account, true));
});
started.catch((error: unknown) => {
  console.error(error);
  ui.textContent = "Trình duyệt này không mở được đồ họa WebGL 2.";
});
