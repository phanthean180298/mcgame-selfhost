import assert from "node:assert/strict"
import test from "node:test"

import { getPlayerActionRule } from "../src/lib/admin/policy.ts"
import { buildMailRequest, EMPTY_MAIL } from "../src/lib/system-mail.ts"

const valid = { ...EMPTY_MAIL, subject: "Quà", recipients: "3, 4\n3" }

test("builds one request with unique recipients", () => {
    const built = buildMailRequest({ ...valid, money: "50" }, "ref")
    assert.ok("request" in built)
    assert.deepEqual(built.request.characterIds, [3, 4])
    assert.equal(built.request.money, 50)
    assert.equal(built.request.reference, "ref")
})

test("sends no recipient list when the mail goes to everyone", () => {
    const built = buildMailRequest({ ...valid, audience: "all" }, "ref")
    assert.ok("request" in built)
    assert.deepEqual(built.request.characterIds, [])
})

test("refuses amounts and recipients that are not valid", () => {
    for (const change of [
        { money: "-1" },
        { money: "1.5" },
        { gold: "1000001" },
        { recipients: "" },
        { recipients: "3 or 1=1" },
        { recipients: "0" },
        { subject: " " },
        { subject: "x".repeat(51) },
        { text: "x".repeat(501) },
        { itemId: "7", count: "0" },
    ]) {
        const built = buildMailRequest({ ...valid, ...change }, "ref")
        assert.ok("problem" in built, JSON.stringify(change))
    }
})

test("support staff can mute and answer, viewers cannot", () => {
    assert.equal(getPlayerActionRule("answer_support")?.role, "support")
    assert.deepEqual(getPlayerActionRule("mute_chat"), {
        role: "support",
        needsReason: true,
    })
})

test("system mail needs an operator and a reason", () => {
    assert.deepEqual(getPlayerActionRule("send_mail"), {
        role: "operator",
        needsReason: true,
    })
})
