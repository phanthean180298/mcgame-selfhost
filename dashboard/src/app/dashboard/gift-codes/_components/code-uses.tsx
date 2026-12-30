"use client"

import { useState } from "react"
import Link from "next/link"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import {
    formatNumber,
    formatTime,
    Problem,
} from "@/components/donate/form-parts"
import { Pager } from "@/components/pager"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { PAGE_SIZE } from "@/lib/watch"
import { fetchAPI } from "@/services/api"

type CodeUse = {
    id: number
    code: string
    character_id: number
    character_name: string | null
    account_id: string | null
    username: string | null
    redeemed_at: string
    total: number
}

const LINK = "underline underline-offset-4"

/** Who used the codes of one campaign. */
export function CodeUses({ campaign }: { campaign: number }) {
    const [page, setPage] = useState(0)
    const list = useQuery({
        queryKey: ["gift-code-uses", campaign, page],
        queryFn: () =>
            fetchAPI<{ rows: CodeUse[] }>(
                `${DASHBOARD_API_ENDPOINTS.giftCodeUses}?campaign=${campaign}&page=${page}`
            ),
        placeholderData: keepPreviousData,
    })
    const rows = list.data?.rows ?? []
    const total = rows[0]?.total ?? 0

    return (
        <div className="space-y-3">
            <Problem error={list.error} />
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.isSuccess && rows.length === 0 ? (
                <p>Chưa có ai dùng mã của đợt này.</p>
            ) : null}
            {rows.length > 0 ? (
                <>
                    <p>{formatNumber(total)} lượt dùng, mới nhất ở trên.</p>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Lúc</TableHead>
                                <TableHead>Mã</TableHead>
                                <TableHead>Nhân vật</TableHead>
                                <TableHead>Tài khoản</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map(row => (
                                <TableRow key={row.id}>
                                    <TableCell>
                                        {formatTime(row.redeemed_at)}
                                    </TableCell>
                                    <TableCell className="font-mono">
                                        {row.code}
                                    </TableCell>
                                    <TableCell>
                                        <Link
                                            className={LINK}
                                            href={`/dashboard/players/${row.character_id}`}
                                        >
                                            {row.character_name ??
                                                row.character_id}
                                        </Link>
                                    </TableCell>
                                    <TableCell>
                                        {row.account_id ? (
                                            <Link
                                                className={LINK}
                                                href={`/dashboard/accounts/${row.account_id}`}
                                            >
                                                {row.username}
                                            </Link>
                                        ) : (
                                            "đã xóa"
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </>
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
