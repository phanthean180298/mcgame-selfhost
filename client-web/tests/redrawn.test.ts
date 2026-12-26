import { expect, test } from "vitest";
import { compact } from "../tools/pack/redrawn.ts";

test("a layout keeps its numbers to a thousandth and loses its line breaks", () => {
  const layout = JSON.stringify({ rate: 24, parts: { "0-0": [0, 1] }, frames: [[[0, 0.6666666666666666, 0, 0, 0.6666666666666666, -92, 46.666666666666664, 1]]] }, null, 1);
  expect(compact(layout)).toBe('{"rate":24,"parts":{"0-0":[0,1]},"frames":[[[0,0.667,0,0,0.667,-92,46.667,1]]]}');
});
