/** Which window an event button opens, by the event number of the original. A new event window needs one line here. */
import type { Session } from "../game/session.ts";
import { AttendancePanel } from "./attendancePanel.ts";

export function eventWindows(session: Session, ui: HTMLElement, tell: (words: string) => void): (id: number, name: string) => void {
  const attendance = new AttendancePanel(session, ui, tell);
  const windows: Readonly<Record<number, () => void>> = {
    65: () => attendance.toggle(),
  };
  return (id, name) => { const open = windows[id]; if (open) open(); else tell(`${name} chưa có trong bản mới.`); };
}
