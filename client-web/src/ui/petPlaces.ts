/** A press on a closed pet place opens all places up to that one: a book for each, and gold for the books that are missing. The server tells the numbers and takes only what the question showed. */
import { costOfPlaces, type PlaceCost } from "../game/petPlaces.ts";
import type { Session } from "../game/session.ts";
import { askBox, askChoice, attempt, showBox } from "./ask.ts";
import { number } from "./data.ts";

const TITLE = "Mở ô pet";
const BOOK = "Sách Mở Rộng Túi Đựng Pet";
const FAILED = "Chưa mở được ô pet.";
/** Bound gold first, as the original takes it. */
const PAYS = [["goldBind", "Kim phiếu"], ["gold", "Vàng"]] as const;
type Pays = (typeof PAYS)[number][0];

const missingWords = ({ count, books, gold, missing }: PlaceCost, price: number): string =>
  `Mở thêm ${number.format(count)} ô pet cần ${number.format(count)} ${BOOK}.\nBạn có ${number.format(books)}, thiếu ${number.format(missing)} sách: trả ${number.format(gold)} kim phiếu hoặc vàng (${number.format(price)} mỗi ô).`;

/** Places count from 1. */
export async function openPetPlaces(session: Session, ui: HTMLElement, tell: (words: string) => void, place: number): Promise<void> {
  const told = await session.ask("petPlaces");
  const [open, most, books, price] = [Number(told.open), Number(told.most), Number(told.books), Number(told.price)];
  const cost = costOfPlaces({ open, most, books, price }, place);
  if (cost.count <= 0) return tell(place > most ? `Chỉ mở được tối đa ${number.format(most)} ô pet.` : "Ô này đã mở rồi.");
  const send = async (purse: Pays): Promise<void> => {
    await session.ask("openPetPlaces", cost.from, cost.to, cost.books, cost.gold, purse);
    tell(`Đã mở thêm ${number.format(cost.count)} ô pet.`);
  };
  const pay = (purse: Pays): void => void attempt(session, tell, send(purse), FAILED);
  if (cost.gold === 0) return askBox(ui, TITLE, `Dùng ${number.format(cost.books)} ${BOOK} để mở thêm ${number.format(cost.count)} ô pet?`, () => pay("goldBind"));
  const words = missingWords(cost, price);
  const purseOf = (purse: Pays): number => Number(session.self[purse] ?? 0);
  const has = `Đang có: ${number.format(purseOf("goldBind"))} kim phiếu, ${number.format(purseOf("gold"))} vàng.`;
  const ways = PAYS.filter(([purse]) => purseOf(purse) >= cost.gold).map(([purse, name]) => [name, () => pay(purse)] as const);
  if (ways.length === 0) return showBox(ui, TITLE, `${words}\n${has}\nBạn không đủ để mở.`);
  askChoice(ui, TITLE, `${words}\n${has}\nMở luôn chứ?`, ways);
}
