"use client"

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
import {
    hasFixedRows,
    type RewardDefinition,
    type RewardField,
    type RewardRow,
    rowShare,
} from "@/lib/reward-tables"

/** The rows of a reward table. Things are changed through a search the page opens. */
export function RewardRows({
    definition,
    rows,
    textOf,
    onChange,
    onPick,
}: {
    definition: RewardDefinition
    rows: RewardRow[]
    textOf: (field: RewardField, value: number) => string
    onChange: (rows: RewardRow[]) => void
    onPick: (at: number, field: RewardField) => void
}) {
    const isFixed = hasFixedRows(definition)
    const hasShares = rowShare(definition, rows, 0) !== null
    const nameOf = (at: number) => definition.labels?.[at] ?? `Dòng ${at + 1}`
    const put = (at: number, key: string, value: number) =>
        onChange(
            rows.map((row, index) =>
                index === at ? { ...row, [key]: value } : row
            )
        )

    if (rows.length === 0) return <p>Bảng đang trống, không phát gì.</p>
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Dòng</TableHead>
                    {definition.fields.map(field => (
                        <TableHead key={field.key}>{field.label}</TableHead>
                    ))}
                    {hasShares ? <TableHead>Tỉ lệ thật</TableHead> : null}
                    {isFixed ? null : (
                        <TableHead>
                            <span className="sr-only">Bỏ</span>
                        </TableHead>
                    )}
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map((row, at) => (
                    <TableRow key={at}>
                        <TableCell className="font-medium">
                            {nameOf(at)}
                        </TableCell>
                        {definition.fields.map(field => (
                            <TableCell key={field.key}>
                                {field.kind === "number" ? (
                                    <NumberCell
                                        label={`${field.label}, ${nameOf(at)}`}
                                        value={row[field.key]}
                                        isWhole={field.whole}
                                        low={field.low}
                                        high={field.high}
                                        onChange={value =>
                                            put(at, field.key, value)
                                        }
                                    />
                                ) : (
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span>
                                            {textOf(field, row[field.key])}
                                        </span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            aria-label={`Đổi ${field.label}, ${nameOf(at)}`}
                                            onClick={() => onPick(at, field)}
                                        >
                                            Đổi
                                        </Button>
                                        {field.low === 0 && row[field.key] ? (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                aria-label={`Để trống ${field.label}, ${nameOf(at)}`}
                                                onClick={() =>
                                                    put(at, field.key, 0)
                                                }
                                            >
                                                Để trống
                                            </Button>
                                        ) : null}
                                    </div>
                                )}
                            </TableCell>
                        ))}
                        {hasShares ? (
                            <TableCell className="tabular-nums">
                                {(
                                    rowShare(definition, rows, at) ?? 0
                                ).toLocaleString("vi-VN", {
                                    maximumFractionDigits: 2,
                                })}
                                %
                            </TableCell>
                        ) : null}
                        {isFixed ? null : (
                            <TableCell>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Bỏ ${nameOf(at)}`}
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
                        )}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}
