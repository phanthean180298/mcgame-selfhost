/** "Lễ Hội Vua Pháp Thuật" in the places of the original (SmallGamePanel): the list of the four games. */
import "./smallGamesPanel.css";
import { GAMES } from "../game/smallGames.ts";
import type { Session } from "../game/session.ts";
import { attempt, showRules } from "./ask.ts";
import { smallGamesData } from "./data.ts";
import { make } from "./dom.ts";
import { press, told } from "./exact.ts";
import { CardGame, PairGame } from "./memoryGames.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { RaceGame, StoneGame } from "./raceGames.ts";

const NAME = "Lễ Hội Vua Pháp Thuật";
const RULES = "1.Người chơi có thể nhấn chọn vào tên mỗi trò chơi để xem hướng dẫn chi tiết liên quan; nhấn chọn Bắt đầu để bắt đầu trò chơi;\n2.Tham gia sự kiện sẽ nhận được điểm thưởng sự kiện, may mắn thì nhận được phần thưởng;\n3.Chỉ có pet tham chiến mới nhận exp pet;\n4.Điểm thưởng sự kiện dùng để đổi phần thưởng.";
const STEP = 110;
/** The names stand under the pictures. The third one of the original runs under the fourth, so it ends before it here. */
const [NAME_LEFT, NAME_WIDTH] = [[80, 190, 293, 410], [95, 98, 113, 114]];

export class SmallGamesPanel {
  private box: HTMLElement | undefined;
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
      press("GO", [94 + index * STEP, 363, 40, 23], "plain", () => this.games[index]!.toggle()), press(name, [NAME_LEFT[index]!, 390, NAME_WIDTH[index]!, 23], "plain", () => showRules(this.ui, rules[index]!))]);
    this.box = originalWindow(NAME, { width: 560, height: 444 }, () => this.toggle(), at(make("div", "well"), 10, 40, 540, 394), at(make("div", "area"), 20, 50, 520, 374), at(make("i", "small-games-strip"), 30, 55, 500, 75), told(RULES, [30, 135, 500, 95]), ...games);
    showWindow(this.ui, this.box);
  }
}
