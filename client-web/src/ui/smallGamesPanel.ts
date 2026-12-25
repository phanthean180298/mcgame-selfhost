/** "Lễ Hội Vua Pháp Thuật" in the places of the original (SmallGamePanel): the list of the four games. Its strip at the top lies in a part of the old client we do not have, so it is made of words. */
import "./smallGamesPanel.css";
import { GAMES } from "../game/smallGames.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { smallGamesData } from "./data.ts";
import { make } from "./dom.ts";
import { press } from "./exact.ts";
import { CardGame, PairGame } from "./memoryGames.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { RaceGame, StoneGame } from "./raceGames.ts";

const NAME = "Lễ Hội Vua Pháp Thuật";
const RULES = "1.Người chơi có thể nhấn chọn vào tên mỗi trò chơi để xem hướng dẫn chi tiết liên quan; nhấn chọn Bắt đầu để bắt đầu trò chơi;\n2.Tham gia sự kiện sẽ nhận được điểm thưởng sự kiện, may mắn thì nhận được phần thưởng;\n3.Chỉ có pet tham chiến mới nhận exp pet;\n4.Điểm thưởng sự kiện dùng để đổi phần thưởng.";
const STEP = 110;

export class SmallGamesPanel {
  private box: HTMLElement | undefined;
  private help: HTMLElement | undefined;
  private readonly games: readonly { toggle(): void }[];
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.games = [CardGame, PairGame, StoneGame, RaceGame].map((Game) => new Game(session, ui, tell));
  }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    const { cards, rules } = await smallGamesData();
    if (this.box) return;
    const games = GAMES.flatMap(({ name }, index) => [at(Object.assign(make("img"), { src: `/art/icons/${cards[index]!}`, alt: "" }), 64 + index * STEP, 240, 100, 140),
      press("GO", [94 + index * STEP, 352, 40, 23], "main", () => this.games[index]!.toggle()), press(name, [58 + index * STEP, 390, 108, 23], "plain", () => this.explain(name, rules[index]!), 11)]);
    this.box = originalWindow(NAME, { width: 560, height: 444 }, () => this.toggle(), at(make("div", "well"), 10, 40, 540, 394), at(make("p", "small-games-strip", NAME), 30, 55, 500, 75), at(make("p", "small-games-rules scroll", RULES), 40, 143, 484, 85), ...games);
    showWindow(this.ui, this.box);
  }
  private explain(name: string, words: string): void {
    dropWindow(this.help);
    const away = (): void => { dropWindow(this.help); this.help = undefined; };
    this.help = originalWindow(name, { width: 420, height: 380 }, away, at(make("p", "small-games-rules scroll", words), 16, 42, 388, 290), press("OK", [175, 342, 70, 24], "main", away));
    showWindow(this.ui, this.help);
  }
}
