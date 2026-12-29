import { describe, expect, it } from "vitest";
import { donation, donationProblem, Guilds, materialGift, nameProblem, sought, type Guild } from "../src/game/guild.ts";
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
  const guilds = new Guilds(session as unknown as Session, { tell: () => undefined, ask: (_, __, yes, no) => answers.push([yes, no]) });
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
  it("finds guilds by the whole number or a part of the name", () => {
    const all = [{ id: 9, name: "Lạc Việt" }, { id: 90, name: "Việt Nam" }] as unknown as readonly Guild[];
    expect([sought(all, "id", "9"), sought(all, "name", "Việt"), sought(all, "name", "")].map((found) => found.map(({ id }) => id))).toEqual([[9], [9, 90], [9, 90]]);
  });
  it("counts what a gift brings", () => {
    expect(donation(8000, 0)).toEqual({ points: 1000, money: 8000 });
    expect(donation(0, 1)).toEqual({ points: 250, money: 2000 });
    expect([donationProblem(1500, 0, { silver: 9000, gold: 0 }), donationProblem(1000, 2, { silver: 9000, gold: 1 }), donationProblem(9000, 0, { silver: 1000, gold: 0 })].map(Boolean)).toEqual([true, true, true]);
    expect(donationProblem(1000, 1, { silver: 1000, gold: 1 })).toBeUndefined();
  });
});

describe("materials for a guild", () => {
  it("counts good materials for more, as the original", () => {
    expect(materialGift(16, 2, 10)).toEqual({ points: 2000, name: "Nguyên liệu thường bang hội", count: 40 });
    expect(materialGift(24, 3, 1)).toEqual({ points: 3037, name: "Vật liệu bang hội hiếm", count: 30 });
    expect(materialGift(2039, 0, 4)).toEqual({ points: 400, name: "Vật liệu bang hội đặc biệt", count: 4 });
  });
  it("refuses other things and poor materials", () => {
    expect(materialGift(5, 4, 1)).toMatch(/^Chỉ có thể/);
    expect(materialGift(16, 1, 1)).toMatch(/^Không thể/);
  });
});
