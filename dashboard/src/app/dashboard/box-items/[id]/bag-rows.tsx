"use client"

import { formatNumber, SELECT_CLASS } from "@/components/donate/form-parts"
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
import {
    type BagRow,
    DRAW_LABELS,
    type DrawKind,
    drawKind,
    drawShares,
    formatShare,
    withDrawKind,
} from "@/lib/bag-contents"
import {
    boxItemAwardSupportsQuality,
    boxItemAwardTypeName,
} from "@/lib/box-item-awards"

const KINDS: DrawKind[] = ["sure", "draw", "choice"]

function qualityHint(type: number): string {
    if (type === 12) return "Trưởng thành của pet, ví dụ 1,5. 0 là mặc định"
    return "Bậc chất 0 đến 25: từ 6 xanh dương, 11 tím, 16 cam. 0 là mặc định"
}

/** A field that keeps what is typed and reports whole numbers, or decimals for the growth of a pet. */
function NumberCell({
    label,
    value,
    step,
    onChange,
}: {
    label: string
    value: number
    step?: string
    onChange: (value: number) => void
}) {
    return (
        <Input
            aria-label={label}
            title={label}
            className="w-28 text-right tabular-nums"
            type="number"
            min={0}
            step={step ?? "1"}
            value={value}
            onChange={event => onChange(Number(event.target.value))}
        />
    )
}

export function BagRows({
    rows,
    nameOf,
    hits,
    tries,
    onChange,
}: {
    rows: BagRow[]
    nameOf: (row: BagRow) => string
    hits: number[] | null
    tries: number
    onChange: (rows: BagRow[]) => void
}) {
    const shares = drawShares(rows)
    const put = (at: number, row: BagRow) =>
        onChange(rows.map((one, index) => (index === at ? row : one)))

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Phần thưởng</TableHead>
                    <TableHead>Cách ra</TableHead>
                    <TableHead>Số lượng</TableHead>
                    <TableHead>Trọng số</TableHead>
                    <TableHead>Chất</TableHead>
                    <TableHead className="text-right">Khả năng</TableHead>
                    {hits ? (
                        <TableHead className="text-right">
                            Mở thử {formatNumber(tries)} lần
                        </TableHead>
                    ) : null}
                    <TableHead>
                        <span className="sr-only">Bỏ</span>
                    </TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map((row, at) => {
                    const kind = drawKind(row)
                    const name = nameOf(row)
                    return (
                        <TableRow key={at}>
                            <TableCell className="whitespace-normal">
                                <span className="font-medium">{name}</span>
                                <span className="block text-sm text-muted-foreground">
                                    {boxItemAwardTypeName(row.type)}{" "}
                                    {row.award_id || ""}
                                    {row.payload.color
                                        ? `, mã màu ${String(row.payload.color)}`
                                        : ""}
                                </span>
                            </TableCell>
                            <TableCell>
                                <select
                                    aria-label={`Cách ra của ${name}`}
                                    className={`${SELECT_CLASS} min-w-44`}
                                    value={kind}
                                    onChange={event =>
                                        put(
                                            at,
                                            withDrawKind(
                                                row,
                                                event.target.value as DrawKind
                                            )
                                        )
                                    }
                                >
                                    {KINDS.map(one => (
                                        <option key={one} value={one}>
                                            {DRAW_LABELS[one]}
                                        </option>
                                    ))}
                                </select>
                            </TableCell>
                            <TableCell>
                                <NumberCell
                                    label={
                                        row.type === 32
                                            ? `Số giây của ${name}`
                                            : `Số lượng ${name}`
                                    }
                                    value={row.count}
                                    onChange={count => put(at, { ...row, count })}
                                />
                            </TableCell>
                            <TableCell>
                                {kind === "draw" ? (
                                    <NumberCell
                                        label={`Trọng số của ${name}`}
                                        value={row.rate}
                                        onChange={rate =>
                                            put(at, { ...row, rate })
                                        }
                                    />
                                ) : null}
                            </TableCell>
                            <TableCell>
                                {boxItemAwardSupportsQuality(row.type) ? (
                                    <NumberCell
                                        label={qualityHint(row.type)}
                                        value={row.quality}
                                        step={row.type === 12 ? "0.01" : "1"}
                                        onChange={quality =>
                                            put(at, { ...row, quality })
                                        }
                                    />
                                ) : null}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                                {kind === "choice"
                                    ? "Tự chọn"
                                    : formatShare(shares[at])}
                            </TableCell>
                            {hits ? (
                                <TableCell className="text-right tabular-nums">
                                    {formatNumber(hits[at] ?? 0)}
                                </TableCell>
                            ) : null}
                            <TableCell>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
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
