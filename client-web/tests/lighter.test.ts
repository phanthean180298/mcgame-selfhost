import { expect, test } from "vitest";
import { isExact, lighter } from "../tools/pack/lighter.ts";

const picture = (kind: string): Buffer => Buffer.concat([Buffer.from("RIFF0000WEBP", "latin1"), Buffer.from(kind, "latin1"), Buffer.alloc(80)]);
test("only pictures without loss are packed again", () => {
  expect(isExact(picture("VP8L"))).toBe(true);
  expect(isExact(picture("VP8 "))).toBe(false);
  const lossy = picture("VP8 ");
  expect(lighter(lossy)).toBe(lossy);
});
