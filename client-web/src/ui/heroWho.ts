/** The page "T.tính" of the character window in the places of the original: who the character is, its titles and the points won in the events. */
import { CLASS_RANKS, CLASSES, costOf, numberOf } from "../game/hero.ts";
import type { Dict } from "../game/battle.ts";
import type { Session } from "../game/session.ts";
import { askBox, askPassword, attempt } from "./ask.ts";
import { levels, number, titleTable } from "./data.ts";
import { make } from "./dom.ts";
import { fill, line, press, shown } from "./exact.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

const PICTURES = import.meta.glob<string>("./original/coin*.webp", { eager: true, import: "default", query: "?url" });
type Row = readonly [name: string, left: number, width: number, told: string];
/** The rows stand 22 dots below each other. The fourth belongs to the title. */
const ROWS: readonly Row[] = [
  ["Tên", 125, 38, ""], ["Nghề", 125, 38, "Bạn có thể làm nhiệm vụ phổ cập nghề để tăng cấp độ nghề nghiệp"],
  ["Cấp", 125, 38, "Bạn có thể thăng cấp thông qua việc đánh quái, làm nhiệm vụ, nhận đồ đệ hoặc ủy thác..."], ["", 0, 0, ""],
  ["Chiến Tích", 118, 50, "Hoàn thành nhiệm vụ trị an và các trận PVP để nhận chiến tích đổi danh hiệu nghề, danh hiệu nhân vật"],
  ["PK", 125, 38, "Cố ý PK người chơi khác sẽ bị tăng điểm PK, điểm PK quá cao sẽ làm giảm thuộc tính nhân vật"],
  ["Nhân khí", 107, 56, "Tặng hoa cho người chơi khác sẽ làm tăng nhân khí, ném trứng sẽ làm giảm nhân khí"], ["Danh tiếng", 95, 68, ""],
  ["Năng Lượng", 89, 74, "Mỗi ngày khi online 1 giờ sẽ được hồi phục 10% giới hạn."], ["Sức lực", 116, 47, "Mỗi ngày khi online 1 giờ sẽ được hồi phục 10% giới hạn."],
];
const [LEVEL, TITLE, FAME] = [2, 3, 7];
/** What a leader of level 40 wins when somebody of this level in the group goes up. */
const FAME_OF = [0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 5, 6, 7, 9, 10, 11, 13, 14, 16, 18, 20, 22, 25, 27, 30, 32, 35, 38, 41, 45, 48, 52, 56, 59, 64, 68, 72] as const;
const fameWords = (level: number): string => (level < FAME_OF.length ? `Khi thăng cấp thì nhóm trưởng cấp 40 trở lên sẽ nhận được điểm danh tiếng là ${FAME_OF[level] ?? 0}`
  : "Có thể nhận được điểm danh tiếng bằng cách dẫn người chơi dưới cấp 40 đi trong nhóm, điểm danh tiếng có thể dùng để đổi kim phiếu, mỗi ngày tối đa nhận 800 điểm");
/** What is won in the events: where it is kept, its picture and the words of the original. */
const COINS: readonly (readonly [key: string, picture: number, told: string])[] = [
  ["btPnt", 1, "Điểm thưởng giác đấu\nNhân vật cấp 30: tham gia sự kiện Giác Đấu Huyền nhận điểm thưởng giác đấu\nĐiểm thưởng giác đấu có thể dùng để mua vật phẩm trong shop Điểm thưởng giác đấu ở Đông Huyền Thành"],
  ["dogM", 2, "Huy chương giác đấu\nNhân vật cấp 30: tham gia sự kiện Giác Đấu Huyền nhận Huy chương giác đấu\nHuy chương giác đấu có thể dùng để mua vật phẩm trong shop Điểm thưởng giác đấu ở Đông Huyền Thành"],
  ["cbM", 3, "Huy chương Achilles\nNhân vật cấp 50: tham gia sự kiện Đấu trường Achilles nhận Huy chương Achilles\nHuy chương Achilles có thể dùng để mua vật phẩm trong shop Điểm thưởng giác đấu ở Đông Huyền Thành"],
  ["paPnt", 1, "Điểm đấu pet\nNhân vật cấp 35: tham gia sự kiện Đấu Pet nhận điểm thưởng đấu pet\nĐiểm thưởng đấu pet dùng để mua vật phẩm trong Shop đấu pet"],
  ["soulPnt", 5, "Pha lê\nNhân vật cấp 80: tham gia Thẻ Bài Pha Lê để nhận\nDùng ở bảng Xủ Quẻ, giúp tăng sức mạnh cho pet bằng cách nhấp chọn icon 【Xủ Quẻ】 nằm ở phía trên màn hình"],
  ["threePvpPnt", 6, "Huy chương dũng sĩ\nNhân vật cấp 50: tham gia sự kiện Chiến Trường Dũng Sĩ để nhận\nDùng để đổi lấy phần thưởng ở Shop điểm thưởng giác đấu Đông Huyền"],
  ["stoneSealPoint", 7, "Bụi Ấn Thạch\nCấp 50 mở, hoàn thành các loại phụ bản sẽ nhận Bụi Ấn Thạch\nDùng Bụi Ấn Thạch tại hệ thống 【Ấn thạch Duras】 để khảm thạch, tăng cấp kết ấn"],
  ["elementPnt", 8, "Nguyên Tố\nNhân vật cấp 120 tham gia sự kiện Ma Binh để nhận\nDùng để thăng cấp Bí Trận trong 【Ma Pháp Bí Trận】"],
  ["pvePoint", 5, "Điểm Anh Linh\nNhân vật cấp 150 tham gia sự kiện Viễn Chinh để nhận\nDùng để thăng cấp 【Thiên Phú Pet】"],
  ["wisdonCrystal", 5, "Kết Tinh Trí Thạch\nNhân vật cấp 50 hoàn thành nhiệm vụ trừ ma để nhận\nDùng để đổi trang bị pet ở tiệm Pet Tôn Lệ"],
  ["npPnt", 8, "Năng Lượng Tự Nhiên\nNhân vật cấp 70 tham gia Năng Lượng Tự Nhiên để nhận\nDùng để kích hoạt, tiến hóa, vũ hóa thần thú trong 【Sách Tiến Hóa】"],
  ["mysteryCrystal", 8, "Kết tinh thần bí\nNhân vật cấp 50 tham gia Lò Luyện Thần Bí để nhận\nDùng để tăng thuộc tính cho nhân vật và pet trong 【Luyện Hồn】"],
];
const COIN_ROWS = [229, 254, 280, 305, 331, 355] as const;
const SECOND = "Mã bảo vệ (Mặc định: 123456)";
/** Nobody goes higher. */
const HIGHEST = 160;
const LOW = "Điểm kinh nghiệm không những có thể dùng để thăng cấp nhân vật mà còn có thể thăng cấp kỹ năng";

