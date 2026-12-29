import { expect, test } from "vitest";
import { alertButton } from "../src/game/alerts.ts";

test("words of the original's Alert open a box, whatever mark stands at their end", () => {
  expect(alertButton("Chọn 1 Tinh Cung")).toBe("OK");
  expect(alertButton("Chọn 1 Tinh Cung.")).toBe("OK");
  expect(alertButton("Ma Tâm không đủ.")).toBe("Có");
});

test("a number or a name inside the words does not matter", () => {
  expect(alertButton("Vui lòng chuyển sang kênh 3")).toBe("OK");
  expect(alertButton("Vui lòng chuyển sang kênh ")).toBeUndefined();
  expect(alertButton("Không thể triệu hồi pet có cấp độ cao hơn cấp độ nhân vật 5 cấp!")).toBe("OK");
});

test("notices of the original and our own words stay notices", () => {
  expect(alertButton("Bạc của bạn không đủ")).toBeUndefined();
  expect(alertButton("Vui lòng khóa giao dịch!")).toBeUndefined();
  expect(alertButton("")).toBeUndefined();
});
