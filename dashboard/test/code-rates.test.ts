import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

import { CODE_RATES } from "../src/lib/code-rates.ts"

const repo = join(dirname(fileURLToPath(import.meta.url)), "../..")
const squeeze = (text: string) => text.replace(/\s+/g, " ")

for (const group of CODE_RATES) {
    test(`rates of ${group.file} (${group.title}) are those of the code`, () => {
        const code = squeeze(readFileSync(join(repo, group.file), "utf8"))
        for (const { name, snippet } of group.rates) {
            assert.ok(code.includes(squeeze(snippet)), `${name}: ${snippet}`)
        }
    })
}
