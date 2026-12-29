import { describe, expect, it, vi } from "vitest";
import { costLines, firstKinds, GuildLand, IN_WORK, isPaid, newsOf, nextKind, siteOf, skillRows, type Kind, type LandData, type LandEvents } from "../src/game/guildLand.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

const kind = (id: number, family: string, level: number, costs: readonly number[] = [0, 0, 0, 0, 0]): Kind => ({ id, name: `${family} ${level}`, family, level, group: 1, look: `look${id}`, picture: "", words: "", costs, care: 0, gains: [], needs: [] });
const data: LandData = {
  kinds: { 1: { ...kind(1, "empty", 0), group: 3 }, 2: kind(2, "hall", 1), 3: kind(3, "house", 1), 6: kind(6, "hall", 2, [100, 200, 0, 5, 0]), 10: kind(10, "work", 0) },
  builders: { 1: 1103, 10: 1098 },
  skills: [{ name: "Pet Nhanh Nhẹn", picture: "", steps: [[5187, 10, 20], [5188, 30, 40]] }, { name: "Da Dã Tính", picture: "", steps: [[3937, 1, 2]] }],
};
const EMPTY = { id: 1, layer: "0", tid: "1", buildType: "1", posX: 1315, posY: 246, posDir: 0, mid: "49" };
const HALL = { id: "7", extendId: "10", tid: "2", buildState: "", layer: "1", posX: "245", posY: "407", posDir: "0" };

function land(): { readonly guild: GuildLand; readonly hear: (call: string, ...parts: readonly Value[]) => Promise<void>; readonly events: Record<keyof LandEvents, ReturnType<typeof vi.fn>>; readonly sent: ReturnType<typeof vi.fn> } {
  const heard = new Map<string, (...parts: readonly Value[]) => void>();
  const sent = vi.fn();
  const session = { listen: (call: string, done: (...parts: readonly Value[]) => void) => { heard.set(call, done); }, sendOnly: sent } as unknown as Session;
  const events = { show: vi.fn(), hide: vi.fn(), dress: vi.fn(), has: vi.fn(() => true), say: vi.fn() };
  const guild = new GuildLand(session, events, async () => data, (error) => { throw error; });
  return { guild, events, sent, hear: async (call, ...parts) => { heard.get(call)!(...parts); await new Promise((done) => { setTimeout(done, 0); }); } };
}

describe("the land of a guild", () => {
  it("reads an empty place and a building", () => {
    expect(siteOf(EMPTY)).toMatchObject({ place: 1, building: 0, kind: 1, next: 0, group: 1 });
    expect(siteOf(HALL)).toMatchObject({ place: 10, building: 7, kind: 2, next: 0, x: 245, y: 407 });
  });
  it("offers the first levels for an empty place and the next level for a building", () => {
    expect(firstKinds(data, 1).map(({ id }) => id)).toEqual([2, 3]);
    expect(nextKind(data, 2)?.id).toBe(6);
    expect(nextKind(data, 6)).toBeUndefined();
  });
  it("lists only what a building costs and tells what is missing", () => {
    const lines = costLines(data.kinds[6]!, [100, 199, 0, 5, 0]);
    expect(lines.map(({ name, has, needs }) => [name, has, needs])).toEqual([["Tiền vàng bang hội", 100, 100], ["Kinh nghiệm bang hội", 199, 200], ["Vật liệu bang hội hiếm", 5, 5]]);
    expect(isPaid(lines)).toBe(false);
    expect(isPaid(costLines(data.kinds[6]!, [100, 200, 0, 5, 0]))).toBe(true);
  });
  it("finds the opened level of every skill", () => {
    expect(skillRows(data, { 5188: 1 }).map(({ level }) => level)).toEqual([2, 0]);
  });
  it("draws all places and sends the builders to work", async () => {
    const { guild, events, hear } = land();
    await hear("onCreateGuildBuildings", [EMPTY, { ...HALL, buildState: "6" }]);
    expect(events.show.mock.calls.map(([one]) => [one.id, one.name, one.still])).toEqual([["site1", "empty 0", "ground"], ["site10", "hall 1", "house"]]);
    expect(events.dress).toHaveBeenLastCalledWith("npc1098", "2060090000101");
    expect(guild.siteWith(7)?.next).toBe(6);
    await hear("setBuildNpcState", { state: 0, eid: 10 });
    expect(events.dress).toHaveBeenLastCalledWith("npc1098", "2060090000100");
  });
  it("puts a new building on its place and asks for the right steps", async () => {
    const { guild, events, hear, sent } = land();
    await hear("onCreateGuildBuildings", [EMPTY]);
    guild.build(guild.siteAt(1)!, 3);
    expect(sent).toHaveBeenLastCalledWith("constructBuild", 1, 3, 2, 49);
    await hear("onCreateBuild", { ...HALL, id: "9", extendId: "1", tid: String(IN_WORK) });
    expect(events.show.mock.lastCall![0]).toMatchObject({ id: "site1", look: "look10" });
    guild.finish(guild.siteAt(1)!);
    expect(sent).toHaveBeenLastCalledWith("finishCreate", 9);
    await hear("reloadBuild", { ...HALL, id: "9", extendId: "1" });
    guild.build(guild.siteAt(1)!, 6);
    expect(sent).toHaveBeenLastCalledWith("constructBuild", 9, 6, 1, 49);
    guild.finish(guild.siteAt(1)!);
    expect(sent).toHaveBeenLastCalledWith("finishUpgrade", 9);
  });
  it("draws nothing for a player who is elsewhere", async () => {
    const { events, hear } = land();
    events.has.mockReturnValue(false);
    await hear("reloadBuild", HALL);
    expect(events.show).not.toHaveBeenCalled();
  });
  it("writes the news of the original", async () => {
    expect(newsOf({ name: "An", type: 1, num: 50 })).toBe("An nhận 50 điểm quyên góp");
    expect(newsOf({ type: 4, num: -200 })).toBe("Bang hội mất 200 kinh nghiệm bang");
    expect(newsOf({ type: 9, num: 1 })).toBeUndefined();
    const { events, hear } = land();
    await hear("onGuildSkillDeveloped", { sid: 5188 });
    expect(events.say).toHaveBeenCalledWith("Đã mở kỹ năng bang hội [Pet Nhanh Nhẹn] cấp 2");
    await hear("onConstructionSuccess", { bid: 6 });
    expect(events.say).toHaveBeenLastCalledWith("Chúc mừng bang của bạn đã xây dựng thành công: hall 2");
  });
});
