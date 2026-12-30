"use client"

import { formatNumber } from "@/components/donate/form-parts"
import { NumberCell } from "@/components/game-data/number-cell"
import { Button } from "@/components/ui/button"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { PLAN_TABLES, type PlanRow, planShare } from "@/lib/plan-rows"

const MAX = 1_000_000

export function PlanRows({
    rows,
    nameOf,
    onChange,
}: {
    rows: PlanRow[]
    nameOf: (row: PlanRow) => string
    onChange: (rows: PlanRow[]) => void
}) {
    const put = (at: number, patch: Partial<PlanRow>) =>
        onChange(
            rows.map((row, index) => (index === at ? { ...row, ...patch } : row))
        )

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Món</TableHead>
                    <TableHead>Số lượng</TableHead>
                    <TableHead>Tỉ lệ</TableHead>
                    <TableHead>Chất</TableHead>
                    <TableHead>Khóa</TableHead>
                    <TableHead className="text-right">Phần trong mã</TableHead>
                    <TableHead>
                        <span className="sr-only">Bỏ</span>
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map((row, at) => {
                    const name = nameOf(row)
                    return (
                        <TableRow key={row.id ?? `new-${at}`}>
                            <TableCell className="whitespace-normal">
                                <span className="font-medium">{name}</span>
                                <span className="block text-sm text-muted-foreground">
                                    {PLAN_TABLES[row.table] ?? "Khác"} {row.item}
                                </span>
                            </TableCell>
                            <TableCell>
                                <NumberCell
                                    label={`Số lượng của ${name}`}
                                    value={row.count}
                                    isWhole
                                    low={1}
                                    high={MAX}
                                    onChange={count => put(at, { count })}
                                />
                            </TableCell>
                            <TableCell>
                                <NumberCell
                                    label={`Tỉ lệ của ${name}`}
                                    value={row.rate}
                                    isWhole={false}
                                    low={0}
                                    high={MAX}
                                    onChange={rate => put(at, { rate })}
                                />
                            </TableCell>
                            <TableCell>
                                <NumberCell
                                    label={`Chất của ${name}`}
                                    value={row.quality}
                                    isWhole={false}
                                    low={0}
                                    high={MAX}
                                    onChange={quality => put(at, { quality })}
                                />
                            </TableCell>
                            <TableCell>
                                <input
                                    type="checkbox"
                                    aria-label={`Khóa ${name}`}
                                    checked={row.bound !== 0}
                                    onChange={event =>
                                        put(at, {
                                            bound: event.target.checked ? 1 : 0,
                                        })
                                    }
                                />
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                                {formatNumber(planShare(rows, at))}%
                            </TableCell>
                            <TableCell>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={at === 0}
                                    title={
                                        at === 0
                                            ? "Dòng đầu giữ chỗ cho mã, đặt tỉ lệ 0 nếu không dùng"
                                            : undefined
                                    }
                                    aria-label={`Bỏ ${name}`}
                                    onClick={() =>
                                        onChange(
                                            rows.filter(
                                                (_, index) => index !== at
                                            )
                                        )
                                    }
                                >
                                    Bỏ
                                </Button>
                            </TableCell>
                        </TableRow>
                    )
                })}
            </TableBody>
        </Table>
    )
}
