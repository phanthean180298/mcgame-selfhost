/** Opens the next closed page of the bag: with the book that lies in it, or with one bought from the big shop. */
import type { Session } from "../game/session.ts";
import { coinsFor } from "../game/moneyLock.ts";
import { GOLD, PURSES } from "../game/shop.ts";
import { askBox, attempt } from "./ask.ts";
import { number, shops } from "./data.ts";

const PAGE_BOOK = 325;
const [TRIES, PAUSE] = [15, 200];
const bookIn = ({ things }: Session): number | undefined => [...things.values()].find(({ equipment, template }) => !equipment && template === PAGE_BOOK)?.id;

export async function openPage(session: Session, ui: HTMLElement, tell: (words: string) => void): Promise<void> {
  const failed = "Chưa mở được trang túi.";
  const read = (book: number): Promise<void> => session.use(book, 1, false);
  const book = bookIn(session);
  if (book !== undefined) return askBox(ui, "Mở trang túi", "Dùng Sách Mở Rộng Túi đang có để mở thêm một trang túi?", () => void attempt(session, tell, read(book), failed));
  const good = (await shops()).big.flatMap(([, goods]) => goods).find(([, equipment, template, prices]) => equipment === 0 && template === PAGE_BOOK && prices.length === 1 && prices[0]![0] === GOLD);
  if (!good) return tell("Shop chưa bán Sách Mở Rộng Túi.");
  const price = good[3][0]![1];
  const purse = good[4] === 1 ? "gold" : session.pay.gold;
  const buy = async (): Promise<void> => {
    if (Number(session.self[purse] ?? 0) < price) throw new Error(`Không đủ ${PURSES[purse]!}.`);
    await session.unlock(coinsFor(good, session.pay));
    await session.buy(good[0], 1, true);
    for (let left = TRIES; left > 0; left -= 1) {
      const bought = bookIn(session);
      if (bought !== undefined) return read(bought);
      await new Promise((done) => setTimeout(done, PAUSE));
    }
    throw new Error("Sách Mở Rộng Túi đã mua nhưng chưa thấy trong túi. Hãy dùng nó khi thấy.");
  };
  askBox(ui, "Mở trang túi", `Xác nhận trả ${number.format(price)} ${PURSES[purse]!} để mở rộng túi đồ?`, () => void attempt(session, tell, buy(), failed));
}
