/** The choice of a character: the chosen one stands large on the bronze drum, the others and the free places are in the list. */
import { bodyOf, classOf, nameProblem, refusalOf } from "../game/classes.ts";
import type { Hero, Session } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { make, wordsOf } from "./dom.ts";
import { endSplash, showSplash } from "./entry/splash.ts";
import { Stage } from "./entry/stage.ts";
import { NewHero } from "./newHero.ts";

/** The server allows this many for one account. */
const PLACES = 4;
type Enter = (hero: Hero) => Promise<void>;

const aboutOf = ({ level, kind }: Hero): string => [`Cấp ${level}`, classOf(kind)?.name].filter(Boolean).join(" · ");
const button = (className: string, words = ""): HTMLButtonElement => Object.assign(make("button", className, words), { type: "button" });

class HeroChoice {
  private readonly stage = new Stage();
  private readonly title = make("h1");
  private readonly list = make("ul", "choice-list");
  private readonly form = new NewHero(() => this.draw(), () => void this.create());
  private readonly status = Object.assign(make("p", "choice-status"), { role: "status" });
  private readonly plate = make("div", "choice-plate");
  private readonly back = button("choice-back", "Quay lại");
  private readonly go = button("choice-go");
  readonly view = make("section", "choice", this.stage.view,
    make("div", "choice-panel", this.title, this.list, this.form.view),
    make("div", "choice-foot", this.status, this.plate, make("div", "choice-buttons", this.back, this.go)));
  private heroes: readonly Hero[];
  private chosen: Hero | undefined;
  private isMaking: boolean;
  private isBusy = false;

  constructor(private readonly ui: HTMLElement, private readonly session: Session, private readonly enter: Enter) {
    this.heroes = session.heroes;
    this.chosen = this.heroes.find(({ leaving }) => !leaving) ?? this.heroes[0];
    this.isMaking = this.heroes.length === 0;
    this.back.addEventListener("click", () => {
      if (!this.isMaking || this.heroes.length === 0) { location.reload(); return; }
      this.turn(false);
    });
    this.go.addEventListener("click", () => void (this.isMaking ? this.create() : this.start()));
    this.draw();
  }

  private turn(isMaking: boolean): void {
    this.isMaking = isMaking;
    this.status.textContent = "";
    this.draw();
    if (isMaking && matchMedia("(pointer: fine)").matches) this.form.name.focus();
  }
  private draw(): void {
    const { chosen, isMaking, isBusy } = this;
    const { kind, isWoman } = this.form.wish;
    this.title.textContent = isMaking ? "Tạo nhân vật" : "Chọn nhân vật";
    this.view.classList.toggle("making", isMaking);
    this.list.hidden = isMaking;
    this.form.view.hidden = !isMaking;
    if (!isMaking) this.list.replaceChildren(...this.places());
    const body = isMaking ? kind : chosen && classOf(chosen.kind);
    this.stage.show(body ? bodyOf(body, isMaking ? isWoman : chosen!.isWoman) : "");
    this.plate.replaceChildren(...(isMaking ? [make("strong", "", kind.name), make("small", "", kind.trait)] : chosen ? [make("strong", "", chosen.name), make("small", "", aboutOf(chosen))] : []));
    this.go.textContent = isMaking ? "Tạo" : chosen?.leaving ? "Đang chờ xóa" : "Vào game";
    this.go.disabled = isBusy || (!isMaking && (!chosen || chosen.leaving));
    this.back.disabled = isBusy;
    this.view.querySelector<HTMLElement>(".choice-panel")!.inert = isBusy;
  }
  private places(): HTMLElement[] {
    const cards = this.heroes.map((hero) => {
      const face = Object.assign(make("img"), { src: portraitOf(hero.portrait) ?? "", alt: "", width: 64, height: 64 });
      const card = button("choice-card");
      card.append(face, make("span", "", make("strong", "", hero.name), make("small", "", hero.leaving ? "Đang chờ xóa" : aboutOf(hero))));
      card.ariaPressed = String(hero === this.chosen);
      card.addEventListener("click", () => {
        if (hero === this.chosen) return;
        const at = this.heroes.indexOf(hero);
        this.chosen = hero;
        this.status.textContent = "";
        this.draw();
        this.list.querySelectorAll("button")[at]?.focus();
      });
      return card;
    });
    const free = Array.from({ length: Math.max(0, PLACES - cards.length) }, () => {
      const card = button("choice-card free", "+ Tạo nhân vật");
      card.addEventListener("click", () => this.turn(true));
      return card;
    });
    return [...cards, ...free].map((card) => make("li", "", card));
  }

  private async start(): Promise<void> {
    const { chosen } = this;
    if (!chosen || chosen.leaving || this.isBusy) return;
    this.wait(true);
    showSplash(chosen.name);
    try { await this.enter(chosen); } catch (error) {
      endSplash(false);
      this.wait(false, wordsOf(error));
      if (!this.view.isConnected) this.ui.replaceChildren(this.view);
    }
  }
  private async create(): Promise<void> {
    if (this.isBusy) return;
    const { name, kind, isWoman } = this.form.wish;
    const problem = nameProblem(name);
    if (problem) { this.status.textContent = problem; this.form.name.focus(); return; }
    this.wait(true, "Đang tạo nhân vật…");
    try {
      this.heroes = await this.session.createHero(name, kind.id, isWoman);
      this.chosen = this.heroes.find((hero) => hero.name === name) ?? this.heroes.at(-1);
      this.form.name.value = "";
      this.isMaking = false;
      this.wait(false);
    } catch (error) { this.wait(false, refusalOf(wordsOf(error))); }
  }
  private wait(isBusy: boolean, words = ""): void {
    this.isBusy = isBusy;
    this.status.textContent = words;
    this.draw();
  }
}

export function showHeroes(ui: HTMLElement, session: Session, enter: Enter): void {
  ui.replaceChildren(new HeroChoice(ui, session, enter).view);
}
