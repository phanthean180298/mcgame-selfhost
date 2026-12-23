import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Play } from "../src/play/play.ts";
import { Session } from "../src/session/session.ts";
import { battleStart, entered, FakeServer, HERO, no, ok } from "./fakeServer.ts";

const start = () => {
  const server = new FakeServer();
  const handlers = { onState: vi.fn(), onNotice: vi.fn(), onAgeRating: vi.fn(), onRefused: vi.fn() };
  const probe = vi.fn(async () => false);
  return { server, handlers, probe, session: new Session("ws://x", handlers, server.createSocket, probe) };
};
const inWorld = async () => {
  const made = start();
  await made.session.signIn("a", "secret", false);
  await made.session.enter(HERO.id);
  expect(made.session.state.phase).toBe("world");
  return made;
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("signing in", () => {
  test("shows the characters", async () => {
    const { session } = start();
    await session.signIn("a", "secret", false);
    expect(session.state).toMatchObject({ phase: "characters", list: { characters: [HERO] }, isBusy: false });
  });

  test("asks before taking over, on the same connection", async () => {
    const { session, server } = start();
    server.rules["session.sign_in"] = ({ data }) => (data.takeOver ? ok({ characters: [] }) : no("already_online"));
    await session.signIn("a", "secret", false);
    expect(session.state).toMatchObject({ phase: "signedOut", problem: "already_online" });
    await session.signIn("a", "secret", true);
    expect(session.state.phase).toBe("characters");
    expect(server.sockets).toHaveLength(1);
  });

  test("tells an unreachable server from a wrong password", async () => {
    const { session, server } = start();
    server.isDown = true;
    await session.signIn("a", "secret", false);
    expect(session.state).toMatchObject({ problem: "unreachable" });
    server.isDown = false;
    server.rules["session.sign_in"] = () => no("bad_credentials");
    await session.signIn("a", "wrong", false);
    expect(session.state).toMatchObject({ problem: "bad_credentials" });
  });

  test("tells a server that takes no more connections from one that is not there", async () => {
    const { session, server, probe } = start();
    server.isDown = true;
    probe.mockResolvedValue(true);
    await session.signIn("a", "secret", false);
    expect(session.state).toMatchObject({ phase: "signedOut", isBusy: false, problem: "turned_away" });
  });

  test("waits in line on the same connection, and goes in when its turn comes", async () => {
    const { session, server } = start();
    let position = 2;
    server.rules["session.sign_in"] = () =>
      position > 0 ? { ok: false, code: "server_full", position: position-- } : ok({ characters: [HERO], limit: 4 });
    const signingIn = session.signIn("a", "secret", false);
    await vi.advanceTimersByTimeAsync(1);
    expect(session.state).toMatchObject({ phase: "signedOut", queue: 2 });
    await vi.advanceTimersByTimeAsync(12_000);
    expect(session.state).toMatchObject({ queue: 1 });
    server.socket.drop();
    await vi.advanceTimersByTimeAsync(12_000);
    await signingIn;
    expect(session.state.phase).toBe("characters");
    expect(server.sent("session.sign_in")).toHaveLength(3);
    expect(server.sockets).toHaveLength(2);
  });

  test("a crowded moment does not lose the place in line", async () => {
    const { session, server } = start();
    const answers = [{ ok: false, code: "server_full", position: 3 }, no("too_fast"), ok({ characters: [HERO], limit: 4 })] as const;
    server.rules["session.sign_in"] = () => answers[server.sent("session.sign_in").length - 1]!;
    const signingIn = session.signIn("a", "secret", false);
    await vi.advanceTimersByTimeAsync(12_001);
    expect(session.state).toMatchObject({ phase: "signedOut", queue: 3 });
    await vi.advanceTimersByTimeAsync(12_000);
    await signingIn;
    expect(session.state.phase).toBe("characters");
  });

  test("greets on opening, and signs in on that connection", async () => {
    const { session, server, handlers } = start();
    await session.greet();
    expect(handlers.onAgeRating).toHaveBeenCalledWith("16+");
    await session.signIn("a", "secret", false);
    expect(server.sockets).toHaveLength(1);
  });

  test("a greeting closed by the idle limit is replaced on signing in", async () => {
    const { session, server } = start();
    await session.greet();
    server.socket.drop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.sockets).toHaveLength(1);
    await session.signIn("a", "secret", false);
    expect(session.state.phase).toBe("characters");
  });

  test("leaving the line stops the tries", async () => {
    const { session, server } = start();
    server.rules["session.sign_in"] = () => ({ ok: false, code: "server_full", position: 9 });
    void session.signIn("a", "secret", false);
    await vi.advanceTimersByTimeAsync(1);
    session.signOut();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.sent("session.sign_in")).toHaveLength(1);
    expect(session.state).toEqual({ phase: "signedOut", isBusy: false });
  });

  test("an old client is told to reload", async () => {
    const { session, server } = start();
    server.rules["session.hello"] = () => no("old_client");
    await session.signIn("a", "secret", false);
    expect(session.state).toEqual({ phase: "ended", reason: "old_client" });
  });
});

