import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { backoffMs } from "../src/net/backoff.ts";
import { Connection, LostError, RefusedError } from "../src/net/connection.ts";
import { checkedPlayUrl } from "../src/net/playUrl.ts";
import { FakeServer, no, ok } from "./fakeServer.ts";

describe("backoffMs", () => {
  test("grows up to 30 seconds and stays there", () => {
    expect([0, 1, 2, 3, 4, 5, 50].map((n) => backoffMs(n, () => 0))).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000]);
  });
  test("takes off some time at random", () => expect(backoffMs(0, () => 1)).toBe(750));
});

describe("checkedPlayUrl", () => {
  test.each(["ws://127.0.0.1:8888/play", "ws://localhost:1/play", "wss://game.example/play"])("accepts %s", (url) =>
    expect(checkedPlayUrl(url)).toBe(url));
  test.each([undefined, "ws://game.example/play", "http://localhost/play", "ws://localhost.example/play"])("refuses %s", (url) =>
    expect(() => checkedPlayUrl(url)).toThrow());
});

describe("Connection", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const open = () => {
    const server = new FakeServer();
    const onEvent = vi.fn();
    const onLost = vi.fn();
    return { server, onEvent, onLost, link: new Connection("ws://x", { onEvent, onLost }, server.createSocket) };
  };

  test("says hello with the protocol version, then pings every 20 seconds", async () => {
    const { server, link } = open();
    await link.ready;
    expect(server.sent("session.hello")[0]?.data).toEqual({ protocol: 1 });
    await vi.advanceTimersByTimeAsync(40_000);
    expect(server.sent("session.ping")).toHaveLength(2);
  });

  test("gives a refusal its code", async () => {
    const { server, link } = open();
    server.rules["session.sign_in"] = () => no("bad_credentials");
    await link.ready;
    const attempt = link.request("session.sign_in", { username: "a", password: "b", takeOver: false });
    await expect(attempt).rejects.toMatchObject({ code: "bad_credentials" });
    await expect(attempt).rejects.toBeInstanceOf(RefusedError);
  });

  test("a silent server counts as a lost connection", async () => {
    const { server, link, onLost } = open();
    server.rules["world.move"] = () => "silent";
    await link.ready;
    const move = expect(link.request("world.move", { x: 1, y: 1 })).rejects.toBeInstanceOf(LostError);
    await vi.advanceTimersByTimeAsync(15_000);
    await move;
    expect(onLost).toHaveBeenCalledTimes(1);
  });

  test("closing on purpose is not a loss", async () => {
    const { link, onLost } = open();
    await link.ready;
    link.close();
    expect(onLost).not.toHaveBeenCalled();
    await expect(link.request("session.ping", {})).rejects.toBeInstanceOf(LostError);
  });

  test("survives unreadable messages and unknown replies", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { server, link, onEvent } = open();
    server.rules["session.ping"] = () => ok({ serverTime: 5 });
    await link.ready;
    ["{", "null", "[]", '{"replyTo":999,"ok":true,"data":{}}'].forEach((raw) => server.socket.push(raw));
    expect(warn).toHaveBeenCalledTimes(4);
    expect(onEvent).not.toHaveBeenCalled();
    await expect(link.request("session.ping", {})).resolves.toEqual({ serverTime: 5 });
    warn.mockRestore();
  });
});
