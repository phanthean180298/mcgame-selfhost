"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { Field, Problem } from "@/components/donate/form-parts"
import { ChangeHistory } from "@/components/game-data/change-history"
import { type ItemUsage, UsageList } from "@/components/game-data/usage-list"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    type BagRow,
    BAG_SOURCE_LABELS,
    type DataChange,
    DRAW_LABELS,
    drawKind,
    tryBag,
} from "@/lib/bag-contents"
import { boxItemAwardFallbackName } from "@/lib/box-item-awards"
import { fetchAPI } from "@/services/api"

import { AwardSearch } from "./award-search"
import { BagRows } from "./bag-rows"
import { SourceSet } from "./source-set"

type Bag = {
    item: { id: number; name: string; description: string | null }
    rows: BagRow[]
    usage: ItemUsage
    names: Record<string, string>
    changes: DataChange[]
    version: number
    origin: number
}

const TRIES = 10_000
const nameKey = (row: BagRow) => `${row.type}:${row.award_id}`

export function BagEditor({ itemId }: { itemId: number }) {
    const queryClient = useQueryClient()
    const [draft, setDraft] = useState<BagRow[] | null>(null)
    const [added, setAdded] = useState<Record<string, string>>({})
    const [hits, setHits] = useState<number[] | null>(null)
    const [reason, setReason] = useState("")
    const { data, error, isLoading } = useQuery({
        queryKey: ["bag", itemId],
        queryFn: () =>
            fetchAPI<Bag>(
                `${DASHBOARD_API_ENDPOINTS.boxItemAwards}?itemId=${itemId}`
            ),
    })

    function edit(rows: BagRow[] | null) {
        setDraft(rows)
        setHits(null)
    }
    function refresh() {
        edit(null)
        setReason("")
        void queryClient.invalidateQueries({ queryKey: ["bag", itemId] })
        void queryClient.invalidateQueries({ queryKey: ["bags"] })
    }
    const save = useMutation({
        mutationFn: (rows: BagRow[]) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.boxItemAwards, {
                method: "PUT",
                body: JSON.stringify({
                    itemId,
                    rows,
                    version: data?.version,
                    reason,
                }),
            }),
        onSuccess: refresh,
    })

    if (isLoading) return <p role="status">Đang tải…</p>
    if (!data) return <Problem error={error} />

    const names = { ...data.names, ...added }
    const nameOf = (row: BagRow) =>
        names[nameKey(row)] ?? boxItemAwardFallbackName(row.type, row.award_id)
    const rows = draft ?? data.rows
    const { rule } = data.usage
    const source = rule ? "rule" : data.rows.length > 0 ? "table" : "empty"
    const describe = (list: unknown) =>
        (list as BagRow[])
            .map(
                row =>
                    `${nameOf(row)} x${row.count}${drawKind(row) === "sure" ? "" : ` (${DRAW_LABELS[drawKind(row)].toLowerCase()}${drawKind(row) === "draw" ? `, trọng số ${row.rate}` : ""})`}`
            )
            .join(", ") || "không có gì"

    function handleSave() {
        const isEmptying = rows.length === 0
        const question =
            "Túi sẽ không còn ruột và người chơi không mở được nữa. Lưu?"
        if (!isEmptying || window.confirm(question)) save.mutate(rows)
    }

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <Link
                    className="text-sm underline-offset-4 hover:underline"
                    href="/dashboard/box-items"
                >
                    Tất cả túi quà
                </Link>
                <h2 className="text-xl font-semibold">
                    {data.item.name}{" "}
                    <span className="font-normal text-muted-foreground tabular-nums">
                        {data.item.id}
                    </span>
                </h2>
                <p className="max-w-prose whitespace-pre-line">
                    {data.item.description || "Không có mô tả."}
                </p>
                <p className="font-medium">
                    {BAG_SOURCE_LABELS[source]}
                    {rule ? `: ${rule}` : ""}
                </p>
                <UsageList usage={data.usage} />
            </div>

            {rule ? null : (
                <Card>
                    <CardHeader>
                        <CardTitle>Ruột túi</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        <p className="max-w-prose text-sm text-muted-foreground">
                            Mỗi lần mở, máy chủ đưa mọi dòng Luôn có và rút
                            đúng 1 dòng trong các dòng Rút 1 món. Đồ ra khóa
                            hay không theo túi. Cột Khả năng tính đúng cách máy
                            chủ rút, nên không bằng trọng số chia cho tổng.
                        </p>
                        <SourceSet
                            bag={itemId}
                            onFill={(filled, found) => {
                                setAdded({ ...added, ...found })
                                edit(filled)
                            }}
                        />
                        {rows.length > 0 ? (
                            <BagRows
                                rows={rows}
                                nameOf={nameOf}
                                hits={hits}
                                tries={TRIES}
                                onChange={edit}
                            />
                        ) : (
                            <p>Túi chưa có ruột.</p>
                        )}
                        <AwardSearch
                            onAdd={(row, name) => {
                                setAdded({ ...added, [nameKey(row)]: name })
                                edit([...rows, row])
                            }}
                        />
                        <div className="flex flex-wrap items-end gap-3">
                            <div className="min-w-64 flex-1">
                                <Field id="bag-reason" label="Lý do sửa">
                                    <Input
                                        id="bag-reason"
                                        maxLength={300}
                                        value={reason}
                                        onChange={event =>
                                            setReason(event.target.value)
                                        }
                                    />
                                </Field>
                            </div>
                            <Button
                                type="button"
                                disabled={!draft || save.isPending}
                                onClick={handleSave}
                            >
                                Lưu ruột túi
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={!draft}
                                onClick={() => edit(null)}
                            >
                                Bỏ phần đang sửa
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={rows.length === 0}
                                onClick={() => setHits(tryBag(rows, TRIES))}
                            >
                                Mở thử 10.000 lần
                            </Button>
                        </div>
                        <Problem error={save.error} />
                    </CardContent>
                </Card>
            )}

            <ChangeHistory
                changes={data.changes}
                version={data.version}
                origin={data.origin}
                onDone={refresh}
                describe={change => (
                    <>
                        <p>Trước: {describe(change.before)}</p>
                        <p>Sau: {describe(change.after)}</p>
                    </>
                )}
            />
        </div>
    )
}
