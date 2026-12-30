"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { Field, Problem, SELECT_CLASS } from "@/components/donate/form-parts"
import { ChangeHistory } from "@/components/game-data/change-history"
import { SaveBar } from "@/components/game-data/save-bar"
import { ThingSearch } from "@/components/game-data/thing-search"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { DataChange } from "@/lib/bag-contents"
import {
    PLAN_TABLES,
    PLAN_TYPES,
    planChanges,
    type PlanRow,
    planProblem,
} from "@/lib/plan-rows"
import { fetchAPI } from "@/services/api"

import { PlanRows } from "./plan-rows"

type Plan = {
    code: string
    type: number
    rows: PlanRow[]
    names: Record<string, string>
    changes: DataChange[]
    version: number
    origin: number
}

export function PlanEditor({ id }: { id: number }) {
    const queryClient = useQueryClient()
    const [draft, setDraft] = useState<PlanRow[] | null>(null)
    const [picked, setPicked] = useState<Record<string, string>>({})
    const [table, setTable] = useState(29)
    const [reason, setReason] = useState("")
    const address = DASHBOARD_API_ENDPOINTS.giftPlan(id)
    const { data, error, isLoading } = useQuery({
        queryKey: ["gift-plan", id],
        queryFn: () => fetchAPI<Plan>(address),
    })

    function refresh() {
        setDraft(null)
        setReason("")
        void queryClient.invalidateQueries({ queryKey: ["gift-plan", id] })
        void queryClient.invalidateQueries({ queryKey: ["gift-plans"] })
    }
    const save = useMutation({
        mutationFn: (rows: PlanRow[]) =>
            fetchAPI(address, {
                method: "PUT",
                body: JSON.stringify({ rows, version: data?.version, reason }),
            }),
        onSuccess: refresh,
    })

    if (isLoading) return <p role="status">Đang tải…</p>
    if (!data) return <Problem error={error} />

    const kind = PLAN_TYPES.find(one => one.type === data.type)
    const names = { ...data.names, ...picked }
    const nameOf = (row: PlanRow) =>
        names[`${row.table}:${row.item}`] ?? `mã ${row.item}`
    const rows = draft ?? data.rows
    const problem = draft ? planProblem(draft) : null

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <Link
                    className="text-sm underline-offset-4 hover:underline"
                    href="/dashboard/gifts"
                >
                    Trang quà
                </Link>
                <h2 className="text-xl font-semibold">
                    {kind?.title}, mã {data.code}
                </h2>
                <p className="max-w-prose">{kind?.note}</p>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Các món trong mã này</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                    <PlanRows rows={rows} nameOf={nameOf} onChange={setDraft} />
                    <div className="flex flex-wrap items-start gap-4">
                        <div className="w-40">
                            <Field id="plan-table" label="Loại món thêm">
                                <select
                                    id="plan-table"
                                    className={SELECT_CLASS}
                                    value={table}
                                    onChange={event =>
                                        setTable(Number(event.target.value))
                                    }
                                >
                                    {Object.entries(PLAN_TABLES).map(
                                        ([value, label]) => (
                                            <option key={value} value={value}>
                                                {label}
                                            </option>
                                        )
                                    )}
                                </select>
                            </Field>
                        </div>
                        <div className="min-w-64 flex-1">
                            <ThingSearch
                                label="Thêm món"
                                params={{ table: String(table) }}
                                verb="Thêm"
                                onPick={thing => {
                                    setPicked({
                                        ...picked,
                                        [`${table}:${thing.id}`]: thing.name,
                                    })
                                    setDraft([
                                        ...rows,
                                        {
                                            id: null,
                                            table,
                                            item: thing.id,
                                            count: 1,
                                            rate: 1,
                                            quality: 0,
                                            bound: 1,
                                        },
                                    ])
                                }}
                            />
                        </div>
                    </div>
                    {problem ? (
                        <p role="alert" className="text-destructive">
                            {problem}
                        </p>
                    ) : null}
                    <SaveBar
                        id="plan-reason"
                        reason={reason}
                        isChanged={draft !== null}
                        canSave={!problem}
                        isBusy={save.isPending}
                        onReason={setReason}
                        onSave={() => save.mutate(rows)}
                        onDiscard={() => setDraft(null)}
                    />
                    <Problem error={save.error} />
                </CardContent>
            </Card>
            <ChangeHistory
                changes={data.changes}
                version={data.version}
                origin={data.origin}
                onDone={refresh}
                describe={change =>
                    planChanges(
                        change.before as PlanRow[],
                        change.after as PlanRow[],
                        nameOf
                    ).map((line, at) => <p key={at}>{line}</p>)
                }
            />
        </div>
    )
}
