import assert from "node:assert/strict"
import test from "node:test"

import { canEnterInClient } from "../src/lib/gift-code-format.ts"

test("accepts only codes the game client sends", () => {
    for (const code of ["GIFT2026", "N1", "OPEN-1", "XYZ123456"]) {
        assert.equal(canEnterInClient(code), true, code)
    }
    for (const code of ["TET2026", "gift2026", "XYZ12345", "", "MCG-ABCDEFGH"]) {
        assert.equal(canEnterInClient(code), false, code)
    }
})
