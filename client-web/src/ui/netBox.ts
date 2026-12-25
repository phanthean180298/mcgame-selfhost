/** The two boxes above the small map of the original: channel, map and place, and below them how good the connection is. */
import "./netBox.css";
import { netState } from "../game/net.ts";
import type { Session } from "../game/session.ts";
import type { Scene } from "../world/scene.ts";
import { make } from "./dom.ts";
import { hint } from "./hover.ts";

/** The place is read this often. The delay is asked for as often as in the original. */
const LOOK = 250;
const ASK = 10_000;

export function showNet(place: HTMLElement, session: Session, scene: Scene, tell: (words: string) => void): void {
  const [spot, words, state, delay] = [make("span", "spot"), make("span"), make("b"), make("b")];
  const line = make("p", "net", "Mạng:", state, " Delay:", delay, " ms");
  let lag = 0;
  const round = (kind: string, name: string, press: () => void): HTMLButtonElement => {
    const element = make("button", `round ${kind}`);
    Object.assign(element, { type: "button", ariaLabel: name });
    element.addEventListener("click", press);
    return element;
  };
  const time = (at: number): string => new Date(at).toLocaleTimeString("vi-VN");
  const clocks = (): string => `Thời gian thực: ${time(Date.now())}\nThời gian server: ${time(Date.now() + lag)}`;
  const channel = hint(round("channel", "Đổi kênh", () => tell(`Bạn đang ở kênh ${session.channel}. Muốn sang kênh khác thì đăng nhập lại, trò chơi tự chọn kênh vắng nhất.`)), `Kênh ${session.channel}`);
  const clock = hint(round("clock", "Giờ máy chủ", () => tell(clocks().replace("\n", ". "))), clocks);
  place.querySelector("button")!.after(spot);
  place.before(channel);
  place.after(clock, line);
  words.textContent = `${session.channel} - `;
  place.prepend(words);
  setInterval(() => {
    const at = scene.spot?.join(",") ?? "";
    if (spot.textContent !== at) spot.textContent = at;
  }, LOOK);
  const ask = async (): Promise<void> => {
    const now = await session.clock();
    lag = now.lag;
    const { name, colour } = netState(now.delay);
    state.textContent = name;
    delay.textContent = String(now.delay);
    state.style.color = delay.style.color = colour;
  };
  const again = (): void => void ask().catch((error: unknown) => console.warn("The delay is unknown.", error));
  setInterval(again, ASK);
  again();
}
