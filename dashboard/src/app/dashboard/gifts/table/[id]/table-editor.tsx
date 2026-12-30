"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { formatNumber, Problem } from "@/components/donate/form-parts"
import { ChangeHistory } from "@/components/game-data/change-history"
import { SaveBar } from "@/components/game-data/save-bar"
import { ThingSearch } from "@/components/game-data/thing-search"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { DataChange } from "@/lib/bag-contents"
import {
    AWARD_TABLES,
    hasFixedRows,
    newRow,
    RATE_GROUP,
    type RewardField,
    type RewardRow,
    type RewardTable,
    rowChanges,
    rowsProblem,
} from "@/lib/reward-tables"
import { fetchAPI } from "@/services/api"

import { RewardRows } from "./reward-rows"

type Answer = {
    table: RewardTable
    names: Record<string, string>
    changes: DataChange[]
    version: number
}

export function RewardEditor({ id }: { id: number }) {
    const queryClient = useQueryClient()
    const [draft, setDraft] = useState<RewardRow[] | null>(null)
    const [picking, setPicking] = useState<{
        at: number
        field: RewardField
    } | null>(null)
    const [picked, setPicked] = useState<Record<string, string>>({})
    const [reason, setReason] = useState("")
    const address = DASHBOARD_API_ENDPOINTS.giftTable(id)
    const { data, error, isLoading } = useQuery({
        queryKey: ["gift-table", id],
        queryFn: () => fetchAPI<Answer>(address),
    })

    function edit(rows: RewardRow[] | null) {
        setDraft(rows)
        setPicking(null)
    }
    function refresh() {
        edit(null)
        setReason("")
        void queryClient.invalidateQueries({ queryKey: ["gift-table", id] })
        void queryClient.invalidateQueries({ queryKey: ["gift-tables"] })
    }
    const save = useMutation({
        mutationFn: (body: { rows: RewardRow[]; reason: string }) =>
            fetchAPI(address, {
                method: "PUT",
                body: JSON.stringify({ ...body, version: data?.version }),
            }),
        onSuccess: refresh,
    })

    if (isLoading) return <p role="status">Đang tải…</p>
    if (!data) return <Problem error={error} />

    const { definition, defaults, state } = data.table
    const names = { ...data.names, ...picked }
    const saved = state ?? defaults
    const rows = draft ?? saved
    const problem = draft ? rowsProblem(definition, draft) : null
    const isFixed = hasFixedRows(definition)
    const isRate = definition.group === RATE_GROUP
    const what = isRate ? "Tỉ lệ đang dùng" : "Quà đang phát"
    const textOf = (field: RewardField, value: number) => {
        if (field.kind === "number") return formatNumber(value)
        if (!value) return "không có"
        return names[`${AWARD_TABLES[field.kind]}:${value}`] ?? `mã ${value}`
    }

    function handleOrigin() {
        if (window.confirm("Đưa bảng này về đúng số gốc trong mã máy chủ?")) {
            save.mutate({ rows: defaults, reason: "Trả về bản gốc" })
        }
    }

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <Link
                    className="text-sm underline-offset-4 hover:underline"
                    href={isRate ? "/dashboard/rates" : "/dashboard/gifts"}
                >
                    {isRate ? "Tất cả tỉ lệ" : "Tất cả nguồn quà"}
                </Link>
                <h2 className="text-xl font-semibold">{definition.title}</h2>
                {definition.note ? (
                    <p className="max-w-prose whitespace-pre-line">
                        {definition.note}
                    </p>
                ) : null}
                {definition.shown ? (
                    <p className="max-w-prose font-medium">
                        {isRate
                            ? "Tỉ lệ mà người chơi thấy trong game nằm ở client. Sửa ở đây đổi tỉ lệ thật ngay lần dùng kế tiếp, còn số hiện trong game vẫn là số gốc."
                            : "Bảng quà mà người chơi thấy trong game nằm ở client. Sửa ở đây đổi quà thật nhận được, còn chữ trong game vẫn ghi quà cũ."}
                    </p>
                ) : null}
            </div>
            <Card>
                <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <CardTitle>
                            {what} ({state ? "đã sửa" : "bản gốc"})
                        </CardTitle>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!state || save.isPending}
                            onClick={handleOrigin}
                        >
                            Trả về bản gốc
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="space-y-5">
                    {picking ? (
                        <ThingSearch
                            key={`${picking.at}:${picking.field.key}`}
                            label={`${picking.field.label} mới cho ${definition.labels?.[picking.at] ?? `dòng ${picking.at + 1}`}`}
                            params={{
                                table: String(
                                    AWARD_TABLES[
                                        picking.field.kind as "item"
                                    ]
                                ),
                            }}
                            isFocused
                            onPick={thing => {
                                const { at, field } = picking
                                const table = AWARD_TABLES[field.kind as "item"]
                                setPicked({
                                    ...picked,
                                    [`${table}:${thing.id}`]: thing.name,
                                })
                                edit(
                                    rows.map((row, index) =>
                                        index === at
                                            ? { ...row, [field.key]: thing.id }
                                            : row
                                    )
                                )
                            }}
                        />
                    ) : null}
                    <RewardRows
                        definition={definition}
                        rows={rows}
                        textOf={textOf}
                        onChange={edit}
                        onPick={(at, field) => setPicking({ at, field })}
                    />
                    {problem ? (
                        <p role="alert" className="text-destructive">
                            {problem}
                        </p>
                    ) : null}
                    <SaveBar
                        id="reward-reason"
                        reason={reason}
                        isChanged={draft !== null}
                        canSave={!problem}
                        isBusy={save.isPending}
                        onReason={setReason}
                        onSave={() => save.mutate({ rows, reason })}
                        onDiscard={() => edit(null)}
                    >
                        {isFixed ? null : (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    edit([...rows, newRow(definition)])
                                }
                            >
                                Thêm dòng
                            </Button>
                        )}
                    </SaveBar>
                    <Problem error={save.error} />
                </CardContent>
            </Card>
            <ChangeHistory
                changes={data.changes}
                version={data.version}
                onDone={refresh}
                describe={change =>
                    rowChanges(
                        definition,
                        change.before as RewardRow[],
                        change.after as RewardRow[],
                        textOf
                    ).map((line, at) => <p key={at}>{line}</p>)
                }
            />
        </div>
    )
}
