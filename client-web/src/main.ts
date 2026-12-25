import "../../client-demo/fonts/nunito.css";
import "./ui/style.css";
import { showHeroes } from "./ui/heroes.ts";
import { EventBar } from "./ui/eventBar.ts";
import { showChat } from "./ui/chatBox.ts";
import { showBars } from "./ui/bars.ts";
import { BagPanel } from "./ui/bagPanel.ts";
import { HeroPanel } from "./ui/heroPanel.ts";
import { showMapBar } from "./ui/mapBar.ts";
import { MapPanel } from "./ui/mapPanel.ts";
import { PetPanel } from "./ui/petPanel.ts";
import { showPortraits } from "./ui/portraits.ts";
import { QuickBar } from "./ui/quickBar.ts";
import { ShopPanel } from "./ui/shopPanel.ts";
import { showSideMenu } from "./ui/sideMenu.ts";
import { SkillPanel } from "./ui/skillPanel.ts";
import { QuestPanel } from "./ui/questPanel.ts";
import { showPlace } from "./ui/hud.ts";
import { signInForm } from "./ui/signIn.ts";
import { watchTrays } from "./ui/trays.ts";
import { Fight } from "./fight.ts";
import { Session } from "./game/session.ts";
import { Conversation } from "./ui/talk.ts";
import { Scene } from "./world/scene.ts";

const host = document.querySelector<HTMLElement>("#world")!;
const ui = document.querySelector<HTMLElement>("#ui")!;
const scene = new Scene();
/** The graphics start while the player types. */
const started = scene.start(host);

signInForm(ui, async (user, pass) => {
  const session = await Session.signIn(user, pass);
  scene.session = session;
  showHeroes(ui, session.heroes, async (hero) => {
    await started;
    const place = showPlace(ui);
    scene.onMap = place.map;
    scene.onError = (error) => place.tell(error instanceof Error ? error.message : String(error));
    scene.onSay = place.tell;
    scene.onLost = () => place.stop("Mất kết nối với máy chủ. Hãy tải lại trang.");
    const bag = new BagPanel(session, ui, place.tell);
    const shop = new ShopPanel(session, ui, place.tell, bag);
    const events = new EventBar(ui, (_, name) => place.tell(`${name} chưa có trong bản mới.`));
    session.onEvents = (ids) => events.show(ids);
    const talk = new Conversation(session, ui, place.tell);
    session.onShop = (id) => { talk.close(); shop.open(id); };
    const fight = new Fight(session, scene, ui, place.tell);
    await session.enter(hero, scene, fight, talk);
    const map = new MapPanel(scene, ui, place.tell);
    place.onMap = () => map.toggle();
    showMapBar(ui, session, { world: () => map.toggle(), shop: () => shop.toggleBig() }, place.tell);
    const quests = new QuestPanel(session, scene, ui, place.tell);
    const pets = new PetPanel(session, ui, place.tell);
    const skills = new SkillPanel(session, ui, place.tell);
    const person = new HeroPanel(session, ui, hero.portrait, place.tell);
    showBars(ui, { bag: () => bag.toggle(), quest: () => quests.toggle(), person: () => person.toggle(), pet: () => pets.toggle(), skill: () => skills.toggle() }, place.tell);
    showPortraits(ui, session, hero.portrait, { person: () => person.toggle(), pet: () => pets.toggle(), bag: () => bag.toggle(), vip: () => place.tell("VIP chưa có trong bản mới.") }, place.tell);
    showSideMenu(ui, { Auto: () => fight.setAuto(!fight.auto) }, place.tell);
    showChat(ui, session, place.tell);
    new QuickBar(session, fight, ui, place.tell);
    watchTrays(ui, (trays) => { scene.trays = trays; });
  });
});
started.catch((error: unknown) => {
  console.error(error);
  ui.textContent = "Trình duyệt này không mở được đồ họa WebGL 2.";
});
