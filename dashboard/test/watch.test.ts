import assert from "node:assert/strict"
import { test } from "node:test"

import {
    describeEvidence,
    duration,
    isAddressStart,
    mailProblem,
    type MailRule,
    mailState,
    parsePage,
    parseRule,
} from "../src/lib/watch.ts"

const RULE: MailRule = {
    kind: "bot",
    is_enabled: true,
    subject: "Nhắc nhở",
    body: "Chào {ten}",
    record_until: "2027-01-02T00:00:00Z",
}

test("mails wait for the end of the first week", () => {
    const at = (day: string) => new Date(`${day}T00:00:00Z`)
    assert.match(mailState({ ...RULE, is_enabled: false }, at("2027-02-01")), /tắt/)
    assert.match(mailState({ ...RULE, record_until: null }, at("2027-02-01")), /tuần đầu/)
    assert.match(mailState(RULE, at("2027-01-01")), /bắt đầu gửi từ 2\/1\/2027/)
    assert.match(mailState(RULE, at("2027-01-03")), /Đang gửi/)
})

test("a mail may name the player and nothing else in braces", () => {
    assert.equal(mailProblem(RULE), null)
    for (const broken of [
        { subject: "" },
        { body: " " },
        { body: "IP {ip}" },
        { body: "<b>x</b>" },
        { subject: "{ten}" },
        { subject: "a".repeat(51) },
        { body: "a".repeat(451) },
    ]) {
        assert.ok(mailProblem({ ...RULE, ...broken }), JSON.stringify(broken))
    }
})

test("a rule needs an address, a kind, whole hours and a reason", () => {
    const good = { address: " 203.0.113.7 ", kind: "block", hours: 24, reason: " x " }
    assert.deepEqual(parseRule(good), {
        address: "203.0.113.7",
        kind: "block",
        hours: 24,
        reason: "x",
    })
    assert.equal(parseRule({ ...good, kind: "pass", hours: null })?.hours, null)
    for (const broken of [
        { reason: " " },
        { hours: 1.5 },
        { hours: "24" },
        { kind: "ban" },
        { address: 7 },
    ]) {
        assert.equal(parseRule({ ...good, ...broken }), null)
    }
    assert.equal(parseRule(null), null)
})

test("evidence reads as sentences", () => {
    assert.deepEqual(describeEvidence("shared_address", { count: 6, hours: 24 }), [
        "6 tài khoản đăng nhập trong 24 giờ",
    ])
    const lines = describeEvidence("bot", {
        online_minutes: 95,
        steady_minutes: 20,
        method: "clickNpc",
        pause_ms: 1500,
        steady_share: 0.98,
        crew_minutes: 0,
    })
    assert.equal(lines.length, 2)
    assert.match(lines[0], /20 phút: lệnh clickNpc, cách nhau 1,5 giây, 98%/)
    assert.equal(lines[1], "Chơi liên tục 1 giờ 35 phút")
})

test("small readers", () => {
    assert.equal(duration(0), "0 phút")
    assert.equal(duration(120), "2 giờ")
    assert.ok(isAddressStart("203.0") && isAddressStart("2001:db8::"))
    assert.ok(!isAddressStart("a'; drop"))
    assert.deepEqual([null, "3", "-1", "x"].map(parsePage), [0, 3, 0, 0])
})
