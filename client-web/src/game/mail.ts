/** The mail box of a player: what lies in it, how long it stays, and what the server did with it. */
import { md5 } from "../net/md5.ts";
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import { ownedOf, type Owned } from "./items.ts";
import { StillLocked } from "./moneyLock.ts";
import { isEmptyParcel, isPaid, parcelRefusal, parcelWords, takeRefusal, type Parcel } from "./parcel.ts";
import { petOf, type Pet } from "./pets.ts";
import type { Session } from "./session.ts";

export interface Gift { readonly equipment: boolean; readonly template: number; readonly count: number; /** What a player sent keeps its stars and stones. */ readonly thing?: Owned }
export interface Mail {
  readonly id: number; readonly sender: number; readonly from: string; readonly subject: string; readonly text: string;
  readonly silver: number; readonly gold: number; readonly feeSilver: number; readonly feeGold: number; readonly gift: Gift | undefined; readonly pet: Pet | undefined; readonly sent: number; readonly read: number;
}
const [ITEM, EQUIPMENT, PET, UNREAD, DAY] = [29, 19, 39, -1, 86_400_000];
/** A mail stays 30 days, and 10 days once it is read (GamePredef.MAILDATE). */
const [STAYS, STAYS_READ] = [30, 10];
const CROWDED = 99;
export const [LONGEST_SUBJECT, LONGEST_TEXT] = [50, 500];
/** The server hides markup, because the original draws the text as markup. */
const plain = (words: string): string => words.replace(/<br\s*\/?>/gi, "\n").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export function mailOf(value: Value | undefined): Mail {
  const row: Dict = dict(value);
  const number = (key: string): number => Number(row[key] ?? 0) || 0;
  const [kind, template, count] = [number("itemType"), number("itemId"), number("stackNum")];
  return {
    id: number("id"), sender: number("senderId"), from: String(row.sn ?? ""), subject: String(row.subject ?? ""), text: plain(String(row.text ?? "")),
    silver: number("money"), gold: number("gold"), feeSilver: number("codMoney"), feeGold: number("codGold"), sent: number("date"), read: Number(row.readDate ?? UNREAD),
    gift: (kind === ITEM || kind === EQUIPMENT) && template > 0 && count > 0 ? { equipment: kind === EQUIPMENT, template, count, ...(row.thing ? { thing: ownedOf(row.thing) } : {}) } : undefined,
    pet: kind === PET && row.pet ? petOf(row.pet) : undefined,
  };
}
export const isRead = ({ read }: Mail): boolean => read !== UNREAD;
export const hasGift = ({ silver, gold, gift, pet }: Mail): boolean => silver > 0 || gold > 0 || gift !== undefined || pet !== undefined;
export const daysLeft = (mail: Mail, now: number): number => Math.max(0, Math.trunc((isRead(mail) ? STAYS_READ : STAYS) - (now - (isRead(mail) ? mail.read : mail.sent)) / DAY));
export const fromSystem = ({ sender }: Mail): boolean => sender <= 0;
/** What is asked before mails are thrown away. The gift of a player goes back, that of the system is lost. */
export function dropQuestion(mails: readonly Mail[], isMany: boolean): string {
  const [holds, system] = [mails.some(hasGift), mails.some(fromSystem)];
  if (!holds) return isMany ? "Xác nhận xóa thư đã chọn?" : "Xác nhận xóa thư này?";
  if (isMany) return system ? "Thư đã chọn có chứa vật phẩm hoặc tiền vàng và là thư hệ thống, nếu xóa thì vật phẩm và tiền vàng sẽ bị mất.\nXác nhận xóa?" : "Thư đã chọn có chứa vật phẩm hoặc tiền vàng, nếu xóa, vật phẩm và tiền vàng sẽ được trả về cho người gửi.\nXác nhận xóa?";
  return system ? "Thư này chứa vật phẩm hoặc tiền và là thư của hệ thống, nếu xóa, vật phẩm và tiền sẽ bị mất vĩnh viễn.\nXác nhận xóa?" : "Thư này chứa vật phẩm hoặc tiền, nếu xóa, vật phẩm và tiền sẽ trả về cho người gửi.\nXác nhận xóa?";
}

const SENT_BACK: Readonly<Record<string, string>> = { noSuchReceiver: "Gửi thất bại: Không có người chơi này!", overMaxMail: "Hộp thư người nhận đã đầy!" };

