"use client"

import { type FormEvent, useState } from "react"
import Link from "next/link"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { AddressDetails } from "@/app/dashboard/addresses/address-details"
import {
    CheckField,
    Field,
    formatNumber,
    formatTime,
    Problem,
} from "@/components/donate/form-parts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { type AddressRow, PAGE_SIZE } from "@/lib/watch"
import { fetchAPI } from "@/services/api"

export default function AddressesPage() {
    const [address, setAddress] = useState("")
    const [isEvery, setIsEvery] = useState(false)
    const [page, setPage] = useState(0)
    const [chosen, setChosen] = useState<string | null>(null)
    const params = new URLSearchParams({
        address,
        every: isEvery ? "1" : "0",
        page: String(page),
    }).toString()
    const list = useQuery({
        queryKey: ["addresses", "list", params],
        queryFn: () =>
            fetchAPI<{ rows: AddressRow[] }>(
                `${DASHBOARD_API_ENDPOINTS.addresses}?${params}`
            ),
        placeholderData: keepPreviousData,
    })
    const rows = list.data?.rows ?? []
    const total = rows[0]?.total ?? 0
    const open = rows.find(row => row.address === chosen)

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        setAddress(String(form.get("address") ?? "").trim())
        setPage(0)
    }

    return (
        <div className="space-y-5">
            <p className="max-w-prose text-sm text-muted-foreground">
                Có cảnh báo khi số tài khoản đăng nhập từ một IP trong 24 giờ
                vượt mức. Đổi mức này ở{" "}
                <Link
                    className="underline underline-offset-4"
                    href="/dashboard/game-config"
                >
                    Cấu hình game
                </Link>
                , mục alert_address_accounts. Hệ thống không tự khóa ai theo IP.
            </p>
            <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={handleSubmit}
            >
                <Field id="address" label="Tìm IP">
                    <Input
                        id="address"
                        name="address"
                        maxLength={45}
                        placeholder="Phần đầu của IP"
                    />
                </Field>
                <Button type="submit">Tìm</Button>
                <CheckField
                    label="Hiện cả IP chỉ có một tài khoản"
                    checked={isEvery}
                    onChange={value => {
                        setIsEvery(value)
                        setPage(0)
                    }}
                />
            </form>
            <Problem error={list.error} />
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.data && rows.length === 0 ? (
                <p className="text-muted-foreground">
                    Không có IP nào khớp trong 7 ngày qua.
                </p>
            ) : null}
            {rows.length > 0 ? (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>IP</TableHead>
                            <TableHead className="text-right">
                                Tài khoản, 24 giờ
                            </TableHead>
                            <TableHead className="text-right">
                                Tài khoản, 7 ngày
                            </TableHead>
                            <TableHead>Đăng nhập cuối</TableHead>
                            <TableHead>Trạng thái</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.map(row => (
                            <TableRow key={row.address}>
                                <TableCell>
                                    <button
                                        type="button"
                                        className="font-mono underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                                        onClick={() => setChosen(row.address)}
                                    >
                                        {row.address}
                                    </button>
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {formatNumber(row.accounts_day)}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {formatNumber(row.accounts_week)}
                                </TableCell>
                                <TableCell>
                                    {row.last_login
                                        ? formatTime(row.last_login)
                                        : "Không có trong 7 ngày"}
                                </TableCell>
                                <TableCell className="space-x-2">
                                    {row.blocked ? (
                                        <Badge variant="destructive">
                                            Đang khóa
                                        </Badge>
                                    ) : null}
                                    {row.passed ? (
                                        <Badge variant="secondary">
                                            Bỏ qua
                                        </Badge>
                                    ) : null}
                                    {row.is_public ? null : (
                                        <Badge variant="outline">
                                            Mạng nội bộ, không phải IP thật
                                        </Badge>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            ) : null}
            {total > PAGE_SIZE || page > 0 ? (
                <div className="flex items-center gap-3">
                    <Button
                        variant="outline"
                        disabled={page === 0}
                        onClick={() => setPage(page - 1)}
                    >
                        Trang trước
                    </Button>
                    <Button
                        variant="outline"
                        disabled={(page + 1) * PAGE_SIZE >= total}
                        onClick={() => setPage(page + 1)}
                    >
                        Trang sau
                    </Button>
                </div>
            ) : null}
            <Dialog
                open={open !== undefined}
                onOpenChange={isOpen => {
                    if (!isOpen) setChosen(null)
                }}
            >
                <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle className="font-mono">
                            {open?.address}
                        </DialogTitle>
                        <DialogDescription>
                            Tài khoản đã đăng nhập từ IP này trong 7 ngày qua
                        </DialogDescription>
                    </DialogHeader>
                    {open ? (
                        <AddressDetails key={open.address} row={open} />
                    ) : null}
                </DialogContent>
            </Dialog>
        </div>
    )
}
