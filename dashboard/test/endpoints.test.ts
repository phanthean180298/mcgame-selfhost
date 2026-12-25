import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

import { NAV_GROUPS } from "../src/constants/navigation.ts"
import {
    ADMIN_SERVER_ENDPOINTS,
    DASHBOARD_API_ENDPOINTS,
} from "../src/lib/api/endpoints.ts"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const goServer = join(root, "../internal/infrastructure/adminhttp/server.go")

const routes = readdirSync(join(root, "src/app/api"), { recursive: true })
    .map(file => String(file).replaceAll("\\", "/"))
    .filter(file => file.endsWith("/route.ts"))
    .map(file => file.replace(/\/route\.ts$/, "").split("/"))

function matches(route: string[], path: string[]): boolean {
    const last = route.at(-1) ?? ""
    if (last.startsWith("[...")) {
        return (
            path.length >= route.length &&
            matches(route.slice(0, -1), path.slice(0, route.length - 1))
        )
    }
    return (
        route.length === path.length &&
        route.every((part, at) => part.startsWith("[") || part === path[at])
    )
}

function hasRoute(endpoint: string): boolean {
    const path = endpoint.split("?")[0].split("/").filter(Boolean)
    return routes.some(route => matches(route, path))
}

for (const [name, endpoint] of Object.entries(DASHBOARD_API_ENDPOINTS)) {
    test(`endpoint ${name} has a route`, () => {
        const path =
            typeof endpoint === "function"
                ? (endpoint as (...args: string[]) => string)("1", "1")
                : endpoint
        assert.ok(hasRoute(path), `${path} has no route.ts`)
    })
}

test("the check notices an address without a route", () => {
    assert.equal(hasRoute("/no-such-page"), false)
    assert.equal(hasRoute("/players/1/ban"), false)
})

test("the game server answers every admin address", () => {
    const source = readFileSync(goServer, "utf8")
    for (const path of Object.values(ADMIN_SERVER_ENDPOINTS)) {
        assert.ok(source.includes(`HandleFunc("${path}"`), `${path} is unknown`)
    }
})

test("every menu entry opens a page, once", () => {
    const hrefs = NAV_GROUPS.flatMap(group => group.items).map(
        item => item.href
    )
    assert.equal(new Set(hrefs).size, hrefs.length)
    for (const href of hrefs) {
        assert.ok(existsSync(join(root, "src/app", href, "page.tsx")), href)
    }
})
