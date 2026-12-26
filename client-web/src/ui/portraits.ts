/** Top left, as in the original: the character with life, mana, rage and experience, below it the fighting pet, then the effects that last. */
import "./portraits.css";
import { leftOf } from "../game/auras.ts";
import type { Dict } from "../game/battle.ts";
import { costOf, numberOf } from "../game/hero.ts";
import { LEAST_LEVEL } from "../game/fairies.ts";
import { idOf, isFighting, looksOf, nameOf, numbersOf } from "../game/pets.ts";
import { MOST, reserveOf, type ReserveKind } from "../game/bloodBag.ts";
import type { Session } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { attempt } from "./ask.ts";
import { levels, number, stateRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { hint } from "./hover.ts";
import { stateTip } from "./tips.ts";

const AURA_REFRESH = 30_000;
export interface Openers { readonly person: () => void; readonly pet: () => void; readonly bag: () => void; readonly fairy: () => void; readonly vip: () => void; readonly blood: (kind: ReserveKind) => void }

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
    if (this.element.tagName === "BUTTON") this.element.ariaLabel = `${words}. Bấm để hồi đầy bằng thuốc trong túi.`;
  }
}

export function showPortraits(ui: HTMLElement, session: Session, portrait: string, open: Openers, tell: (words: string) => void): void {
  const run = (asked: Promise<unknown>, failed: string): void => void attempt(session, tell, asked, failed);
  /** As in the original: a press on the line drinks from the bag, a press on the cross opens the reserve that fills up after fights. */
  const drink = (what: "Hp" | "Mp", onPet: boolean) => (): void => run(session.refill(what, onPet), "Chưa hồi được.");
  const crosses = new Map<ReserveKind, HTMLElement>();
  const cross = (what: "Hp" | "Mp", kind: ReserveKind): HTMLElement => {
    const element = press(`cross ${what.toLowerCase()}`, "Túi cứu thương", () => open.blood(kind));
    crosses.set(kind, element);
    return element;
  };
  const drawCrosses = (): void => {
    for (const [kind, element] of crosses) {
      const [left, isLife, whose] = [reserveOf(session.self, kind), kind % 2 === 1, kind < 3 ? "nhân vật" : "pet"];
      element.dataset.full = left <= 0 ? "none" : left >= MOST ? "all" : "some";
      element.title = `${isLife ? "Sinh Mệnh Hoàn" : "Pháp Lực Hoàn"} tiện dụng\nSau khi kết thúc chiến đấu sẽ tự phục hồi ${isLife ? "HP" : "MP"} cho ${whose}\nLượng trữ hiện tại: ${number.format(left)} / ${number.format(MOST)}`;
    }
  };
  const face = (words: string, act: () => void): readonly [HTMLImageElement, HTMLElement] => {
    const picture = Object.assign(make("img"), { alt: "" });
    return [picture, press("face", words, act, picture)];
  };

  const [hp, mp, sp, exp] = [new Gauge("HP", "hp", drink("Hp", false)), new Gauge("MP", "mp", drink("Mp", false)), new Gauge("SP", "sp"), new Gauge("EXP", "exp")];
  const [picture, heroFace] = face("Mở bảng nhân vật", open.person);
  picture.src = portraitOf(portrait) ?? "";
  const [level, name] = [make("span", "level"), make("strong")];
  const up = press("tag up", "Thăng cấp", open.person, "Lên cấp");
  const hero = make("section", "portrait hero-box", heroFace, make("header", "", level, name, press("chest", "Mở túi đồ", open.bag)),
    make("div", "gauges", hp.element, cross("Hp", 1), mp.element, cross("Mp", 2), sp.element, exp.element));
  hero.ariaLabel = "Nhân vật";

  const [petHp, petMp] = [new Gauge("HP", "hp", drink("Hp", true)), new Gauge("MP", "mp", drink("Mp", true))];
  const [petPicture, petFace] = face("Mở bảng pet", open.pet);
  const [petLevel, petName] = [make("span", "level"), make("strong")];
  const pet = make("section", "portrait pet-box", petFace, make("header", "", petLevel, petName, press("chest", "Mở túi đồ", open.bag)),
    make("div", "gauges", petHp.element, cross("Hp", 3), petMp.element, cross("Mp", 4)));
  pet.ariaLabel = "Pet đang ra trận";

  const fairy = press("fairy-open", "Mở/Ẩn bảng Tinh Linh", open.fairy, Object.assign(make("img"), { src: "/art/stars/fairyButton.svg", alt: "", width: 60, height: 60 }));
  const petLine = make("div", "pet-line-box", pet, fairy);
  const auras = make("div", "auras");
  auras.ariaLabel = "Hiệu ứng";
  const gauge = (one: Gauge, about: Dict, now: string, most: string): void => one.show(numberOf(about, now), numberOf(about, most));
  const drawHero = (): void => {
    const { self } = session;
    drawCrosses();
    fairy.hidden = numberOf(self, "level") < LEAST_LEVEL;
    petLine.hidden = pet.hidden && fairy.hidden;
    level.textContent = String(numberOf(self, "level"));
    name.textContent = name.title = String(self.name ?? "");
    gauge(hp, self, "currentHp", "finalHp");
    gauge(mp, self, "currentMp", "finalMp");
    gauge(sp, self, "currentSp", "finalSp");
    levels().then((all) => {
      const [have, cost] = [numberOf(self, "expSkill"), costOf(all, numberOf(self, "level"))];
      exp.show(have, cost ?? 0);
      up.hidden = cost === undefined || have < cost;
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
    petName.textContent = petName.title = nameOf(one);
    gauge(petHp, about, "currentHp", "finalHp");
    gauge(petMp, about, "currentMp", "finalMp");
  };
  let turn = 0;
  const drawAuras = async (): Promise<void> => {
    const now = ++turn;
    const all = await Promise.all([...session.auras.values()].map(async (aura) => ({ aura, row: await stateRow(aura.state) })));
    if (now !== turn) return;
    auras.replaceChildren(...all.map(({ aura, row }) => {
      const words = `${row?.[0] ?? `Hiệu ứng ${aura.state}`}${leftOf(aura, Date.now()) && `, ${leftOf(aura, Date.now())}`}`;
      return hint(press("aura", words, () => tell(words), Object.assign(make("img"), { src: row?.[1] ? `/art/icons/${row[1]}` : "", alt: "" })), () => stateTip(aura.state, leftOf(aura, Date.now())));
    }));
  };
  const auraLater = (): void => void drawAuras().catch((error: unknown) => console.warn(wordsOf(error)));
  session.selfChanged.add(drawHero);
  session.petsChanged.add(drawPet);
  session.aurasChanged.add(auraLater);
  setInterval(auraLater, AURA_REFRESH);
  drawHero();
  drawPet();
  auraLater();
  ui.append(make("aside", "portraits", make("div", "", hero, make("div", "tags", up, press("tag", "VIP", open.vip, "VIP"))), petLine, auras));
}
