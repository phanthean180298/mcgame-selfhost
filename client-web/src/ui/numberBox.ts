/** "Chọn số lượng" in the places of the original: how many of a thing to buy. */
import "./numberBox.css";
import { MOST } from "../game/shop.ts";
import { line, press, stepper } from "./exact.ts";
import { slot, type Item } from "./frame.ts";
import { at, originalWindow } from "./original.ts";

export interface NumberDeeds { readonly buy: (count: number) => void; readonly toCart?: (count: number) => void }
let shown: HTMLElement | undefined;
export function closeNumber(): void { shown?.remove(); shown = undefined; }
/** It stands in the middle of the window that asks. Goods for the cart have "Xác nhận mua" and "Đặt vào xe hàng", all others "OK" and "Hủy". */
export function askNumber(over: HTMLElement, item: Item, { buy, toCart }: NumberDeeds): void {
  closeNumber();
  let count = 1;
  const done = (deed: (count: number) => void) => (): void => { const wanted = Math.max(1, count); closeNumber(); deed(wanted); };
  const deeds = toCart
    ? [press("Xác nhận mua", [18, 83, 74, 20], "pay", done(buy), 11), press("Đặt vào xe hàng", [96, 83, 76, 20], "pay", done(toCart), 11)]
    : [press("OK", [30, 83, 60, 20], "pay", done(buy)), press("Hủy", [98, 83, 60, 20], "pay", closeNumber)];
  const field = stepper([92, 48, 76, 22], "Số lượng", count, MOST, (value) => { count = value; });
  const box = originalWindow("Chọn số lượng", { width: 186, height: 126 }, closeNumber, at(slot(item), 22, 43), line("Số:", [58, 50, 34, 20], { color: "#1deefb" }), field, ...deeds);
  box.classList.add("number-box");
  box.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    event.target.blur();
    done(buy)();
  });
  shown = box;
  over.append(box);
  const input = field.querySelector("input");
  input?.focus();
  input?.select();
}