export class HeroWho {
  readonly view = make("div", "hero-page");
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly openTitles: () => void) {}

  draw(): void {
    const { self } = this.session;
    const level = numberOf(self, "level");
    const up = press("Up", [224, 53, 38, 18], "pay", () => this.askLevel());
    up.disabled = level >= HIGHEST;
    const face = at(Object.assign(make("img", "hero-body"), { src: `/art/guide/person${String(self.imgCode ?? "").slice(4)}.jpg`, alt: "" }), -15, 1, 150, 230);
    const words = this.words(self, level);
    const title = shown([169, 76, 94, 18], "left");
    this.view.replaceChildren(face, ...ROWS.flatMap(([name, left, width, told], index) => {
      const y = 10 + index * 22;
      if (index === TITLE) return [title];
      const head = line(name, [left, y, width, 18], { align: left === 125 ? "left" : "right" });
      const about = index === FAME ? fameWords(level) : told;
      const field = shown([169, y, index === LEVEL ? 50 : 94, 18], "left");
      fill(field, words[index]!, (index === LEVEL ? 50 : 94) - 6);
      head.classList.add("name");
      return [about ? hint(head, about) : head, field];
    }), up, hint(press("D.hiệu", [125, 76, 38, 18], "pay", this.openTitles), "Bật danh hiệu để tăng thuộc tính cho nhân vật"), ...COINS.flatMap((coin, index) => this.coin(coin, index)));
    titleTable().then((all) => fill(title, all[numberOf(self, "t")]?.name ?? "", 88)).catch((error: unknown) => console.warn("The titles could not be read.", error));
    hint(up, () => levels().then((all) => `Exp: ${number.format(numberOf(self, "expSkill"))}\nCấp kế: ${level >= HIGHEST ? "-" : number.format(costOf(all, level) ?? 0)}\n${LOW}`));
  }
  private words(self: Dict, level: number): readonly string[] {
    const count = (key: string): string => String(numberOf(self, key));
    return [String(self.name ?? ""), `${CLASS_RANKS[numberOf(self, "cl")] ?? ""} ${CLASSES[numberOf(self, "classId")] ?? ""}`.trim(), String(level), "", count("expBattle"), String(Math.max(0, numberOf(self, "honor"))), count("pop"), String(Math.max(0, numberOf(self, "chival"))),
      `${count("actpoint")}/${count("maxActpoint")}`, `${count("vigor")}/${count("maxVigor")}`];
  }
  private coin([key, picture, told]: (typeof COINS)[number], index: number): readonly HTMLElement[] {
    const [x, y] = [index < COIN_ROWS.length ? 10 : 141, COIN_ROWS[index % COIN_ROWS.length]!];
    const field = shown([x + (index < COIN_ROWS.length ? 28 : 27), y + 1, 95, 18], "left");
    fill(field, String(numberOf(this.session.self, key)), 89);
    return [hint(at(Object.assign(make("img"), { src: PICTURES[`./original/coin${picture}.webp`], alt: "" }), x, y, 22, 22), told), field];
  }
  /** Going up a level is asked for with the second password, as in the original. */
  private askLevel(): void {
    askBox(this.ui, "Nhân vật", "Xác nhận thăng cấp?", "Đồng ý", () => {
      void levels().then((all) => {
        const cost = costOf(all, numberOf(this.session.self, "level"));
        if (!cost || numberOf(this.session.self, "expSkill") < cost) return this.tell("Chưa đủ kinh nghiệm để thăng cấp.");
        askPassword(this.ui, "Up", SECOND, "Đồng ý", (second) => void attempt(this.session, this.tell, this.session.levelUp(second).then((done) => this.tell(done ? "Đã thăng cấp." : "Chưa thăng cấp được. Hãy xem lại mật khẩu cấp 2.")), "Chưa thăng cấp được."));
      }).catch(() => this.tell("Chưa thăng cấp được."));
    });
  }
}
