"use client"

import { type FormEvent, useState } from "react"
import Link from "next/link"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import {
    Field,
    formatNumber,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import { type Thing, ThingSearch } from "@/components/game-data/thing-search"
import { Pager } from "@/components/pager"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { PLAN_TYPES } from "@/lib/plan-rows"
import { PAGE_SIZE } from "@/lib/watch"
import { fetchAPI } from "@/services/api"

type PlanCode = {
    record: number
    code: string
    rows: number
    total_rate: number
    names: string | null
    total: number
}

export function PlanList() {
    const [type, setType] = useState<number>(PLAN_TYPES[0].type)
    const [search, setSearch] = useState("")
    const [item, setItem] = useState<Thing | null>(null)
    const [page, setPage] = useState(0)
    const params = new URLSearchParams({
        type: String(type),
        search,
        item: String(item?.id ?? ""),
        page: String(page),
    }).toString()
    const list = useQuery({
        queryKey: ["gift-plans", params],
        queryFn: () =>
            fetchAPI<{ rows: PlanCode[] }>(
                `${DASHBOARD_API_ENDPOINTS.giftPlans}?${params}`
            ),
        placeholderData: keepPreviousData,
    })
    const rows = list.data?.rows ?? []
    const total = rows[0]?.total ?? 0

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        setSearch(String(form.get("code") ?? "").trim())
        setPage(0)
    }

    return (
        <div className="space-y-5">
            <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={handleSubmit}
            >
                <div className="w-80 max-w-full">
                    <Field id="plan-type" label="Nhóm">
                        <select
                            id="plan-type"
                            className={SELECT_CLASS}
                            value={type}
                            onChange={event => {
                                setType(Number(event.target.value))
                                setPage(0)
                            }}
                        >
                            {PLAN_TYPES.map(kind => (
                                <option key={kind.type} value={kind.type}>
                                    {kind.title}
                                </option>
                            ))}
                        </select>
                    </Field>
                </div>
                <div className="w-44">
                    <Field id="plan-code" label="Mã bắt đầu bằng">
                        <Input id="plan-code" name="code" placeholder="3-1450" />
                    </Field>
                </div>
                <Button type="submit" variant="outline">
                    Tìm mã
                </Button>
            </form>
            <p className="max-w-prose text-sm text-muted-foreground">
                {PLAN_TYPES.find(kind => kind.type === type)?.note}
            </p>
            {item ? (
                <p className="flex flex-wrap items-center gap-3">
                    Chỉ các mã có {item.name}.
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setItem(null)
                            setPage(0)
                        }}
                    >
                        Bỏ lọc
                    </Button>
                </p>
            ) : (
                <ThingSearch
                    label="Lọc theo vật phẩm bên trong"
                    params={{ table: "29" }}
                    verb="Lọc"
                    onPick={thing => {
                        setItem(thing)
                        setPage(0)
                    }}
                />
            )}
            <Problem error={list.error} />
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.isSuccess && rows.length === 0 ? (
                <p>Không có mã nào khớp.</p>
            ) : null}
            {rows.length > 0 ? (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Mã</TableHead>
                            <TableHead className="text-right">Số dòng</TableHead>
                            <TableHead className="text-right">
                                Tổng tỉ lệ
                            </TableHead>
                            <TableHead>Vài món đầu</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map(row => (
                            <TableRow key={row.record}>
                                <TableCell>
                                    <Link
                                        className="font-medium underline underline-offset-4"
                                        href={`/dashboard/gifts/plan/${row.record}`}
                                    >
                                        {row.code}
                                    </Link>
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {row.rows}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {formatNumber(row.total_rate)}
                                </TableCell>
                                <TableCell className="text-muted-foreground">
                                    {row.names ?? "Pet hoặc trang bị"}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            ) : null}
            <Pager
                page={page}
                size={PAGE_SIZE}
                total={total}
                onChange={setPage}
            />
        </div>
    )
}
