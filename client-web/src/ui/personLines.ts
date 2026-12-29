/** What can be done with a person named in a table, in the order of the original. */
import type { MenuLine } from "./popMenu.ts";

export interface Meeting { whisper(name: string): void; chat(id: string, name: string): void; info(id: string): void; befriend(name: string): void }
export const personLines = ({ whisper, chat, info }: Meeting, id: string, name: string): readonly MenuLine[] =>
  [["Chat mật", () => whisper(name)], ["Chat riêng", () => chat(id, name)], ["Thông tin", () => info(id)]];
/** The same for people who may not be friends yet. */
export const strangerLines = (meeting: Meeting, id: string, name: string): readonly MenuLine[] => [...personLines(meeting, id, name), ["Kết bạn", () => meeting.befriend(name)]];
