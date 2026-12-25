/** The list of channels beside the small map: one button for each, coloured by how full it is. */
import "./channelPanel.css";
import { channels, leavesPlace, type Channel } from "../game/channels.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { at } from "./dom.ts";
import { button } from "./frame.ts";
import { dropWindow, originalWindow, showWindow } from "./original.ts";

const [WIDTH, EDGE, TOP, STEP] = [220, 22, 44, 35];
/** The server tells the channels only once in this time. */
const FRESH = 10_000;
const LEAVES = "Bạn đang ở bản đồ phụ bản hoặc bang hội, nếu chuyển kênh sẽ được đưa đến Đông Huyền Thành, xác nhận tiếp tục?";

export class ChannelPanel {
  private box: HTMLElement | undefined;
  private known: { readonly at: number; readonly all: readonly Channel[] } | undefined;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly map: () => number, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa lấy được danh sách kênh.");
  }
  private async open(): Promise<void> {
    if (!this.known || Date.now() - this.known.at > FRESH) this.known = { at: Date.now(), all: await channels(this.session) };
    if (this.box) return;
    const rows = this.known.all.map((channel, index) => {
      const press = button(channel.name, "plain", () => void attempt(this.session, this.tell, this.choose(channel), "Chưa đổi được kênh."));
      press.classList.add(channel.fullness);
      press.disabled = channel.fullness === "closed";
      if (channel.id === this.session.channel - 1) press.ariaCurrent = "true";
      return at(press, EDGE, TOP + index * STEP, WIDTH - 2 * EDGE);
    });
    this.box = originalWindow("Chọn kênh", { width: WIDTH, height: TOP + rows.length * STEP + 14 }, () => this.close(), ...rows);
    this.box.classList.add("channels");
    showWindow(this.ui, this.box);
  }
  private async choose({ id }: Channel): Promise<void> {
    if (id === this.session.channel - 1) return this.close();
    const change = (): void => { this.close(); this.session.sendOnly("changeLine", id); };
    if (await leavesPlace(this.session, this.map())) askBox(this.ui, "Đổi kênh", LEAVES, "Đồng ý", change); else change();
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
}
