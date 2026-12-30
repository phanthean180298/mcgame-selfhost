import assert from "node:assert/strict"
import test from "node:test"

import { getPlayerActionRule } from "../src/lib/admin/policy.ts"
import {
    buildMailRequests,
    EMPTY_MAIL,
    type MailForm,
    mailProblem,
} from "../src/lib/system-mail.ts"

const PERSON = { id: 3, name: "An" }
const GIFT = { table: 29, id: 719, name: "Loa", count: 2 } as const
const valid: MailForm = { ...EMPTY_MAIL, subject: "Quà", recipients: [PERSON] }

test("a gift of two things is two mails of one batch, money only in the first", () => {
    const form: MailForm = {
        ...valid,
        money: 50,
        gifts: [GIFT, { ...GIFT, table: 19, id: 7 }],
    }
    const requests = buildMailRequests(form, "ref")
    assert.deepEqual(
        requests.map(one => [one.reference, one.money, one.itemId]),
        [
            ["ref#1", 50, 719],
            ["ref#2", 0, 7],
        ]
    )
    assert.equal(requests[1].templateTableId, 19)
    assert.deepEqual(requests, buildMailRequests(form, "ref"))
})

test("a mail without things is one request, and a person counts once", () => {
    const requests = buildMailRequests(
        { ...valid, recipients: [PERSON, PERSON] },
        "ref"
    )
    assert.equal(requests.length, 1)
    assert.deepEqual(requests[0].characterIds, [3])
    assert.equal(requests[0].itemId, 0)
})

test("sends no recipient list when the mail goes to everyone", () => {
    const [request] = buildMailRequests({ ...valid, audience: "all" }, "ref")
    assert.deepEqual(request.characterIds, [])
})

test("refuses amounts and recipients that are not valid", () => {
    const wrong: Partial<MailForm>[] = [
        { money: -1 },
        { money: 1.5 },
        { gold: 1_000_001 },
        { recipients: [] },
        { subject: " " },
        { subject: "x".repeat(51) },
        { text: "x".repeat(501) },
        { gifts: [{ ...GIFT, count: 0 }] },
        { gifts: [{ ...GIFT, count: Number.NaN }] },
        { gifts: Array.from({ length: 21 }, () => GIFT) },
    ]
    for (const change of wrong) {
        assert.ok(mailProblem({ ...valid, ...change }), JSON.stringify(change))
    }
    assert.equal(mailProblem(valid), null)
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
