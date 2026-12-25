import { describe, expect, it } from "vitest";
import { refusalOf, StillPlaying } from "../src/net/channel.ts";

describe("what the server says when it refuses a sign-in", () => {
  it("knows an account that is still in the game, so the form can offer to end the other connection", () => {
    const refusal = refusalOf({ application: "ERR_LOGINED", description: "account already logged in" });
    expect(refusal).toBeInstanceOf(StillPlaying);
    expect(refusal.message).toBe("Tài khoản này đang được dùng ở nơi khác.");
  });
  it("keeps every other refusal a plain error", () => {
    expect(refusalOf({ application: "ERR_LOGIN_FAILED" })).not.toBeInstanceOf(StillPlaying);
    expect(refusalOf(null).message).toBe("Máy chủ từ chối kết nối.");
  });
});
