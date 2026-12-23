import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

/** The browser and the server reach Supabase at different hosts; the cookie name must not follow. */
for (const file of ["client", "server", "middleware"]) {
    test(`supabase ${file} client uses the shared auth cookie name`, () => {
        const source = readFileSync(
            new URL(`../src/lib/supabase/${file}.ts`, import.meta.url),
            "utf8"
        )
        assert.match(source, /cookieOptions: AUTH_COOKIE_OPTIONS/)
    })
}
