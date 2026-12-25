import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"

export type GmLogRow = {
    id: number
    actor: string
    source: string
    action: string
    target_id: number | null
    payload: unknown
    reason: string | null
    succeeded: boolean | null
    created_at: string
}

function Outcome({ succeeded }: { succeeded: boolean | null }) {
    if (succeeded === null) return <Badge variant="outline">Chưa rõ</Badge>
    return succeeded ? (
        <Badge variant="secondary">Xong</Badge>
    ) : (
        <Badge variant="destructive">Lỗi</Badge>
    )
}

export function LogTable({ rows }: { rows: readonly GmLogRow[] }) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Lúc</TableHead>
                    <TableHead>Người làm</TableHead>
                    <TableHead>Hành động</TableHead>
                    <TableHead>Nhân vật</TableHead>
                    <TableHead>Lý do</TableHead>
                    <TableHead>Kết quả</TableHead>
                    <TableHead>Chi tiết</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {rows.map(row => (
                    <TableRow key={row.id} className="align-top">
                        <TableCell className="whitespace-nowrap tabular-nums">
                            {new Date(row.created_at).toLocaleString("vi-VN", {
                                timeZone: "Asia/Ho_Chi_Minh",
                            })}
                        </TableCell>
                        <TableCell>{row.actor}</TableCell>
                        <TableCell className="font-mono text-xs">
                            {row.action}
                        </TableCell>
                        <TableCell>
                            {row.target_id ? (
                                <Link
                                    className="underline underline-offset-4"
                                    href={`/dashboard/players/${row.target_id}`}
                                >
                                    {row.target_id}
                                </Link>
                            ) : null}
                        </TableCell>
                        <TableCell className="max-w-xs whitespace-normal">
                            {row.reason}
                        </TableCell>
                        <TableCell>
                            <Outcome succeeded={row.succeeded} />
                        </TableCell>
                        <TableCell>
                            <details>
                                <summary className="cursor-pointer">
                                    Xem
                                </summary>
                                <pre className="max-w-md overflow-x-auto whitespace-pre-wrap break-all text-xs">
                                    {JSON.stringify(row.payload, null, 2)}
                                </pre>
                            </details>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    )
}
