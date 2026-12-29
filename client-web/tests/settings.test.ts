import { describe, expect, test } from "vitest";
import { AutoAnswers, UNCHOSEN } from "../src/game/autoAnswer.ts";
import { keepAccount, takeAccount } from "../src/game/comeBack.ts";
import { dotsOf } from "../src/game/options.ts";
import { Camera } from "../src/world/camera.ts";

const store = (): Pick<Storage, "getItem" | "setItem" | "removeItem"> => {
  const kept = new Map<string, string>();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value), removeItem: (key) => void kept.delete(key) };
};

describe("answers while away", () => {
  test("nobody is answered while the box is off", () => {
    expect(new AutoAnswers().answerFor("7", 0)).toBeUndefined();
  });
  test("the same person hears the chosen words once in a minute", () => {
    const answers = new AutoAnswers();
    answers.isOn = true;
    expect(answers.answerFor("7", 0)).toBe(UNCHOSEN);
    answers.chosen = 2;
    expect(answers.answerFor("7", 59_999)).toBeUndefined();
    expect(answers.answerFor("8", 59_999)).toBe("Đi ăn rồi, lát gặp nhé!");
    expect(answers.answerFor("7", 60_000)).toBe("Đi ăn rồi, lát gặp nhé!");
  });
  test("takes two more words of at most 30 letters and gives only those up again", () => {
    const answers = new AutoAnswers();
    expect(answers.drop()).toBe("Vui lòng chọn thông tin cần xóa!");
    expect(answers.add("")).toBe("Vui lòng điền thông tin!");
    expect(answers.add("a".repeat(31))).toContain("quá dài");
    expect([answers.add("một"), answers.add("hai")]).toEqual([undefined, undefined]);
    expect(answers.add("ba")).toContain("tối đa 5 tin");
    answers.chosen = 0;
    expect(answers.drop()).toBe("Không thể xóa thông tin mặc định!");
    answers.chosen = 3;
    expect(answers.drop()).toBeUndefined();
    expect([answers.all.length, answers.chosen]).toEqual([4, undefined]);
  });
});

describe("back to the choice of characters", () => {
  const account = { user: "phan", proof: "abc" };
  test("the account can be taken once", () => {
    const kept = store();
    keepAccount(account, kept, 0);
    expect(takeAccount(kept, 1000)).toEqual(account);
    expect(takeAccount(kept, 1000)).toBeUndefined();
  });
  test("an old account is thrown away", () => {
    const kept = store();
    keepAccount(account, kept, 0);
    expect(takeAccount(kept, 31_000)).toBeUndefined();
    expect(kept.getItem("vudl.comeBack")).toBeNull();
  });
});

describe("the view of the map", () => {
  const view = [1000, 600] as const;
  test("stays on the player when the player stands in the middle", () => {
    const camera = new Camera();
    camera.follow({ x: 0, y: 0, walking: false }, true, view, 0.1);
    expect(camera.follow({ x: 80, y: 30, walking: true }, true, view, 0.1)).toEqual([80, 30]);
  });
  test("waits during a walk, never loses the player and glides after at the end", () => {
    const camera = new Camera();
    camera.follow({ x: 0, y: 0, walking: false }, false, view, 0.1);
    expect(camera.follow({ x: 200, y: 0, walking: true }, false, view, 0.1)).toEqual([0, 0]);
    expect(camera.follow({ x: 450, y: 0, walking: true }, false, view, 0.1)).toEqual([100, 0]);
    const [x] = camera.follow({ x: 450, y: 0, walking: false }, false, view, 0.1);
    expect(x).toBeGreaterThan(100);
    expect(x).toBeLessThan(450);
  });
  test("a jump to another place takes the view along at once", () => {
    const camera = new Camera();
    camera.follow({ x: 0, y: 0, walking: false }, false, view, 0.1);
    expect(camera.follow({ x: 5000, y: 0, walking: false }, false, view, 0.1)).toEqual([5000, 0]);
  });
});

test("a lower picture quality draws fewer dots", () => {
  expect([dotsOf("HIGH", 3), dotsOf("MEDIUM", 2), dotsOf("LOW", 2)]).toEqual([2, 1.25, 0.75]);
});
