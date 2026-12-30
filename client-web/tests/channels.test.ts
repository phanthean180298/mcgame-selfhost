import { expect, test } from "vitest";
import { channelOf } from "../src/game/channels.ts";

const line = { id: 0, name: "Kênh 1", clients: 10, max: 100, status: 0, auction: 0, guild: 0 };
test("a channel tells how full it is", () => {
  expect(channelOf(line)).toEqual({ id: 0, name: "Kênh 1 (Tốt)", fullness: "good", crowd: "good" });
  expect(channelOf({ ...line, clients: 21 }).fullness).toBe("plain");
  expect(channelOf({ ...line, clients: 51 }).fullness).toBe("busy");
  expect(channelOf({ ...line, clients: 100 }).fullness).toBe("full");
  expect(channelOf({ ...line, status: 20 })).toEqual({ id: 0, name: "Kênh 1 (Tắt)", fullness: "closed", crowd: "closed" });
});
test("the channels of guilds and auctions have names of their own", () => {
  expect(channelOf({ ...line, guild: 1 }).name).toBe("Kênh bang hội (Tốt)");
  expect(channelOf({ ...line, guild: 1, clients: 60 })).toMatchObject({ fullness: "guild", crowd: "busy" });
  expect(channelOf({ ...line, auction: 1 }).name).toBe("Kênh đấu giá (Tốt)");
});
