/** The second password is asked for once. When the server has taken it the page keeps it until it closes, as the original keeps its MD5 text. */
import { md5 } from "../net/md5.ts";

const REFUSED = "Mật khẩu bảo vệ không đúng";

export class SecondWord {
  private typed = "";
  private kept = "";
  /** Empty until the server took a word. */
  get known(): string { return this.kept; }
  /** The player typed this. It counts only when the server takes it. */
  type(word: string): void { this.typed = word; }
  /** The server took the word with this MD5 text. After a change of the password the old word is worth nothing. */
  taken(proof: string): void { this.kept = [this.typed, this.kept].find((word) => word !== "" && md5(word) === proof) ?? ""; }
  /** A note of the server: when it says that the word is wrong, the page forgets it. */
  hear(note: string): void { if (note.startsWith(REFUSED)) this.forget(); }
  forget(): void { this.typed = this.kept = ""; }
}
export const secondWord = new SecondWord();
