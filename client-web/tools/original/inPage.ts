/** Runs inside the page of the original program: opens one of its windows without a login and tells what stands where. Every function here must stand alone, because it is sent to the page as text. */
/** A display object of the original. Its members are only known at run time. */
interface Shown {
  readonly name?: string; readonly $children?: readonly Shown[]; readonly numChildren?: number; visible?: boolean;
  x: number; y: number; readonly width: number; readonly height: number;
  readonly text?: unknown; readonly toolTip?: unknown; readonly label?: unknown; readonly title?: unknown; readonly styleName?: unknown; selectedIndex?: number;
  readonly dataProvider?: { readonly length: number; getItemAt?(index: number): unknown }; readonly parent?: Shown;
  addChild(child: Shown): void; removeChild(child: Shown): void; getStyle?(name: string): unknown; dispatchEvent(event: unknown): void;
}
interface Program { readonly runtime: { definition(name: string): unknown; construct(type: unknown, ...args: readonly unknown[]): unknown }; readonly root: Shown }
interface Page { game: Program; opened: Shown; stacks: Shown[]; heads: Shown[] }
declare const window: Page & typeof globalThis;

export interface Element {
  readonly name: string; readonly kind: string;
  readonly x: number; readonly y: number; readonly width: number; readonly height: number;
  readonly style?: string; readonly text?: string; readonly fontSize?: number; readonly bold?: boolean; readonly color?: string; readonly align?: string; /** What the original tells about it under the mouse. */ readonly tip?: string;
}
export interface Opened { readonly width: number; readonly height: number; readonly problem?: string }
/** Something with several pages: tabs, or a list that changes what stands beside it. */
export interface Choice { readonly name: string; readonly pages: readonly string[]; readonly depth: number }

export async function openWindow([name, wait]: readonly [string, number]): Promise<Opened> {
  const { runtime, root } = window.game;
  const layer = root.$children![1]!;
  if (window.opened) try { layer.removeChild(window.opened); } catch { /* it has closed itself */ }
  try {
    const one = runtime.construct(runtime.definition(`com.qeedoo.ui.view.compDragable::${name}`)) as Shown;
    window.opened = one;
    layer.addChild(one);
    await new Promise((done) => setTimeout(done, wait));
    [one.x, one.y] = [0, 0];
    await new Promise((done) => setTimeout(done, 100));
    return { width: one.width, height: one.height };
  } catch (error) { return { width: 0, height: 0, problem: String((error as Error).message).slice(0, 160) }; }
}

/** Hides everything that does not belong to the window, above all the sign-in screen, which shows itself again now and then. */
export function alone(): void {
  let one: Shown | undefined = window.opened;
  while (one?.parent) {
    for (const other of one.parent.$children ?? []) if (other !== one && !/Border|Background/.test((other as object).constructor.name)) try { other.visible = false; } catch { /* a part that cannot be hidden */ }
    one = one.parent;
  }
}

