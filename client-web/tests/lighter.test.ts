import { expect, test } from "vitest";
import { isExact, lighter } from "../tools/pack/lighter.ts";

const picture = (kind: string): Buffer => Buffer.concat([Buffer.from("RIFF0000WEBP", "latin1"), Buffer.from(kind, "latin1"), Buffer.alloc(80)]);
test("only pictures without loss are packed again", () => {
  expect(isExact(picture("VP8L"))).toBe(true);
  expect(isExact(picture("VP8 "))).toBe(false);
  const profile = Buffer.alloc(8 + 456);
  profile.write("ICCP", "latin1");
  profile.writeUInt32LE(456, 4);
  const withProfile = Buffer.concat([Buffer.from("RIFF0000WEBP", "latin1"), profile, Buffer.from("VP8L", "latin1"), Buffer.alloc(80)]);
  expect(isExact(withProfile)).toBe(true);
  const lossy = picture("VP8 ");
  expect(lighter(lossy)).toBe(lossy);
});
