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
                    <TableHead>Currency</TableHead>
                    <TableHead>Cause</TableHead>
                    <TableHead className="text-right">Created</TableHead>
                    <TableHead className="text-right">Spent</TableHead>
                    <TableHead className="text-right">Players</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map(row => (
                    <TableRow key={`${row.currency}|${row.reason}`}>
                        <TableCell>{row.currency}</TableCell>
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
                    <TableHead>Player</TableHead>
                    <TableHead>Currency</TableHead>
                    <TableHead className="text-right">Gained</TableHead>
                    <TableHead className="text-right">Median player</TableHead>
                    <TableHead>Check</TableHead>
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
                        <TableCell>{row.currency}</TableCell>
                        <TableCell className="text-right tabular-nums">
                            {format(row.gained)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {format(row.typical_gain)}
                        </TableCell>
                        <TableCell className="text-destructive">
                            {row.gained > row.typical_gain * UNUSUAL_FACTOR
                                ? "Unusual"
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
                <p role="status">Every balance matches the ledger.</p>
            )}
            <Card>
                <CardHeader>
                    <CardTitle>Created and spent by cause</CardTitle>
                </CardHeader>
                <CardContent>
                    {totals.length === 0 ? (
                        <p className="text-muted-foreground">
                            No currency moved on this day.
                        </p>
                    ) : (
                        <TotalsTable rows={totals} />
                    )}
                </CardContent>
            </Card>
            {gains.length > 0 ? (
                <Card>
                    <CardHeader>
                        <CardTitle>Largest gains</CardTitle>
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
                <Label htmlFor="report-day">Day (Vietnam time)</Label>
                <Input
                    id="report-day"
                    type="date"
                    className="w-48"
                    value={day}
                    max={vietnamDay(new Date())}
                    onChange={event => setDay(event.target.value)}
                />
            </div>
            {isLoading ? <p role="status">Loading report…</p> : null}
            {error ? (
                <p role="alert" className="text-destructive">
                    {error.message}
                </p>
            ) : null}
            {data ? <ReportBody report={data} /> : null}
        </div>
    )
}
