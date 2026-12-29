/** What each rank of a guild may do and how it is called. Only the leader changes it. */
import { LEADER, RIGHTS, type Guilds, type Rank, type Right } from "../game/guild.ts";
import { askBox } from "./ask.ts";
import { make } from "./dom.ts";
import { box, line, press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";

const RANKS = ["Bang chủ", "Quan chức", "Quan chức", "Quan chức", "Quan chức", "Thường"] as const;
const LONGEST_RANK = 5;
const [FIRST_ROW, ROW, FIRST_BOX, BOX] = [125.8, 30, 285, 30];

export function guildRights(guilds: Guilds, ui: HTMLElement): readonly HTMLElement[] {
  const rows = RANKS.map((name, index) => {
    const top = FIRST_ROW + ROW * index;
    const rank = guilds.ranks.find((one) => one.rank === index + 1);
    const canChange = guilds.leads && rank !== undefined;
    const input = at(Object.assign(make("input"), { type: "text", maxLength: Math.max(LONGEST_RANK, rank?.name.length ?? 0), value: rank?.name ?? "", disabled: !canChange, ariaLabel: `Tên tự đặt của chức ${name} ${index + 1}` }), 113, top, 130, 20);
    const boxes = RIGHTS.map(([right, , about], column) => {
      const isOn = index + 1 === LEADER || (rank?.rights.has(right) ?? false);
      const one = box("", [FIRST_BOX + BOX * column, top + 4.2, 14, 14], isOn, () => { one.ariaPressed = String(one.ariaPressed !== "true"); });
      one.ariaLabel = `${name} ${index + 1}: ${about}`;
      one.disabled = !canChange || index + 1 === LEADER || index === RANKS.length - 1;
      return [right, one] as const;
    });
    const read = (): Rank | undefined => rank && { rank: rank.rank, name: input.value.trim() || rank.name, rights: new Set<Right>(boxes.filter(([, one]) => one.ariaPressed === "true").map(([right]) => right)) };
    return { read, view: [line(name, [41.7, top + 1, 65, 20]), input, ...boxes.map(([, one]) => one)] };
  });
  const about = guilds.leads
    ? at(make("p", "lines", "Thận trọng khi dùng các quyền quản lý như ", make("span", "warn", "Thông báo, Trục xuất, Cấp quyền")), 28.5, 303, 380, 30)
    : at(make("p", "lines", "Bạn không phải bang chủ, không thể thay đổi thiết lập quyền hạn"), 28.5, 303, 387, 30);
  const heads = RIGHTS.map(([, name, words], column) => { const head = hint(line(name, [274 + BOX * column, 97, 36, 20], { align: "center" }), words); head.classList.add("told"); return head; });
  return [
    line("Chức vụ", [41.7, 87, 65, 20]), line("Tên tự đặt", [145, 87, 80, 20]), ...heads, ...rows.flatMap(({ view }) => view), about,
    ...(guilds.leads ? [press("OK", [415, 310, 40, 19], "pay", () => askBox(ui, "Quyền hạn", "Đổi cẩn thận\nXác nhận gửi?", () => guilds.saveRanks(rows.map(({ read }) => read()).filter((one) => one !== undefined))))] : []),
  ];
}
