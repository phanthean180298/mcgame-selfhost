import { describe, expect, it } from "vitest";
import { Guilds, nameProblem } from "../src/game/guild.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

const member = (id: number, cid: number, rank: number): Value => ({ id, cid, rank, name: `N${id}`, class: 1, level: 60, status: 1, normalContrib: 5, donateContrib: 7 });
const PANEL: Value = {
  myGuild: { id: "9", name: "Lạc Việt", ln: "N1", level: "3", memberNumber: 2, memLimit: "50", exp: 10, money: 20, bagSlotNum: "1", guildInfo: "", announcement: "Chào" },
  memberList: [member(2, 7, 3), member(1, 8, 1)], applyList: [member(4, 10, -1)],
  guildRank: [{ rank: 3, name: "Trưởng lão", canAdd: 1, canDel: 0 }, { rank: 1, name: "Bang chủ", canAdd: 1, canDel: 1 }],
};
function start(me: string, panel: Value = PANEL) {
  const heard = new Map<string, (value: Value) => void>();
  const asked: Value[][] = [];
  const answers: [() => void, (() => void) | undefined][] = [];
  const session = { me, notes: 0, listen: (call: string, act: (value: Value) => void) => heard.set(call, act), ask: async (...parts: Value[]) => { asked.push(parts); return parts[0] === "initViewGuildP" ? panel : {}; }, askQuiet: async (...parts: Value[]) => void asked.push(parts) };
  const guilds = new Guilds(session as unknown as Session, { tell: () => undefined, ask: (_, __, ___, yes, no) => answers.push([yes, no]) });
  return { guilds, heard, asked, answers };
}
describe("the guild", () => {
  it("knows what the rank of the player may do", async () => {
    const { guilds } = start("7");
    await guilds.load();
    expect(guilds.mine).toMatchObject({ id: 9, name: "Lạc Việt", notice: "Chào", most: 50 });
    expect(guilds.members.map(({ id }) => id)).toEqual([1, 2]);
    expect([guilds.leads, guilds.may("canAdd"), guilds.may("canDel"), guilds.rankName(3)]).toEqual([false, true, false, "Trưởng lão"]);
  });
  it("does not count someone who waits as a member", async () => {
    const { guilds, asked } = start("7", { ...(PANEL as object), memberList: [member(5, 7, -1)] } as Value);
    await guilds.load();
    expect([guilds.me, guilds.waits?.id]).toEqual([undefined, 5]);
    guilds.leave();
    expect(asked.at(-1)).toEqual(["quitGuild", 5]);
  });
  it("answers an invitation with yes or no", () => {
    const { heard, asked, answers } = start("7");
    heard.get("onInviteToGuild")!({ gid: 9, inviteInfo: "mời" });
    expect(asked).toEqual([]);
    answers[0]![1]!();
    expect(asked).toEqual([["inviteReturned", { agree: 0 }]]);
  });
  it("sends the notice and the ranks as the server reads them", async () => {
    const { guilds, asked } = start("8");
    await guilds.load();
    guilds.notice("Mới");
    guilds.saveRanks([{ rank: 3, name: "Lão", rights: new Set(["canDel"]) }]);
    expect(asked[1]).toEqual(["updateGuildNotice", 9, "Mới"]);
    expect(asked[2]![1]).toMatchObject({ name3: "Lão", canDel3: 1, canAdd3: 0 });
  });
  it("keeps the names of the original", () => {
    expect([nameProblem("Lạc Việt"), nameProblem("A"), nameProblem("Rất Dài Quá Mức"), nameProblem("<b>")].map(Boolean)).toEqual([false, true, true, true]);
  });
});
