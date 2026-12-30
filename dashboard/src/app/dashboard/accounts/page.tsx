"use client"

import { type FormEvent, useState } from "react"
import Link from "next/link"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import {
    Field,
    formatNumber,
    formatTime,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import { Pager } from "@/components/pager"
import { Badge } from "@/components/ui/badge"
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
import { type AccountRow, ACCOUNTS_PER_PAGE, FILTERS } from "@/lib/accounts"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fetchAPI } from "@/services/api"

type Answer = { rows: AccountRow[]; online: string[] | null }

function StateBadges({ row, isOnline }: { row: AccountRow; isOnline: boolean }) {
    return (
        <span className="flex flex-wrap gap-2">
            {isOnline ? <Badge>Đang online</Badge> : null}
            {row.is_banned ? <Badge variant="destructive">Bị khóa</Badge> : null}
            {row.new_alerts > 0 ? (
                <Badge variant="outline">
                    {`${formatNumber(row.new_alerts)} cảnh báo mới`}
                </Badge>
            ) : null}
        </span>
    )
}

export default function AccountsPage() {
    const [search, setSearch] = useState("")
    const [filter, setFilter] = useState("")
    const [page, setPage] = useState(0)
    const params = new URLSearchParams({
        search,
        filter,
        page: String(page),
    }).toString()
    const list = useQuery({
        queryKey: ["accounts", "list", params],
        queryFn: () =>
            fetchAPI<Answer>(`${DASHBOARD_API_ENDPOINTS.accounts}?${params}`),
        placeholderData: keepPreviousData,
    })
    const rows = list.data?.rows ?? []
    const online = new Set(list.data?.online ?? [])

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        setSearch(String(form.get("search") ?? "").trim())
        setPage(0)
    }

    return (
        <div className="space-y-5">
            <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={handleSubmit}
            >
                <Field
                    id="search"
                    label="Tên tài khoản, tên nhân vật, mã hoặc IP"
                >
                    <Input id="search" name="search" maxLength={100} />
                </Field>
                <Field id="filter" label="Lọc">
                    <select
                        id="filter"
                        className={SELECT_CLASS}
                        value={filter}
                        onChange={event => {
                            setFilter(event.target.value)
                            setPage(0)
                        }}
                    >
                        {Object.entries(FILTERS).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                </Field>
                <Button type="submit">Tìm</Button>
            </form>
            <Problem error={list.error} />
            {list.data && !list.data.online ? (
                <p role="status" className="text-sm text-muted-foreground">
                    Máy chủ game không trả lời, nên không biết ai đang online.
                </p>
            ) : null}
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.data && rows.length === 0 ? (
                <p className="text-muted-foreground">
                    Không có tài khoản nào khớp.
                </p>
            ) : null}
            {rows.length > 0 ? (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Tài khoản</TableHead>
                            <TableHead>Nhân vật</TableHead>
                            <TableHead>Đăng nhập cuối</TableHead>
                            <TableHead>Trạng thái</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map(row => (
                            <TableRow key={row.id}>
                                <TableCell>
                                    <Link
                                        className="font-medium underline underline-offset-4"
                                        href={`/dashboard/accounts/${row.id}`}
                                    >
                                        {row.username}
                                    </Link>
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                    {row.characters
                                        .map(
                                            one =>
                                                `${one.name} (cấp ${one.level ?? "?"})`
                                        )
                                        .join(", ") || "Chưa có"}
                                </TableCell>
                                <TableCell>
                                    {row.last_login
                                        ? formatTime(row.last_login)
                                        : "Chưa đăng nhập"}
                                    {row.last_address ? (
                                        <span className="block font-mono text-sm text-muted-foreground">
                                            {row.last_address}
                                        </span>
                                    ) : null}
                                </TableCell>
                                <TableCell>
                                    <StateBadges
                                        row={row}
                                        isOnline={online.has(row.id)}
                                    />
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            ) : null}
            <Pager
                page={page}
                size={ACCOUNTS_PER_PAGE}
                total={rows[0]?.total ?? 0}
                onChange={setPage}
            />
        </div>
    )
}