export class Mails {
  private readonly all = new Map<number, Mail>();
  private isLoaded = false;
  /** How much the clock of the server is ahead of this one. */
  private ahead = 0;
  readonly changed = new Set<() => void>();
  /** A mail went out, so the page for writing is emptied. */
  onSent: () => void = () => undefined;
  constructor(private readonly session: Session, private readonly tell: (words: string) => void) {
    session.listen("onAddMail", (value) => this.arrive(dict(value)));
  }
  get now(): number { return Date.now() + this.ahead; }
  /** The newest first. */
  list(system: boolean): readonly Mail[] { return [...this.all.values()].filter((mail) => fromSystem(mail) === system).sort((one, two) => two.sent - one.sent); }
  get(id: number): Mail | undefined { return this.all.get(id); }

  async load(): Promise<void> {
    const answer = dict(await this.session.ask("showMailP"));
    if (answer.mailList === undefined) throw new Error("Trạng thái hiện tại không thể mở hệ thống bưu kiện!");
    this.all.clear();
    for (const mail of Object.values(dict(answer.mailList)).map(mailOf)) this.all.set(mail.id, mail);
    this.ahead = Number(answer.currentTime ?? Date.now()) - Date.now();
    this.isLoaded = true;
    if (this.all.size > CROWDED) this.tell("Số lượng thư của bạn quá nhiều, hãy nhanh chóng xóa bớt để nhận thư mới nhé!");
    this.draw();
  }
  async markRead(mail: Mail): Promise<void> {
    if (isRead(mail)) return;
    const { newDate } = dict(await this.session.ask("setReadDate", mail.id));
    if (newDate !== undefined) this.put({ ...mail, read: Number(newDate) });
  }
  /** As in the original the server first looks at the second password, then the room in the bags and the purse are looked at. */
  async mayTake(mail: Mail, password: string): Promise<void> {
    if ((await this.session.askValue("unlockMoney", md5(password))) !== true) throw new StillLocked();
    const refusal = takeRefusal(mail, this.session);
    if (refusal) throw new Error(refusal);
  }
  async take(mail: Mail, password: string): Promise<void> {
    if (await this.session.askNumber("takeMail", mail.id, ...(isPaid(mail) ? [md5(password)] : [])) !== mail.id) throw new Error("Chưa nhận được đồ trong thư.");
    this.put({ ...(this.all.get(mail.id) ?? mail), silver: 0, gold: 0, feeSilver: 0, feeGold: 0, gift: undefined, pet: undefined });
  }
  async drop(ids: readonly number[]): Promise<void> {
    const gone = Object.values(dict(await this.session.ask("delMails", [...ids]))).map(Number);
    for (const id of gone) this.all.delete(id);
    this.draw();
    if (gone.length === 0) throw new Error("Chưa xóa được thư.");
  }
  /** Why this mail cannot go. */
  refusal(to: string, subject: string, text: string, parcel: Parcel): string | undefined {
    if (!to) return "Điền tên người nhận!";
    if (to === String(this.session.self.name ?? "")) return "Không thể tự gửi thư cho mình!";
    return parcelRefusal(parcel, this.session.self) ?? (!subject && !text && isEmptyParcel(parcel) ? "Thư đang trống." : undefined);
  }
  /** The answer comes as "onAddMail". */
  async send(to: string, subject: string, text: string, parcel: Parcel, password: string): Promise<void> {
    await this.session.askQuiet("addMail", to, { subject, text, ...parcelWords(parcel) }, md5(password));
  }
  private arrive(row: Dict): void {
    const id = Number(row.id);
    if (id <= 0) return this.tell(SENT_BACK[String(row.type)] ?? "Chưa gửi được thư.");
    if (String(row.receiverId) !== this.session.me) {
      this.tell(`Gửi thư thành công cho [${String(row.receiverName ?? "")}]`);
      return this.onSent();
    }
    const mail = mailOf(row);
    if (this.isLoaded) this.put(mail);
    this.tell(`[${mail.from}] gửi cho bạn một bức thư.`);
  }
  private put(mail: Mail): void { this.all.set(mail.id, mail); this.draw(); }
  private draw(): void { for (const changed of this.changed) changed(); }
}
