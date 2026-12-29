/** The spouse on the page "H.nhân" of "Giao Lưu". */
import { coupleOf, type Couple } from "../game/marriage.ts";
import type { Session } from "../game/session.ts";
import { lines, press } from "./exact.ts";

const NOBODY = "Bạn vẫn chưa kết hôn ư? Hãy mau tìm đối tượng đi thôi, không thì sẽ ế đó!";
export class FriendsLove {
  private couple: Couple | undefined;
  constructor(private readonly session: Session, private readonly meeting: { marry(): void }) {}

  async load(done: () => void): Promise<void> {
    this.couple = await coupleOf(this.session).catch(() => undefined);
    done();
  }
  view(): readonly HTMLElement[] {
    const { couple } = this;
    const words = couple ? `Chúc mừng bạn và [${couple.spouse}] đã kết hôn!\n\nThời gian đăng ký: ${couple.day}\nLoại hôn lễ: ${couple.kind}` : NOBODY;
    return [lines(words, [32, 85, 313, 243]), press("Hôn nhân bạn bè", [100, 365, 70, 23], "plain", () => this.meeting.marry(), 11)];
  }
}
