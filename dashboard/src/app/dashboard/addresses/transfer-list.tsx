"use client"

import { useState } from "react"
import Link from "next/link"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { NumberSelect } from "@/app/dashboard/addresses/number-select"
import {
    Field,
    formatTime,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import { Pager } from "@/components/pager"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
    amountText,
    type Transfer,
    TRANSFER_DAYS,
    WAY_LABELS,
} from "@/lib/transfers"
import { PAGE_SIZE } from "@/lib/watch"
import { fetchAPI } from "@/services/api"

export type ChosenAccount = { id: string; name: string }

function Person({
    character,
    account,
    username,
}: {
    character: string | null
    account: string
    username: string | null
}) {
    return (
        <>
            <span className="block font-medium">{character ?? "Đã xóa"}</span>
            <Link
                className="text-sm underline underline-offset-4"
                href={`/dashboard/accounts/${account}`}
            >
                {username ?? "tài khoản đã xóa"}
            </Link>
        </>
    )
}

export function TransferList({
    account,
    onClear,
}: {
    account: ChosenAccount | null
    onClear: () => void
}) {
    const [days, setDays] = useState(30)
    const [way, setWay] = useState("")
    const [page, setPage] = useState(0)
    const params = new URLSearchParams({
        account: account?.id ?? "",
        days: String(days),
        way,
        page: String(page),
    }).toString()
    const list = useQuery({
        queryKey: ["transfers", params],
        queryFn: () =>
            fetchAPI<{ rows: Transfer[] }>(
                `${DASHBOARD_API_ENDPOINTS.transfers}?${params}`
            ),
        placeholderData: keepPreviousData,
    })
    const rows = list.data?.rows ?? []

    return (
        <div className="space-y-5">
            <p className="max-w-prose text-sm text-muted-foreground">
                Mọi lần đồ, bạc, vàng hoặc pet đi từ tài khoản này sang tài
                khoản khác. Giao dịch giữa các nhân vật cùng tài khoản không
                tính.
            </p>
            {account ? (
                <p className="flex flex-wrap items-center gap-3">
                    Chỉ của tài khoản {account.name}.
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onClear}
                    >
                        Xem tất cả
                    </Button>
                </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
                <NumberSelect
                    id="transfer-days"
                    label="Trong"
                    unit="ngày qua"
                    value={days}
                    options={TRANSFER_DAYS}
                    onChange={value => {
                        setDays(value)
                        setPage(0)
                    }}
                />
                <div className="w-48">
                    <Field id="transfer-way" label="Cách chuyển">
                        <select
                            id="transfer-way"
                            className={SELECT_CLASS}
                            value={way}
                            onChange={event => {
                                setWay(event.target.value)
                                setPage(0)
                            }}
                        >
                            <option value="">Cả hai</option>
                            <option value="trade">Giao dịch</option>
                            <option value="mail">Thư</option>
                        </select>
                    </Field>
                </div>
            </div>
            <Problem error={list.error} />
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.isSuccess && rows.length === 0 ? (
                <p>Không có lần chuyển nào.</p>
            ) : null}
            {rows.length > 0 ? (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Lúc</TableHead>
                            <TableHead>Cách</TableHead>
                            <TableHead>Người cho</TableHead>
                            <TableHead>Người nhận</TableHead>
                            <TableHead>Đã chuyển</TableHead>
                            <TableHead>Dấu hiệu</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map(row => (
                            <TableRow
                                key={`${row.way}:${row.source}:${row.from_character}`}
                            >
                                <TableCell>{formatTime(row.at)}</TableCell>
                                <TableCell>{WAY_LABELS[row.way]}</TableCell>
                                <TableCell>
                                    <Person
                                        character={row.from_name}
                                        account={row.from_account}
                                        username={row.from_username}
                                    />
                                </TableCell>
                                <TableCell>
                                    <Person
                                        character={row.to_name}
                                        account={row.to_account}
                                        username={row.to_username}
                                    />
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                    {amountText(row)}
                                </TableCell>
                                <TableCell className="space-x-2">
                                    {row.is_same_address ? (
                                        <Badge>Chung IP</Badge>
                                    ) : null}
                                    {row.is_sale ? (
                                        <Badge variant="outline">
                                            Có trả lại
                                        </Badge>
                                    ) : null}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            ) : null}
            <Pager
                page={page}
                size={PAGE_SIZE}
                total={rows[0]?.total ?? 0}
                onChange={setPage}
            />
        </div>
    )
}
