import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const apiRoot = join(dirname(fileURLToPath(import.meta.url)), "../src/app/api")
const METHODS = "GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS"

const routeFiles = readdirSync(apiRoot, { recursive: true })
    .map(String)
    .filter(file => /(^|[\\/])route\.tsx?$/.test(file))
    .map(file => join(apiRoot, file))

/** Method exports not written as `export const GET = withAdmin("role", ...)`. */
function findUnguardedExports(source: string): string[] {
    const declared = [
        ...source.matchAll(
            new RegExp(
                `export\\s+(?:async\\s+)?(?:function|const|let|var)\\s+(${METHODS})\\b([^\\n]*)`,
                "g"
            )
        ),
    ]
    return declared
        .filter(
            ([, , rest]) =>
                !/^\s*=\s*withAdmin\(\s*"(viewer|support|operator|owner)"/.test(
                    rest
                )
        )
        .map(([, method]) => method)
}

test("the scan sees the API routes", () => {
    assert.ok(routeFiles.length >= 25, `found ${routeFiles.length}`)
})

for (const file of routeFiles) {
    test(`${relative(apiRoot, file)} checks the admin role`, () => {
        const source = readFileSync(file, "utf8")
        assert.deepEqual(findUnguardedExports(source), [])

        const reExport = source.match(
            /export\s*\{[^}]*\}(?:\s*from\s*"([^"]+)")?/
        )
        if (reExport) {
            const target = join(dirname(file), `${reExport[1] ?? ""}.ts`)
            assert.ok(
                routeFiles.includes(target),
                "a re-export must point at another guarded route"
            )
            return
        }
        assert.match(source, /export const \w+ = withAdmin\(/)
    })
}

test("the scan catches a route without the check", () => {
    assert.deepEqual(findUnguardedExports("export async function GET() {}"), [
        "GET",
    ])
    assert.deepEqual(findUnguardedExports("export const POST = handler"), [
        "POST",
    ])
})
