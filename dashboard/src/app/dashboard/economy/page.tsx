"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { vietnamDay } from "@/lib/report-day"
import { CURRENCY_NAMES } from "@/lib/snapshot"
import { fetchAPI } from "@/services/api"

type EconomyReport = {
    totals: {
        currency: string
        reason: string
        created: number
        spent: number
        players: number
    }[]
    gains: {
        currency: string
        character_id: number
        character_name: string | null
        gained: number
        typical_gain: number
    }[]
    mismatches: { character_id: number; currency: string }[]
}

const UNUSUAL_FACTOR = 10

function format(value: number): string {
    return Number(value).toLocaleString("vi-VN")
}

function TotalsTable({ rows }: { rows: EconomyReport["totals"] }) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Loại tiền</TableHead>
                    <TableHead>Nguồn</TableHead>
                    <TableHead className="text-right">Sinh ra</TableHead>
                    <TableHead className="text-right">Tiêu đi</TableHead>
                    <TableHead className="text-right">Người chơi</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map(row => (
                    <TableRow key={`${row.currency}|${row.reason}`}>
                        <TableCell>
                            {CURRENCY_NAMES[row.currency] ?? row.currency}
                        </TableCell>
                        <TableCell>{row.reason}</TableCell>
                        <TableCell className="text-right tabular-nums">
                            {format(row.created)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {format(row.spent)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {format(row.players)}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

function GainsTable({ rows }: { rows: EconomyReport["gains"] }) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Người chơi</TableHead>
                    <TableHead>Loại tiền</TableHead>
                    <TableHead className="text-right">Nhận được</TableHead>
                    <TableHead className="text-right">Người chơi ở giữa</TableHead>
                    <TableHead>Kiểm tra</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map(row => (
                    <TableRow key={`${row.currency}|${row.character_id}`}>
                        <TableCell>
                            <Link
                                className="underline underline-offset-4"
                                href={`/dashboard/players/${row.character_id}`}
                            >
                                {row.character_name ?? row.character_id}
                            </Link>
                        </TableCell>
                        <TableCell>
                            {CURRENCY_NAMES[row.currency] ?? row.currency}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {format(row.gained)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {format(row.typical_gain)}
                        </TableCell>
                        <TableCell className="text-destructive">
                            {row.gained > row.typical_gain * UNUSUAL_FACTOR
                                ? "Bất thường"
                                : ""}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

function ReportBody({ report }: { report: EconomyReport }) {
    const { totals, gains, mismatches } = report
    return (
        <>
            {mismatches.length > 0 ? (
                <p role="alert" className="text-destructive">
                    {mismatches.length} balances do not match the ledger. First
                    player: {mismatches[0].character_id} (
                    {mismatches[0].currency}).
                </p>
            ) : (
                <p role="status">Mọi số dư đều khớp sổ.</p>
            )}
            <Card>
                <CardHeader>
                    <CardTitle>Sinh ra và tiêu đi theo nguồn</CardTitle>
                </CardHeader>
                <CardContent>
                    {totals.length === 0 ? (
                        <p className="text-muted-foreground">
                            Ngày này không có tiền ra vào.
                        </p>
                    ) : (
                        <TotalsTable rows={totals} />
                    )}
                </CardContent>
            </Card>
            {gains.length > 0 ? (
                <Card>
                    <CardHeader>
                        <CardTitle>Nhận nhiều nhất</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <GainsTable rows={gains} />
                    </CardContent>
                </Card>
            ) : null}
        </>
    )
}

export default function EconomyPage() {
    const [day, setDay] = useState(() => vietnamDay(new Date()))
    const { data, isLoading, error } = useQuery({
        queryKey: ["economy-report", day],
        queryFn: () =>
            fetchAPI<EconomyReport>(DASHBOARD_API_ENDPOINTS.economyReport(day)),
        enabled: day !== "",
    })

    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <Label htmlFor="report-day">Ngày (giờ Việt Nam)</Label>
                <Input
                    id="report-day"
                    type="date"
                    className="w-48"
                    value={day}
                    max={vietnamDay(new Date())}
                    onChange={event => setDay(event.target.value)}
                />
            </div>
            {isLoading ? <p role="status">Đang tải báo cáo…</p> : null}
            {error ? (
                <p role="alert" className="text-destructive">
                    {error.message}
                </p>
            ) : null}
            {data ? <ReportBody report={data} /> : null}
        </div>
    )
}
