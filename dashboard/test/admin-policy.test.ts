import assert from "node:assert/strict"
import { test } from "node:test"

import {
    ADMIN_ROLES,
    createRateLimiter,
    getPlayerActionRule,
    hasRole,
    isSameOriginRequest,
    isTwoStepOff,
    normalizeReason,
    parseAdminRole,
    roleRequiresMfa,
    // @ts-expect-error Node resolves the .ts extension; tsc is not set up for it
} from "../src/lib/admin/policy.ts"

test("roles are ordered viewer, support, operator, owner", () => {
    ADMIN_ROLES.forEach((actual: string, i: number) =>
        ADMIN_ROLES.forEach((required: string, j: number) =>
            assert.equal(hasRole(actual as never, required as never), i >= j)
        )
    )
})

test("an unknown role is not a role", () => {
    for (const value of ["admin", "", null, undefined, 3, "OWNER"]) {
        assert.equal(parseAdminRole(value), null)
    }
})

test("only operator and owner need two-step verification", () => {
    assert.deepEqual(ADMIN_ROLES.filter(roleRequiresMfa), ["operator", "owner"])
})

test("two-step sign-in can only be turned off on a development stack", () => {
    assert.equal(isTwoStepOff("off", "development"), true)
    for (const [setting, environment] of [
        [undefined, "development"],
        ["on", "development"],
        ["off", "production"],
        ["off", undefined],
    ]) {
        assert.equal(isTwoStepOff(setting, environment), false)
    }
})

test("dangerous actions need a reason and the right role", () => {
    assert.deepEqual(getPlayerActionRule("restore_snapshot"), {
        role: "owner",
        needsReason: true,
    })
    assert.deepEqual(getPlayerActionRule("set_gm_level"), {
        role: "owner",
        needsReason: true,
    })
    for (const action of ["send_item", "set_currency"]) {
        assert.equal(getPlayerActionRule(action)?.needsReason, true)
        assert.equal(getPlayerActionRule(action)?.role, "operator")
    }
})

test("an unlisted action has no rule", () => {
    for (const action of ["drop_table", "constructor", "__proto__", 1, null]) {
        assert.equal(getPlayerActionRule(action), null)
    }
})

test("a reason is trimmed and has length limits", () => {
    assert.equal(normalizeReason("  refund #12  "), "refund #12")
    assert.equal(normalizeReason("    a    "), null)
    assert.equal(normalizeReason("x".repeat(501)), null)
    assert.equal(normalizeReason({}), null)
})

test("a write must come from the same origin", () => {
    const check = (init: Record<string, string>) =>
        isSameOriginRequest(new Headers(init))
    assert.equal(check({ "sec-fetch-site": "same-origin" }), true)
    assert.equal(check({ "sec-fetch-site": "cross-site" }), false)
    assert.equal(check({ origin: "http://a:3000", host: "a:3000" }), true)
    assert.equal(check({ origin: "http://evil", host: "a:3000" }), false)
    assert.equal(check({ origin: "null", host: "a:3000" }), false)
    assert.equal(check({ host: "a:3000" }), false)
})

test("the rate limiter refuses past the limit, then resets", () => {
    const allow = createRateLimiter(2, 1000)
    assert.deepEqual(
        [allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 2)],
        [true, true, false, true]
    )
    assert.equal(allow("a", 1000), true)
})
