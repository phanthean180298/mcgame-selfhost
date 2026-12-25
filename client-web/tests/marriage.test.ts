import { describe, expect, it } from "vitest";
import { hallsOf, newsOf, ownOf, singlesOf, soonest, vow } from "../src/game/marriage.ts";

describe("people who look for a partner", () => {
  it("shows paid places first, then the newest, and no more than fifty", () => {
    const rows = Array.from({ length: 60 }, (_, index) => ({ cid: index, name: `n${index}`, classId: 3, gender: 1, level: 40, online: true, flag: index === 5 ? 1 : 0, content: "chào", addDate: index }));
    const singles = singlesOf(rows);
    expect(singles).toHaveLength(50);
    expect(singles.slice(0, 3).map(({ id }) => id)).toEqual(["5", "59", "58"]);
    expect(singles[0]).toMatchObject({ clan: "Danh Y", sexName: "Nữ", level: "40" });
  });
  it("splits the own notice, proposals received and proposals sent", () => {
    const own = ownOf([
      { type: 0, cid: 7, content: "tìm bạn" },
      { type: 1, id: 1, cid: 8, targetId: 7, name: "A|B", flag: 0, content: "x" },
      { type: 1, id: 2, cid: 7, targetId: 9, name: "B|C", flag: 2, addDate: new Date(2026, 11, 6, 9, 5).getTime() },
    ], "7");
    expect(own.notice).toBe("tìm bạn");
    expect(own.received).toMatchObject([{ request: 1, name: "A", answer: 0, words: "x" }]);
    expect(own.news).toEqual(["[12.06 09:05]: đã cầu hôn C Bị từ chối."]);
  });
});
describe("the wedding hall", () => {
  it("knows the own booking of both partners", () => {
    const rows = [{ cid: 1, cname: "A", pid: 2, pname: "B", line: 0, date: 5, flag: 1 }];
    expect(hallsOf(rows, "2")[0]).toEqual({ host: "1", couple: "A, B", line: 0, at: 5, invited: true, isOwn: true });
    expect(hallsOf(rows, "3")[0]?.isOwn).toBe(false);
  });
  it("starts a quarter of an hour from now", () => expect(soonest(0).getTime()).toBe(900_000));
  it("tells the channel as players see it", () => {
    expect(newsOf({ t: 118, n: "A", l: 0, h: 0, m: 20 })).toBe("A đã đặt trước lễ đường hôn lễ, lễ đường sẽ mở cửa sau 20 phút ở kênh 1");
    expect(newsOf({ t: 1 })).toBeUndefined();
  });
  it("asks the bride about her husband", () => expect(vow("B", "A", false)).toContain("tiếp nhận A làm người chồng"));
});
