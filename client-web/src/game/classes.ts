/** The six classes: names and traits from the tables of the original, and the numbers of their pictures. */
export interface HeroClass { readonly id: number; readonly name: string; readonly trait: string; readonly face: number; readonly body: number }
export const CLASSES: readonly HeroClass[] = [
  { id: 1, name: "Chiến Binh", trait: "Phòng ngự tuyệt đối, sinh mệnh siêu cao", face: 1, body: 1 },
  { id: 2, name: "Nhạc Công", trait: "Khống chế, nghịch chuyển sức mạnh, tấn công ma pháp", face: 6, body: 2 },
  { id: 3, name: "Danh Y", trait: "Tăng cường sức mạnh, tịnh hóa, hồi phục", face: 2, body: 3 },
  { id: 4, name: "Xạ Thủ", trait: "Tấn công ma pháp tầm xa, trúng nhiều mục tiêu", face: 5, body: 5 },
  { id: 5, name: "Thợ Săn", trait: "Bắt pet siêu hạng, tấn công vật lý", face: 3, body: 4 },
  { id: 6, name: "Hiệp Sĩ", trait: "Tấn công vật lý liên tục nhiều mục tiêu", face: 4, body: 6 },
];
export const classOf = (id: number): HeroClass | undefined => CLASSES.find((one) => one.id === id);

const sexOf = (isWoman: boolean): string => (isWoman ? "FEMALE" : "MALE");
export const faceOf = ({ face }: HeroClass, isWoman: boolean): string => `/art/icons/creature/PC_${sexOf(isWoman)}_00000${face}.jpg`;
/** The large picture with the weapon. tools/pack/entry.ts puts it there. */
export const bodyOf = ({ body }: HeroClass, isWoman: boolean): string => `/art/entry/people/PC_${sexOf(isWoman)}_20000${body}.webp`;

const LONGEST_NAME = 12;
/** The rules of the original for a name, plus the signs the server refuses. Gives the reason when a name cannot be used. */
export function nameProblem(name: string): string | undefined {
  if (!name) return "Hãy nhập tên nhân vật.";
  if (name.length > LONGEST_NAME) return `Tên dài nhất ${LONGEST_NAME} ký tự.`;
  return /[&'"\-\\/|%<>@*[\]\p{Cc}]/u.test(name) ? "Tên có ký tự không dùng được." : undefined;
}
/** What the server says when it refuses a new character, in the words of the player. */
export function refusalOf(reason: string): string {
  if (/already exists/i.test(reason)) return "Tên này đã có người dùng.";
  if (/limit reached/i.test(reason)) return "Tài khoản đã đủ số nhân vật.";
  if (/rate limited/i.test(reason)) return "Hãy chờ vài giây rồi thử lại.";
  return /invalid/i.test(reason) ? "Tên này không dùng được, hãy chọn tên khác." : reason;
}
/** This call answers a refusal like any other value: { Success: false, Error: { Message } }. */
export function refusalIn(answer: unknown): string | undefined {
  const { Success, Error: error } = (answer ?? {}) as { readonly Success?: unknown; readonly Error?: { readonly Message?: unknown } | null };
  return Success === false ? String(error?.Message ?? "Máy chủ từ chối.") : undefined;
}
