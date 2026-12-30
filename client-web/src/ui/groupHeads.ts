/** The heads of the group below the effects, as in the original (GroupInfoCanvas, GroupMemberCanvas): grey when away, a menu on a press, and where somebody is under the mouse. */
import "./groupHeads.css";
import { dict } from "../game/battle.ts";
import { classOf } from "../game/classes.ts";
import { choicesOn, type Choice, type Member, type Party } from "../game/group.ts";
import type { Session } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { comeBack, type Distances } from "./comeBack.ts";
import { roads } from "./data.ts";
import { make } from "./dom.ts";
import { hint } from "./hover.ts";

const NAMES: Readonly<Record<Choice, string>> = { lead: "Thăng làm nhóm trưởng", kick: "Trục xuất", back: "Về nhóm", aside: "Tạm rời", leave: "Rời nhóm" };
const EDGE = 4;
/** The map shows its places in tens of dots. */
const TEN = 10;

export function groupHeads(ui: HTMLElement, session: Session, party: Party, around: Distances): HTMLElement {
  const list = make("div", "group-heads");
  list.ariaLabel = "Thành viên nhóm";
  let menu: HTMLElement | undefined;
  const drop = (): void => { menu?.remove(); menu = undefined; };
  const acts: Readonly<Record<Choice, (id: string) => void>> = {
    lead: (id) => party.lead(id), kick: (id) => party.kick(id), back: () => comeBack(ui, party, around), aside: () => party.stepAside(), leave: () => party.leave(),
  };
  const open = ({ id, name }: Member, head: HTMLElement): void => {
    const again = menu?.dataset.of === id;
    drop();
    if (again) return;
    const lines = choicesOn(id, party.members, session.me).map((choice) => {
      const line = Object.assign(make("button", "", NAMES[choice]), { type: "button" });
      line.setAttribute("role", "menuitem");
      line.addEventListener("click", () => { drop(); acts[choice](id); });
      return line;
    });
    menu = make("div", "head-menu", make("b", "", name), ...lines);
    Object.assign(menu, { role: "menu", ariaLabel: name });
    menu.dataset.of = id;
    ui.append(menu);
    const [own, whole] = [head.getBoundingClientRect(), menu.getBoundingClientRect()];
    /** The heads stand in a row on a low screen, and the menu must not cover the next one. */
    const [left, top] = list.offsetWidth > list.offsetHeight ? [own.left, own.bottom + EDGE] : [own.right + EDGE, own.top];
    Object.assign(menu.style, { left: `${Math.min(left, innerWidth - whole.width - EDGE)}px`, top: `${Math.max(EDGE, Math.min(top, innerHeight - whole.height - EDGE))}px` });
  };
  const about = async ({ id, name, level, kind }: Member): Promise<string> => {
    const words = [name, `${classOf(kind)?.name ?? ""} Cấp ${level}`.trim(), ...(party.members[0]?.id === id ? ["Nhóm trưởng"] : [])];
    if (id === session.me) return words.join("\n");
    try {
      const [{ success, map, x, y }, { names }] = await Promise.all([session.ask("getGroupMemberPosistion", Number(id)).then(dict), roads()]);
      if (success !== true) return words.join("\n");
      return [...words, `${names[String(map)] ?? ""} (${Math.floor(Number(x) / TEN)},${Math.floor(Number(y) / TEN)})`.trim()].join("\n");
    } catch (error) {
      console.warn("Where a member is could not be asked.", error);
      return words.join("\n");
    }
  };
  const headOf = (one: Member): HTMLElement => {
    const picture = Object.assign(make("img"), { src: portraitOf(one.face) ?? "", alt: "" });
    const head = Object.assign(make("button", `group-head${one.away ? " away" : ""}`, picture, ...(one.away ? [make("span", "", "Tạm rời")] : [])), { type: "button", ariaLabel: `${one.name}${one.away ? ", tạm rời" : ""}` });
    head.addEventListener("click", () => open(one, head));
    return hint(head, () => about(one));
  };
  const draw = (): void => {
    drop();
    list.hidden = !party.inGroup;
    list.replaceChildren(...party.members.map(headOf));
  };
  addEventListener("pointerdown", ({ target }) => { if (menu && !(target instanceof Node && (menu.contains(target) || list.contains(target)))) drop(); }, true);
  party.changed.add(draw);
  draw();
  return list;
}