/** The choices that can be seen now, the outer ones first. */
export function choices(): readonly Choice[] {
  const found: { readonly one: Shown; readonly depth: number }[] = [];
  const walk = (parent: Shown, depth: number): void => (parent.$children ?? []).forEach((one) => {
    if (one.visible === false) return;
    const kind = (one as object).constructor.name;
    const besides = (parent.$children ?? []).some((other) => (other as object).constructor.name === "ViewStack");
    if ((kind === "ViewStack" && (one.numChildren ?? 0) > 0) || (/FuncList$/.test(one.name ?? "") && !besides)) found.push({ one, depth });
    walk(one, depth + 1);
  });
  walk(window.opened, 0);
  window.stacks = found.map(({ one }) => one);
  const listed = (list: Shown): readonly string[] => Array.from({ length: list.dataProvider!.length }, (_, index) => {
    const row = list.dataProvider!.getItemAt?.(index) as { readonly label?: unknown } | string | undefined;
    const words = typeof row === "object" ? row?.label : row;
    return typeof words === "string" && words ? words : String(index + 1);
  });
  return found.map(({ one, depth }) => {
    if ((one as object).constructor.name !== "ViewStack") return { name: one.name ?? "", pages: listed(one), depth };
    const views = (one.$children ?? []).filter((child) => typeof (child as { initialized?: unknown }).initialized === "boolean" && !/__embed_|Border/.test((child as object).constructor.name));
    const list = (one.parent?.$children ?? []).find((other) => /FuncList$/.test(other.name ?? "") && other.dataProvider?.length === views.length);
    const own = (child: Shown): string => [child.label, child.name].find((words) => typeof words === "string" && words.trim() !== "" && !/^[A-Z][A-Za-z]*\d+$/.test(words)) as string | undefined ?? "";
    return { name: one.name ?? "", pages: list ? listed(list) : views.map((child, index) => own(child) || String(index + 1)), depth };
  });
}
export function choose([choice, page]: readonly [number, number]): void {
  const one = window.stacks[choice]!;
  one.selectedIndex = page;
  if ((one as object).constructor.name === "ViewStack") {
    const list = (one.parent?.$children ?? []).find((other) => /FuncList$/.test(other.name ?? ""));
    if (list) list.selectedIndex = page;
    return;
  }
  const { runtime } = window.game;
  one.dispatchEvent(runtime.construct(runtime.definition("mx.events::ListEvent"), "change"));
}

/** Some windows change their page with plain buttons that only look like tabs. Gives their words; each one is pressed once. */
export function headButtons(): readonly string[] {
  const found: Shown[] = [];
  const walk = (parent: Shown, inBar: boolean): void => (parent.$children ?? []).forEach((one) => {
    if (one.visible === false) return;
    const kind = (one as object).constructor.name;
    if (!inBar && /Button/.test(kind) && /Tab$/.test(String(one.styleName ?? ""))) found.push(one);
    walk(one, inBar || /TabBar|ToggleButtonBar|TabNavigator/.test(kind));
  });
  walk(window.opened, false);
  window.heads = found;
  return found.map(({ label }) => String(label ?? ""));
}
export function pressHead(index: number): string {
  const { runtime } = window.game;
  try { window.heads[index]!.dispatchEvent(runtime.construct(runtime.definition("flash.events::MouseEvent"), "click", true)); return ""; } catch (error) { return String(error).slice(0, 120); }
}

export function elements(): readonly Element[] {
  const PLAIN = /^(UITextField|TextField|FlexShape|FlexSprite|HaloBorder|UIComponent|SpriteAsset|.*Skin|.*__embed_.*)$/;
  const WHOLE = /Button|Slot|Label|Text|ComboBox|Stepper|CheckBox|Radio|Image|Rule|ProgressBar|ScrollBar/;
  const all: Element[] = [];
  const walk = (parent: Shown, left: number, top: number): void => (parent.$children ?? []).forEach((one) => {
    if (one.visible === false) return;
    const kind = (one as object).constructor.name;
    const [x, y] = [left + one.x, top + one.y];
    if (!PLAIN.test(kind) && one.width > 0 && one.height > 0) {
      const text = [one.text, one.label, one.title].find((words) => typeof words === "string" && words !== "") as string | undefined;
      const round = (value: number): number => Math.round(value * 10) / 10;
      const styled = text !== undefined && one.getStyle;
      all.push({
        name: one.name ?? "", kind, x: round(x), y: round(y), width: round(one.width), height: round(one.height),
        ...(typeof one.styleName === "string" && one.styleName ? { style: one.styleName } : {}),
        ...(text === undefined ? {} : { text }),
        ...(typeof one.toolTip === "string" && one.toolTip ? { tip: one.toolTip } : {}),
        ...(styled ? { fontSize: Number(one.getStyle!("fontSize")), bold: one.getStyle!("fontWeight") === "bold", color: `#${Number(one.getStyle!("color")).toString(16).padStart(6, "0")}`, align: String(one.getStyle!("textAlign")) } : {}),
      });
    }
    if (!WHOLE.test(kind)) walk(one, x, y);
  });
  walk(window.opened, 0, 0);
  return all;
}
