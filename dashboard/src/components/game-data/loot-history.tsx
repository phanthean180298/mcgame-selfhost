"use client"

import { ChangeHistory } from "@/components/game-data/change-history"
import type { DataChange } from "@/lib/bag-contents"
import { boxItemAwardFallbackName } from "@/lib/box-item-awards"
import { lootDiff, lootRowText, type LootStateRow } from "@/lib/loot-changes"

/** The last changes of a drop list, each as the rows that went out and came in. */
export function LootHistory({
    changes,
    version,
    origin,
    names,
    onDone,
}: {
    changes: DataChange[]
    version: number
    origin: number
    names: Record<string, string>
    onDone: () => void
}) {
    const text = (row: LootStateRow) =>
        lootRowText(
            row,
            names[`${row.type}:${row.item_id}`] ??
                boxItemAwardFallbackName(row.type, row.item_id)
        )
    function describe(change: DataChange) {
        const { removed, added } = lootDiff(
            change.before as LootStateRow[],
            change.after as LootStateRow[]
        )
        return (
            <>
                {removed.map((row, at) => (
                    <p key={`out-${at}`}>Bỏ: {text(row)}</p>
                ))}
                {added.map((row, at) => (
                    <p key={`in-${at}`}>Thêm: {text(row)}</p>
                ))}
            </>
        )
    }
    return (
        <ChangeHistory
            changes={changes}
            version={version}
            origin={origin}
            describe={describe}
            onDone={onDone}
        />
    )
}
