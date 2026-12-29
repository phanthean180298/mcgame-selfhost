import { describe, expect, it } from "vitest";
import { PrivateChats, saidIn, wrapped } from "../src/game/privateChat.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

function start(shut = "") {
  const heard = new Map<string, (...parts: Value[]) => void>();
  const [sent, told]: [Value[][], string[]] = [[], []];
  const session = { me: "7", self: { name: "An" }, listen: (call: string, act: (...parts: Value[]) => void) => heard.set(call, act), askQuiet: async (...parts: Value[]) => { sent.push(parts); return null; } };
  const chats = new PrivateChats(session as unknown as Session, (name) => name === shut, (words) => told.push(words));
  return { chats, heard, sent, told };
}
describe("a talk of two people", () => {
  it("reads the form of the original", () => {
    expect(saidIn(wrapped("8", "Bình", "10:20:30", "chào [bạn]"), "Bình")).toEqual({ who: "Bình", time: "10:20:30", words: "chào [bạn]" });
    expect(saidIn("chỉ có lời", "Bình")).toEqual({ who: "Bình", time: "", words: "chỉ có lời" });
  });
  it("sends words and shows them at once", () => {
    const { chats, sent, told } = start();
    chats.open("8", "Bình");
    expect(chats.send("8", " <b>chào ")).toBe(true);
    expect(sent[0]).toEqual(["p2pWisper", expect.stringContaining("<p><br>bchào<p><br>"), 7, 8]);
    expect(chats.talkWith("8")?.said.map(({ who, words }) => [who, words])).toEqual([["An", "bchào"]]);
    expect([chats.send("8", "   "), chats.send("8", "a".repeat(55)), told.length]).toEqual([false, false, 1]);
  });
  it("marks words of somebody whose window is shut as new", () => {
    const { chats, heard, told } = start("Xấu");
    const hear = heard.get("onP2pWisper")!;
    hear(wrapped("9", "Xấu", "1:00", "hừ"), 9, "Xấu", true);
    expect(chats.talks).toEqual([]);
    hear(wrapped("8", "Bình", "1:00", "ơi"), 8, "Bình", true);
    expect([chats.talkWith("8")?.isNew, told.length]).toEqual([true, 1]);
    chats.open("8", "Bình");
    hear(wrapped("8", "Bình", "1:01", "à"), 8, "Bình", true);
    expect([chats.talkWith("8")?.isNew, chats.talkWith("8")?.said.length, told.length]).toEqual([false, 2, 1]);
  });
});
