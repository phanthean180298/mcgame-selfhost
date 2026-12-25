/** "Phòng Tu Luyện Ảo Ma": five rooms for the best and one hall for all. Every ten minutes inside add to a prize. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import type { Session } from "./session.ts";

export interface Guest { readonly id: string; readonly name: string; readonly icon: string; /** When it began, by the clock of this computer. */ readonly since: number }
export type Seat = "free" | "takeable" | "busy";
export interface Room { readonly guest?: Guest; readonly seat: Seat }
export interface Rooms {
  readonly isOpen: boolean;
  /** The group of floors the prizes follow, nothing before the first floor of the tower. */
  readonly tier: number | undefined;
  readonly rooms: readonly Room[];
  readonly hall: readonly Guest[];
  readonly mine: Guest | undefined;
  readonly isAdvanced: boolean;
  readonly left: number | undefined;
  readonly hasPrize: boolean;
}
export const ROOMS = 5;
export const OTHERS = 4;
export const HONOR_PER_LEVEL = 2;
const END_HALL = 1;
const LOG = 60;

export function roomsOf(answer: Value | undefined, here: number): Rooms {
  const { pubdata, lev, awd, advdata, nmldata, now } = dict(answer);
  const lag = here - (Number(now) || here);
  const guest = (value: Value | undefined): Guest | undefined => {
    const { cid, name, iconCode, st } = dict(value);
    return name === undefined ? undefined : { id: String(cid ?? ""), name: String(name), icon: String(iconCode ?? ""), since: Number(st) + lag };
  };
  const { plist, plistadv, flagat } = dict(pubdata);
  const [seats, mine] = [dict(plistadv), guest(nmldata)];
  return {
    isOpen: now !== undefined, tier: lev === undefined ? undefined : Number(lev), mine, isAdvanced: advdata !== undefined, hasPrize: awd !== undefined,
    left: flagat === undefined ? undefined : Number(flagat),
    rooms: Array.from({ length: ROOMS }, (_, index): Room => {
      const one = guest(seats[String(index + 1)]);
      return one ? { guest: one, seat: Number(dict(seats[String(index + 1)]).ab) === 1 ? "takeable" : "busy" } : { seat: "free" };
    }),
    hall: Object.values(dict(plist)).flatMap((one) => guest(one) ?? []).filter(({ name }) => name !== mine?.name).slice(0, OTHERS),
  };
}
export const tierWords = ({ isOpen, tier }: Rooms): string => {
  if (!isOpen) return "Từ 3 – 8 giờ mỗi ngày là thời gian sắp xếp, không thể tu luyện";
  if (tier === undefined) return "Tham gia Ảo Ma Tháp";
  return `Phòng tu luyện tầng ${Math.max(1, tier * 100)}~${tier >= 4 ? "∞" : tier * 100 + 99}`;
};
export const priceOf = (session: Session): number => Math.round(numberOf(session.self, "level") * HONOR_PER_LEVEL);

/** Listens as long as the game runs, so the log also has what happened while the window was closed. */
export class GhostRooms {
  now: Rooms | undefined;
  log: readonly string[] = [];
  changed: () => void = () => undefined;
  constructor(private readonly session: Session) {
    session.listen("onHMTXLSData", (answer) => { this.now = roomsOf(answer, Date.now()); this.changed(); });
    session.listen("onHMTXLSMSG", (words) => { this.log = [...this.log, String(words)].slice(-LOG); this.changed(); });
  }
  read(): void { this.session.sendOnly("getHMTXLSData"); }
  enterHall(): void { this.session.sendOnly("enterPubRoom"); }
  leaveHall(): void { this.session.sendOnly("endHMTXLRoom", END_HALL); }
  enterRoom(index: number): void { this.session.sendOnly("enterAdvRoom", index + 1); }
  takePrize(): void { this.session.sendOnly("getHMTAward"); }
}
