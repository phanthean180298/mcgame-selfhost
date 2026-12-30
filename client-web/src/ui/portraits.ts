/** Top left, as in the original: the character with life, mana, rage and experience, below it the fighting pet, then the effects that last. */
import "./portraits.css";
import { inOrder, leftOf, ofTitle, type Aura } from "../game/auras.ts";
import type { Dict } from "../game/battle.ts";
import { costOf, numberOf } from "../game/hero.ts";
import { isOn } from "../game/options.ts";
import { LEAST_LEVEL } from "../game/fairies.ts";
import { idOf, isFighting, looksOf, nameOf, numbersOf } from "../game/pets.ts";
import type { Session } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { askBox, attempt } from "./ask.ts";
import { levels, number, stateFacts, stateRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { hint } from "./hover.ts";
import { stateTip } from "./tips.ts";

const AURA_REFRESH = 30_000;
export interface Openers { readonly person: () => void; readonly pet: () => void; readonly bag: (pet?: number) => void; readonly fairy: () => void; readonly vip: () => void }

function press(className: string, name: string, act: () => void, ...inside: readonly (Node | string)[]): HTMLButtonElement {
  const element = make("button", className, ...inside);
  Object.assign(element, { type: "button", ariaLabel: name, title: name });
  element.addEventListener("click", act);
  return element;
}
/** One coloured line. Its number shows under the mouse, as in the original. */
class Gauge {
  private readonly fill = make("i");
  readonly element: HTMLElement;
  constructor(private readonly name: string, kind: string, act?: () => void) {
    const inside = [make("span", "", name), make("b", "", this.fill)] as const;
    this.element = act ? press(`gauge ${kind}`, name, act, ...inside) : make("p", `gauge ${kind}`, ...inside);
  }
  show(now: number, most: number): void {
    this.fill.style.scale = `${most > 0 ? Math.min(1, now / most) : 0} 1`;
    const words = `${this.name}: ${number.format(now)}${most > 0 ? ` / ${number.format(most)}` : ""}`;
    this.element.title = words;
    if (this.element.tagName === "BUTTON") this.element.ariaLabel = `${words}. Bấm để hồi đầy.`;
  }
}

export function showPortraits(ui: HTMLElement, session: Session, portrait: string, open: Openers, tell: (words: string) => void, ...below: readonly HTMLElement[]): void {
  const run = (asked: Promise<unknown>, failed: string): void => void attempt(session, tell, asked, failed);
  /** As in the original a press on a name fills life and mana. Here it is free, and so are the lines and crosses. */
  const heal = (): void => {
    if (ui.classList.contains("in-fight")) return tell("Trong trận không hồi đầy được, hãy dùng thuốc.");
    if (session.isDown) return tell("Nhân vật đang gục ngã, hãy hồi sinh trước.");
    run(session.healFull(), "Chưa hồi được.");
  };
  const cross = (kind: "hp" | "mp"): HTMLElement => press(`cross ${kind}`, "Hồi đầy máu và mana", heal);
  const face = (words: string, act: () => void): readonly [HTMLImageElement, HTMLElement] => {
    const picture = Object.assign(make("img"), { alt: "" });
    return [picture, press("face", words, act, picture)];
  };

  const [hp, mp, sp, exp] = [new Gauge("HP", "hp", heal), new Gauge("MP", "mp", heal), new Gauge("SP", "sp"), new Gauge("EXP", "exp")];
  const [picture, heroFace] = face("Mở bảng nhân vật", open.person);
  picture.src = portraitOf(portrait) ?? "";
  const [level, name] = [make("span", "level"), press("name", "Hồi đầy máu và mana", heal)];
  const up = press("tag up", "Thăng cấp", open.person, "Lên cấp");
  const hero = make("section", "portrait hero-box", heroFace, make("header", "", level, name, press("chest", "Dùng vật phẩm", () => open.bag())),
    make("div", "gauges", hp.element, cross("hp"), mp.element, cross("mp"), sp.element, exp.element));
  hero.ariaLabel = "Nhân vật";

  const [petHp, petMp] = [new Gauge("HP", "hp", heal), new Gauge("MP", "mp", heal)];
  const [petPicture, petFace] = face("Mở bảng pet", open.pet);
  const [petLevel, petName] = [make("span", "level"), press("name", "Hồi đầy máu và mana", heal)];
  const pet = make("section", "portrait pet-box", petFace, make("header", "", petLevel, petName, press("chest", "Dùng vật phẩm cho pet", () => open.bag(session.pet))),
    make("div", "gauges", petHp.element, cross("hp"), petMp.element, cross("mp")));
  pet.ariaLabel = "Pet đang ra trận";

  const fairy = press("fairy-open", "Mở/Ẩn bảng Tinh Linh", open.fairy, Object.assign(make("img"), { src: "/art/stars/fairyButton.svg", alt: "", width: 60, height: 60 }));
  const petLine = make("div", "pet-line-box", pet, fairy);
  const auras = make("div", "auras");
  auras.ariaLabel = "Hiệu ứng";
  /** The row has no scroll bar over the map. A small arrow says how many icons are below and goes on by one page, from the end back to the start. */
  const isBelow = (icon: Element): boolean => (icon as HTMLElement).offsetTop - auras.offsetTop >= auras.scrollTop + auras.clientHeight - 1;
  const further = press("auras-more", "Xem thêm hiệu ứng", () => {
    const atEnd = ![...auras.children].some(isBelow);
    auras.scrollTo({ top: atEnd ? 0 : auras.scrollTop + auras.clientHeight, behavior: "smooth" });
  });
  const showRest = (): void => {
    const below = [...auras.children].filter(isBelow).length;
    further.hidden = below === 0 && auras.scrollTop === 0;
    further.textContent = below > 0 ? `▾ ${below}` : "▴";
  };
  auras.addEventListener("scroll", showRest, { passive: true });
  const gauge = (one: Gauge, about: Dict, now: string, most: string): void => one.show(numberOf(about, now), numberOf(about, most));
  const drawHero = (): void => {
    const { self } = session;
    fairy.hidden = numberOf(self, "level") < LEAST_LEVEL;
    petLine.hidden = pet.hidden && fairy.hidden;
    level.textContent = String(numberOf(self, "level"));
    name.textContent = String(self.name ?? "");
    gauge(hp, self, "currentHp", "finalHp");
    gauge(mp, self, "currentMp", "finalMp");
    gauge(sp, self, "currentSp", "finalSp");
    levels().then((all) => {
      const [have, cost] = [numberOf(self, "expSkill"), costOf(all, numberOf(self, "level"))];
      exp.show(have, cost ?? 0);
      up.hidden = cost === undefined || have < cost || isOn(session.settings.sjan);
    }).catch((error: unknown) => console.warn(wordsOf(error)));
  };
  const drawPet = (): void => {
    const one = [...session.pets.values()].find((other) => idOf(other) === session.pet) ?? [...session.pets.values()].find(isFighting);
    pet.hidden = !one;
    petLine.hidden = pet.hidden && fairy.hidden;
    if (!one) return;
    const about = numbersOf(one);
    petPicture.src = portraitOf(String(looksOf(one).iconCode ?? "")) ?? "";
    petLevel.textContent = String(numberOf(one, "level"));
    petName.textContent = nameOf(one);
    gauge(petHp, about, "currentHp", "finalHp");
    gauge(petMp, about, "currentMp", "finalMp");
  };
  /** As in the original a press on an effect asks whether to take it away; a bad one stays. */
  const drop = async (aura: Aura): Promise<void> => {
    if (ofTitle(aura)) return tell("BUFF này đi theo danh hiệu.");
    const { id, state } = aura;
    if ((await stateFacts(state))?.good === false) return tell("BUFF xấu không thể bị xóa.");
    askBox(ui, "", "Xác nhận xóa BUFF này?", () => run(session.dropAura(id), "Chưa xóa được."));
  };
  let turn = 0;
  const drawAuras = async (): Promise<void> => {
    const now = ++turn;
    const all = await Promise.all(inOrder(session.auras.values(), Date.now()).map(async (aura) => ({ aura, row: await stateRow(aura.state) })));
    if (now !== turn) return;
    const top = auras.scrollTop;
    auras.replaceChildren(...all.map(({ aura, row }) => {
      const words = `${aura.own?.name ?? row?.[0] ?? `Hiệu ứng ${aura.state}`}${leftOf(aura, Date.now()) && `, ${leftOf(aura, Date.now())}`}`;
      return hint(press("aura", words, () => void drop(aura), Object.assign(make("img"), { src: row?.[1] ? `/art/icons/${row[1]}` : "", alt: "" })), () => stateTip(aura.state, leftOf(aura, Date.now()), aura.own));
    }));
    auras.scrollTop = top;
    showRest();
  };
  const auraLater = (): void => void drawAuras().catch((error: unknown) => console.warn(wordsOf(error)));
  session.selfChanged.add(drawHero);
  session.petsChanged.add(drawPet);
  session.aurasChanged.add(auraLater);
  setInterval(auraLater, AURA_REFRESH);
  drawHero();
  drawPet();
  auraLater();
  ui.append(make("aside", "portraits", make("div", "", hero, make("div", "tags", up, press("tag", "VIP", open.vip, "VIP"))), petLine, auras, further, ...below));
}
