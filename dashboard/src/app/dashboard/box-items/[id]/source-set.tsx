"use client"

import { Button } from "@/components/ui/button"
import type { BagRow } from "@/lib/bag-contents"
import { bagRowsOf, missingFrom } from "@/lib/gift-sets"
import { GIFT_SETS } from "@/lib/gift-sets-data"

/** What a web page says this bag holds. It fills the form only; nothing changes until somebody saves. */
export function SourceSet({
    bag,
    onFill,
}: {
    bag: number
    onFill: (rows: BagRow[], names: Record<string, string>) => void
}) {
    const set = GIFT_SETS.find(one => one.bag === bag)
    if (!set) return null
    const found = bagRowsOf(set)
    const missing = missingFrom(set)

    function handleFill() {
        onFill(
            found.map(({ row }) => row),
            Object.fromEntries(
                found.map(({ row, name }) => [
                    `${row.type}:${row.award_id}`,
                    name,
                ])
            )
        )
    }

    return (
        <section className="space-y-2 border-y py-4">
            <h3 className="font-semibold">Ruột túi theo trang của game gốc</h3>
            <p className="max-w-prose">
                {found
                    .map(({ row, name }) => `${name} x${row.count}`)
                    .join(", ")}
                .
            </p>
            {missing.length > 0 ? (
                <p className="max-w-prose text-sm">
                    Không có trong dữ liệu game nên không điền được:{" "}
                    {missing.map(reward => reward.name).join(", ")}.
                </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
                <Button type="button" variant="outline" onClick={handleFill}>
                    Điền vào bảng, chưa lưu
                </Button>
                <a
                    className="text-sm underline underline-offset-4"
                    href={set.source}
                    target="_blank"
                    rel="noreferrer"
                >
                    Trang nguồn
                </a>
            </div>
        </section>
    )
}