describe("characters", () => {
  test("a failed creation also starts the 5 second wait", async () => {
    const { session, server } = start();
    server.rules["character.create"] = () => no("name_taken");
    await session.signIn("a", "secret", false);
    await session.createCharacter("Mận", 1, "female");
    expect(session.state).toMatchObject({ problem: "name_taken" });
    await session.createCharacter("Mơ", 1, "female");
    expect(server.sent("character.create")).toHaveLength(1);
    server.rules["character.create"] = () => ok({ characters: [HERO, { ...HERO, id: "3" }] });
    await vi.advanceTimersByTimeAsync(5300);
    await session.createCharacter("Mơ", 1, "female");
    expect(session.state).toMatchObject({ list: { characters: [{ id: HERO.id }, { id: "3" }] } });
  });

  test("entering waits and retries after too_fast", async () => {
    const { session, server } = start();
    await session.signIn("a", "secret", false);
    const enter = server.rules["character.enter"]!;
    server.rules["character.enter"] = (request) => (server.sent("character.enter").length > 1 ? enter(request) : no("too_fast"));
    const entering = session.enter(HERO.id);
    await vi.advanceTimersByTimeAsync(2300);
    await entering;
    expect(session.state.phase).toBe("world");
  });

  test("changing character opens a new connection and lists them again", async () => {
    const { session, server } = await inWorld();
    session.changeCharacter();
    await vi.advanceTimersByTimeAsync(1);
    expect(session.state.phase).toBe("characters");
    expect(server.sockets).toHaveLength(2);
    expect(server.sockets[0]?.isClosed).toBe(true);
  });
});

describe("in the world", () => {
  test("a gate brings a new world", async () => {
    const { session, server } = await inWorld();
    const { play } = session.state as { play: Play };
    const before = play.world;
    server.socket.push({ event: "world.entered", data: entered() });
    expect(session.state).toMatchObject({ phase: "world" });
    expect(play.world).not.toBe(before);
  });

  test("passes on notices and ignores events it does not know", async () => {
    const { session, server, handlers } = await inWorld();
    server.socket.push({ event: "notice", data: { text: "<b>chào</b>" } });
    server.socket.push({ event: "world.weather", data: {} });
    expect(handlers.onNotice).toHaveBeenCalledWith("<b>chào</b>");
    expect(session.state.phase).toBe("world");
  });
});

describe("losing the connection", () => {
  test("comes back to the same character, taking over the old session", async () => {
    const { session, server } = await inWorld();
    server.socket.drop();
    expect(session.state).toMatchObject({ phase: "reconnecting", attempt: 0 });
    await vi.advanceTimersByTimeAsync(1100);
    expect(session.state.phase).toBe("world");
    expect(server.sent("session.sign_in").at(-1)?.data).toEqual({ username: "a", password: "secret", takeOver: true });
    expect(server.sent("character.enter").at(-1)?.data).toEqual({ characterId: HERO.id });
  });

  test("keeps trying with longer pauses, and at once when the network returns", async () => {
    const { session, server } = await inWorld();
    server.isDown = true;
    server.socket.drop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(session.state.phase).toBe("reconnecting");
    expect(server.sockets.length).toBeGreaterThanOrEqual(5);
    expect(server.sockets.length).toBeLessThanOrEqual(8);
    server.isDown = false;
    session.retryNow();
    await vi.advanceTimersByTimeAsync(1);
    expect(session.state.phase).toBe("world");
  });

  test("keeps the chat, and goes straight back into a battle that waited", async () => {
    const { session, server } = await inWorld();
    server.socket.push({ event: "chat.message", data: { scope: "map", actorId: "2", name: "Tèo", text: "chào" } });
    server.rules["character.enter"] = () =>
      ok({}, [{ event: "world.entered", data: entered() }, { event: "battle.started", data: battleStart({ resumed: true }) }]);
    server.socket.drop();
    await vi.advanceTimersByTimeAsync(1100);
    const { play } = session.state as { play: Play };
    expect(play.chat).toHaveLength(1);
    expect(play.battle?.phase).toBe("choosing");
  });

  test("stands in line again when the server filled up meanwhile", async () => {
    const { session, server } = await inWorld();
    const signIn = server.rules["session.sign_in"]!;
    server.rules["session.sign_in"] = () => ({ ok: false, code: "server_full", position: 1 });
    server.socket.drop();
    await vi.advanceTimersByTimeAsync(1100);
    expect(session.state).toMatchObject({ phase: "reconnecting", queue: 1 });
    server.rules["session.sign_in"] = signIn;
    await vi.advanceTimersByTimeAsync(12_000);
    expect(session.state.phase).toBe("world");
  });

  test.each(["bad_credentials", "play_time_over", "identity_required"] as const)("stops when signing in again gives %s", async (code) => {
    const { session, server } = await inWorld();
    server.rules["session.sign_in"] = () => no(code);
    server.socket.drop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(session.state).toMatchObject({ phase: "signedOut", problem: code });
    expect(server.sockets).toHaveLength(2);
  });

  test("signing out during a reconnect ends it", async () => {
    const { session, server } = await inWorld();
    server.socket.drop();
    session.signOut();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(session.state).toEqual({ phase: "signedOut", isBusy: false });
    expect(server.sockets).toHaveLength(1);
  });

  test.each(["signed_in_elsewhere", "removed_by_staff", "too_many_messages", "play_time_over"])("%s is final", async (reason) => {
    const { session, server } = await inWorld();
    const socket = server.socket;
    socket.push({ event: "session.ended", data: { reason } });
    socket.drop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(session.state).toEqual({ phase: "ended", reason });
    expect(server.sockets).toHaveLength(1);
  });

  test("a restarting server is waited for", async () => {
    const { session, server } = await inWorld();
    server.socket.push({ event: "session.ended", data: { reason: "server_closing" } });
    server.socket.drop();
    await vi.advanceTimersByTimeAsync(1100);
    expect(session.state.phase).toBe("world");
  });
});
