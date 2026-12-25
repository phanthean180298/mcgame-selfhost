"use client"

import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"

import { formatNumber, Problem } from "@/components/donate/form-parts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fetchAPI } from "@/services/api"

type Report = {
    totals: {
        donate: number
        coin: number
        exchanged: number
        donateOwed: number
        coinOwed: number
    }
    days: {
        day: string
        orders: number
        vnd: number
        reversed: number
        test: number
    }[]
    accounts: {
        id: string
        username: string
        vnd: number
        donate: number
        coin: number
        coin_exchanged: number
        donate_owed: number
        coin_owed: number
    }[]
    mismatches: { account_id: string; asset: string }[]
}

type Row = { key: string; cells: (string | number)[] }

function NumberTable({
    heads,
    rows,
    empty,
}: {
    heads: string[]
    rows: Row[]
    empty: string
}) {
    if (rows.length === 0) {
        return <p className="text-muted-foreground">{empty}</p>
    }
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    {heads.map((head, at) => (
                        <TableHead
                            key={head}
                            className={at > 0 ? "text-right" : undefined}
                        >
                            {head}
                        </TableHead>
                    ))}
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map(row => (
                    <TableRow key={row.key}>
                        {row.cells.map((cell, at) => (
                            <TableCell
                                key={heads[at]}
                                className={
                                    at > 0
                                        ? "text-right tabular-nums"
                                        : undefined
                                }
                            >
                                {typeof cell === "number"
                                    ? formatNumber(cell)
                                    : cell}
                            </TableCell>
                        ))}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">{children}</CardContent>
        </Card>
    )
}

export default function DonateReportPage() {
    const { data, error, isLoading } = useQuery({
        queryKey: ["donate-report"],
        queryFn: () => fetchAPI<Report>(DASHBOARD_API_ENDPOINTS.donateReport),
    })
    if (isLoading) return <p role="status">Đang tải…</p>
    if (error || !data) return <Problem error={error} />
    const { totals, days, accounts, mismatches } = data
    return (
        <div className="space-y-6">
            <Section title="Đối chiếu sổ và số dư">
                {mismatches.length === 0 ? (
                    <p role="status">Khớp ở mọi tài khoản.</p>
                ) : (
                    <p role="alert" className="text-destructive">
                        Lệch ở {mismatches.length} chỗ. Tắt công tắc donate và
                        kiểm tra các tài khoản:{" "}
                        {mismatches
                            .map(row => `${row.account_id} (${row.asset})`)
                            .join(", ")}
                    </p>
                )}
                <p>
                    Người chơi đang giữ {formatNumber(totals.donate)} donate và{" "}
                    {formatNumber(totals.coin)} coin chưa đổi. Đã đổi{" "}
                    {formatNumber(totals.exchanged)} coin ra vàng. Còn thiếu do
                    đảo phiếu: {formatNumber(totals.donateOwed)} donate,{" "}
                    {formatNumber(totals.coinOwed)} coin.
                </p>
            </Section>
            <Section title="Theo ngày, 31 ngày gần nhất">
                <NumberTable
                    heads={[
                        "Ngày",
                        "Số phiếu",
                        "Đã nhận (đ)",
                        "Đã đảo (đ)",
                        "Phiếu thử (đ)",
                    ]}
                    rows={days.map(day => ({
                        key: day.day,
                        cells: [
                            day.day.split("-").reverse().join("/"),
                            day.orders,
                            day.vnd,
                            day.reversed,
                            day.test,
                        ],
                    }))}
                    empty="Chưa có phiếu nào."
                />
            </Section>
            <Section title="Theo tài khoản, 100 tài khoản nhiều nhất">
                <NumberTable
                    heads={[
                        "Tài khoản",
                        "Đã nhận (đ)",
                        "Donate còn",
                        "Coin còn",
                        "Coin đã đổi",
                        "Donate thiếu",
                        "Coin thiếu",
                    ]}
                    rows={accounts.map(row => ({
                        key: row.id,
                        cells: [
                            row.username,
                            row.vnd,
                            row.donate,
                            row.coin,
                            row.coin_exchanged,
                            row.donate_owed,
                            row.coin_owed,
                        ],
                    }))}
                    empty="Chưa có tài khoản nào."
                />
            </Section>
        </div>
    )
}
