/** The way back to the group: free near the leader, with a book from far away. */
import type { Party } from "../game/group.ts";
import { askBox } from "./ask.ts";

/** Near enough to come back to the leader without a book, in dots of the map. */
const NEAR = 300;
export interface Distances { distanceTo(id: string): number }

export function comeBack(ui: HTMLElement, party: Party, around: Distances): void {
  const [leader] = party.members;
  if (!leader) return;
  if (around.distanceTo(leader.id) < NEAR) return party.comeBack(true);
  askBox(ui, "Về nhóm", "Cách nhóm trưởng quá xa, xác nhận sử dụng Sách Hồi Nhóm để lập tức về nhóm?", () => party.comeBack(false));
}
