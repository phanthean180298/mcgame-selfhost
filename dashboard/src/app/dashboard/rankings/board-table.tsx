"use client"

import type { ReactNode } from "react"
import Link from "next/link"

import { formatNumber } from "@/components/donate/form-parts"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import type { BoardRow } from "@/lib/rankings"

export function BoardTable({
    rows,
    action,
}: {
    rows: (BoardRow & { place?: number })[]
    action?: (row: BoardRow) => ReactNode
}) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead className="text-right">Hạng</TableHead>
                    <TableHead>Nhân vật</TableHead>
                    <TableHead>Hội</TableHead>
                    <TableHead className="text-right">Điểm</TableHead>
                    {action ? <TableHead /> : null}
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map((row, at) => (
                    <TableRow key={row.character_id}>
                        <TableCell className="text-right tabular-nums">
                            {row.place ?? at + 1}
                        </TableCell>
                        <TableCell>
                            <Link
                                className="underline underline-offset-4"
                                href={`/dashboard/players/${row.character_id}`}
                            >
                                {row.name}
                            </Link>
                        </TableCell>
                        <TableCell>{row.guild}</TableCell>
                        <TableCell className="text-right tabular-nums">
                            {formatNumber(row.value)}
                        </TableCell>
                        {action ? <TableCell>{action(row)}</TableCell> : null}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}
