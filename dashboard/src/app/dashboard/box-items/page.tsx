"use client"

import { useDeferredValue, useMemo, useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import {
    CheckField,
    Field,
    formatNumber,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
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
import {
    BAG_SOURCE_LABELS,
    type BagSource,
    type BagSummary,
    plainText,
} from "@/lib/bag-contents"
import { fetchAPI } from "@/services/api"

const PAGE_SIZE = 50
const SOURCES: BagSource[] = ["table", "rule", "empty"]

export default function BagsPage() {
    const [search, setSearch] = useState("")
    const [source, setSource] = useState<BagSource | "">("")
    const [isMet, setIsMet] = useState(false)
    const [page, setPage] = useState(0)
    const wanted = useDeferredValue(plainText(search.trim()))
    const { data, error, isLoading } = useQuery({
        queryKey: ["bags"],
        queryFn: () =>
            fetchAPI<{ bags: BagSummary[] }>(DASHBOARD_API_ENDPOINTS.boxItems),
    })
    const bags = useMemo(() => data?.bags ?? [], [data])
    const shown = useMemo(
        () =>
            bags.filter(
                bag =>
                    (!source || bag.source === source) &&
                    (!isMet || bag.found || bag.held > 0) &&
                    (!wanted ||
                        String(bag.id) === wanted ||
                        plainText(bag.name).includes(wanted))
            ),
        [bags, source, isMet, wanted]
    )

    if (isLoading) return <p role="status">Đang tải…</p>
    if (!data) return <Problem error={error} />
    const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
    const at = Math.min(page, pages - 1)

    return (
        <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
                {SOURCES.map(kind => {
                    const all = bags.filter(bag => bag.source === kind)
                    const met = all.filter(bag => bag.found || bag.held > 0)
                    return (
                        <button
                            key={kind}
                            type="button"
                            aria-pressed={source === kind}
                            className="rounded-lg border p-4 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-muted"
                            onClick={() => {
                                setSource(source === kind ? "" : kind)
                                setPage(0)
                            }}
                        >
                            <span className="block text-2xl font-semibold tabular-nums">
                                {formatNumber(all.length)}
                            </span>
                            <span className="block text-sm">
                                {BAG_SOURCE_LABELS[kind]}
                            </span>
                            <span className="block text-sm text-muted-foreground">
                                {formatNumber(met.length)} loại người chơi gặp
                                được
                            </span>
                        </button>
                    )
                })}
            </div>
            <p className="text-sm text-muted-foreground">
                Túi chưa có ruột thì mở báo không dùng được và không bị mất. Bản
                gốc không ghi tỉ lệ của các túi này nên để trống, chờ bạn quyết
                định.
            </p>
            <div className="flex flex-wrap items-end gap-4">
                <div className="min-w-64 flex-1">
                    <Field id="bag-search" label="Tên hoặc mã">
                        <Input
                            id="bag-search"
                            value={search}
                            onChange={event => {
                                setSearch(event.target.value)
                                setPage(0)
                            }}
                        />
                    </Field>
                </div>
                <div className="w-56">
                    <Field id="bag-source" label="Cách mở">
                        <select
                            id="bag-source"
                            className={SELECT_CLASS}
                            value={source}
                            onChange={event => {
                                setSource(event.target.value as BagSource | "")
                                setPage(0)
                            }}
                        >
                            <option value="">Tất cả</option>
                            {SOURCES.map(kind => (
                                <option key={kind} value={kind}>
                                    {BAG_SOURCE_LABELS[kind]}
                                </option>
                            ))}
                        </select>
                    </Field>
                </div>
                <CheckField
                    label="Chỉ túi người chơi gặp được"
                    checked={isMet}
                    onChange={value => {
                        setIsMet(value)
                        setPage(0)
                    }}
                />
            </div>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Mã</TableHead>
                        <TableHead>Túi</TableHead>
                        <TableHead>Cách mở</TableHead>
                        <TableHead className="text-right">Số dòng</TableHead>
                        <TableHead className="text-right">
                            Người chơi đang giữ
                        </TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {shown
                        .slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE)
                        .map(bag => (
                            <TableRow key={bag.id}>
                                <TableCell className="tabular-nums">
                                    {bag.id}
                                </TableCell>
                                <TableCell>
                                    <Link
                                        className="font-medium underline-offset-4 hover:underline"
                                        href={`/dashboard/box-items/${bag.id}`}
                                    >
                                        {bag.name}
                                    </Link>
                                </TableCell>
                                <TableCell>
                                    {BAG_SOURCE_LABELS[bag.source]}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {bag.rows || ""}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {bag.held ? formatNumber(bag.held) : ""}
                                </TableCell>
                            </TableRow>
                        ))}
                </TableBody>
            </Table>
            {shown.length === 0 ? <p>Không có túi nào khớp.</p> : null}
            <div className="flex items-center gap-3 text-sm">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={at === 0}
                    onClick={() => setPage(at - 1)}
                >
                    Trước
                </Button>
                <span className="tabular-nums">
                    Trang {at + 1}/{pages}, {formatNumber(shown.length)} túi
                </span>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={at >= pages - 1}
                    onClick={() => setPage(at + 1)}
                >
                    Sau
                </Button>
            </div>
        </div>
    )
}
