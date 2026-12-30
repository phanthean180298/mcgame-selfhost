"use client"

import { useState } from "react"
import Link from "next/link"
import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { NumberSelect } from "@/app/dashboard/addresses/number-select"
import type { ChosenAccount } from "@/app/dashboard/addresses/transfer-list"
import {
    formatNumber,
    formatTime,
    Problem,
} from "@/components/donate/form-parts"
import { Pager } from "@/components/pager"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    amountText,
    type Funnel,
    funnelSigns,
    LEAST_GIVERS,
    TRANSFER_DAYS,
} from "@/lib/transfers"
import { PAGE_SIZE } from "@/lib/watch"
import { fetchAPI } from "@/services/api"

const LINK = "font-medium underline underline-offset-4"

export function FunnelList({
    onChoose,
}: {
    onChoose: (account: ChosenAccount) => void
}) {
    const [days, setDays] = useState(7)
    const [least, setLeast] = useState(2)
    const [page, setPage] = useState(0)
    const params = `days=${days}&least=${least}&page=${page}`
    const list = useQuery({
        queryKey: ["funnels", params],
        queryFn: () =>
            fetchAPI<{ rows: Funnel[] }>(
                `${DASHBOARD_API_ENDPOINTS.funnels}?${params}`
            ),
        placeholderData: keepPreviousData,
    })
    const rows = list.data?.rows ?? []

    return (
        <div className="space-y-5">
            <p className="max-w-prose text-sm text-muted-foreground">
                Tài khoản nhận đồ, bạc, vàng hoặc pet từ nhiều tài khoản khác.
                Đây chỉ là gợi ý để xem lại, hệ thống không tự khóa ai.
            </p>
            <div className="flex flex-wrap gap-3">
                <NumberSelect
                    id="funnel-days"
                    label="Trong"
                    unit="ngày qua"
                    value={days}
                    options={TRANSFER_DAYS}
                    onChange={value => {
                        setDays(value)
                        setPage(0)
                    }}
                />
                <NumberSelect
                    id="funnel-least"
                    label="Nhận từ ít nhất"
                    unit="tài khoản"
                    value={least}
                    options={LEAST_GIVERS}
                    onChange={value => {
                        setLeast(value)
                        setPage(0)
                    }}
                />
            </div>
            <Problem error={list.error} />
            {list.isLoading ? <p role="status">Đang tải…</p> : null}
            {list.isSuccess && rows.length === 0 ? (
                <p>Không có tài khoản nào như vậy.</p>
            ) : null}
            <ul className="divide-y border-y empty:hidden">
                {rows.map(row => (
                    <li key={row.account_id} className="space-y-2 py-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                className={LINK}
                                href={`/dashboard/accounts/${row.account_id}`}
                            >
                                {row.username}
                            </Link>
                            <span className="text-muted-foreground">
                                {row.characters
                                    .map(character => character.name)
                                    .join(", ")}
                            </span>
                            {row.is_banned ? (
                                <Badge variant="destructive">Đang khóa</Badge>
                            ) : null}
                            {row.same_address > 0 ? (
                                <Badge>Chung IP</Badge>
                            ) : null}
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="ml-auto"
                                onClick={() =>
                                    onChoose({
                                        id: row.account_id,
                                        name: row.username,
                                    })
                                }
                            >
                                Xem từng lần
                            </Button>
                        </div>
                        <p>
                            Nhận {amountText(row)} từ{" "}
                            {formatNumber(row.givers)} tài khoản, qua{" "}
                            {formatNumber(row.transfers)} lần. Lần cuối{" "}
                            {formatTime(row.last_at)}.
                        </p>
                        {row.money_back > 0 || row.gold_back > 0 ? (
                            <p>
                                Đã trả lại {formatNumber(row.money_back)} bạc và{" "}
                                {formatNumber(row.gold_back)} vàng.
                            </p>
                        ) : null}
                        {funnelSigns(row).map(sign => (
                            <p key={sign} className="font-medium">
                                {sign}.
                            </p>
                        ))}
                        <details>
                            <summary className="cursor-pointer text-sm">
                                Ai đã cho
                            </summary>
                            <ul className="mt-2 space-y-1 text-sm">
                                {row.giver_list.map(giver => (
                                    <li key={giver.account}>
                                        <Link
                                            className={LINK}
                                            href={`/dashboard/accounts/${giver.account}`}
                                        >
                                            {giver.username}
                                        </Link>
                                        : {amountText(giver)}
                                        {giver.same ? ", chung IP" : ""}
                                        {giver.one_way
                                            ? ", không nhận lại gì"
                                            : ""}
                                    </li>
                                ))}
                            </ul>
                        </details>
                    </li>
                ))}
            </ul>
            <Pager
                page={page}
                size={PAGE_SIZE}
                total={rows[0]?.total ?? 0}
                onChange={setPage}
            />
        </div>
    )
}
