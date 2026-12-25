/** The quality of goods and prizes, as in Basic.as: five for each colour from green on. The place inside the five is the prefix of equipment. */
const FOR_EACH_COLOR = 5;
export const PREFIXES = ["", "Bình Thường ", "Cường Hóa ", "Tinh Xảo ", "Hoàn Mỹ ", "Trác Việt "];
export const colorOf = (quality: number): number => Math.max(0, Math.ceil(quality / FOR_EACH_COLOR));
export const prefixAt = (quality: number): number => (quality > 0 ? ((Math.ceil(quality) - 1) % FOR_EACH_COLOR) + 1 : 0);
