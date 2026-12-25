/** Resting: the hours away from the game can be turned into experience, for the character or for the pet that fights. */
import { EXP_OF_LEVEL, silverOfLevel } from "./offlineTables.ts";
import type { Session } from "./session.ts";

export type Rester = "hero" | "pet";
export interface Way { readonly name: string; readonly times: number; readonly silver: boolean; readonly gold: number }
const way = (name: string, times: number, gold = 0, silver = false): Way => ({ name, times, silver, gold });
/** The place in the list is the number the server knows it by. */
export const WAYS: Readonly<Record<Rester, readonly Way[]>> = {
  hero: [way("Ủy thác thường", 0.3), way("Ủy thác bạc", 1, 0, true), way("10 vàng", 2, 10), way("20 vàng", 3, 20)],
  pet: [way("10 vàng", 2, 10), way("20 vàng", 3, 20), way("40 vàng", 5, 40)],
};
export const LEAST_LEVEL = 30;
/** The stepper of the character ends here, as in the original. */
export const MOST_HOURS = 240;
const SILVER_PART = 0.2;
const [HOUR, MINUTE] = [3600, 60];

export const expPerHour = (level: number, { times }: Way): number => Math.round((EXP_OF_LEVEL[level] ?? 0) * times);
export interface Deal { readonly exp: number; readonly silver: number; readonly gold: number }
export const dealOf = (level: number, { times, silver, gold }: Way, hours: number): Deal => ({
  exp: Math.round((EXP_OF_LEVEL[level] ?? 0) * times * hours),
  silver: silver ? Math.ceil(silverOfLevel(level) * SILVER_PART * hours) : 0,
  gold: Math.ceil(gold * hours),
});
/** The original counts whole minutes. */
export const hoursOf = (seconds: number): number => Math.round(seconds / MINUTE) / MINUTE;
export function clockOf(seconds: number): readonly [days: number, hours: number, minutes: number] {
  const minutes = Math.round(seconds / MINUTE);
  return [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60), minutes % 60];
}
export const left = (seconds: number, hours: number): number => Math.max(0, Math.round(seconds - hours * HOUR));

const CALLS = { hero: ["getOfflineExp", 1], pet: ["getPetOfflineExp", 2] } as const;
const REFUSALS: Readonly<Record<number, string>> = {
  [-2]: "Cấp độ không đủ, không thể ủy thác!", [-3]: "Không đủ bạc!", [-4]: "Không đủ vàng!", [-5]: "Không tìm thấy pet chiến đấu!",
  [-6]: "Pet đã vượt quá bạn 5 cấp, không thể tiếp tục nhận kinh nghiệm!", [-7]: "Người chơi cấp dưới 60 cần trả vàng mới có thể nhận kinh nghiệm!",
  [-8]: "Pet cần khóa!", [-9]: "Kinh nghiệm pet đã đạt giới hạn!",
};
export async function takeRest(session: Session, who: Rester, chosen: number, hours: number): Promise<void> {
  const [call, good] = CALLS[who];
  const answer = await session.askNumber(call, chosen, hours);
  if (answer !== good) throw new Error(REFUSALS[answer] ?? "Nhận kinh nghiệm ủy thác thất bại!");
  session.offline = left(session.offline, hours);
}
