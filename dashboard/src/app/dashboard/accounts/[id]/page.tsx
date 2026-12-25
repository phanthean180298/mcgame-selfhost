"use client"

import { type ReactNode, use } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"

import {
    formatNumber,
    formatTime,
    Problem,
} from "@/components/donate/form-parts"
import { Badge } from "@/components/ui/badge"
import {
    type AccountOverview,
    ASSETS,
    LEDGER_REASONS,
} from "@/lib/accounts"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { describeEvidence, KIND_LABELS, STATUS_LABELS } from "@/lib/watch"
import { fetchAPI } from "@/services/api"

const LINK = "underline underline-offset-4"

type Line = { key: string | number; main: ReactNode; side: ReactNode }

function Lines({
    title,
    empty,
    lines,
}: {
    title: string
    empty: string
    lines: Line[]
}) {
    return (
        <section className="space-y-2">
            <h2 className="text-lg font-semibold">{title}</h2>
            {lines.length === 0 ? (
                <p className="text-sm text-muted-foreground">{empty}</p>
            ) : (
                <ul className="divide-y">
                    {lines.map(line => (
                        <li
                            key={line.key}
                            className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-2 text-sm"
                        >
                            <span>{line.main}</span>
                            <span className="text-muted-foreground">
                                {line.side}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

function banText(account: AccountOverview["account"]): string {
    const reason = account.ban_reason ? `: ${account.ban_reason}` : ""
    const until = account.ban_expiry
        ? `, đến ${formatTime(account.ban_expiry)}`
        : ", không có hạn"
    return `Đang bị khóa${reason}${until}`
}

function mailState(mail: AccountOverview["mails"][number]): string {
    if (mail.claimed_at) return "đã nhận quà"
    return mail.read_at ? "đã đọc" : "chưa đọc"
}

function Details({ data }: { data: AccountOverview }) {
    const { account } = data
    return (
        <div className="space-y-8">
            <header className="space-y-1">
                <h1 className="text-2xl font-semibold">{account.username}</h1>
                <p className="font-mono text-sm text-muted-foreground">
                    {account.id}
                </p>
                <p className="text-sm">
                    {`Tạo lúc ${formatTime(account.created_at)}. `}
                    {account.last_login
                        ? `Đăng nhập cuối ${formatTime(account.last_login)}.`
                        : "Chưa đăng nhập."}
                </p>
                {account.is_banned ? (
                    <Badge variant="destructive">{banText(account)}</Badge>
                ) : null}
            </header>
            <Lines
                title="Nhân vật"
                empty="Chưa tạo nhân vật."
                lines={data.characters.map(one => ({
                    key: one.id,
                    main: (
                        <Link
                            className={LINK}
                            href={`/dashboard/players/${one.id}`}
                        >
                            {one.name}
                        </Link>
                    ),
                    side: `Cấp ${one.level ?? "?"}${one.last_active ? `, hoạt động ${formatTime(one.last_active)}` : ""}`,
                }))}
            />
            <Lines
                title="IP gần đây"
                empty="Chưa ghi nhận IP nào."
                lines={data.addresses.map(one => ({
                    key: one.address,
                    main: <span className="font-mono">{one.address}</span>,
                    side: `${formatNumber(one.logins)} lần vào, ${formatNumber(one.failed)} lần sai, cuối ${formatTime(one.last_login)}`,
                }))}
            />
            <Lines
                title="Cảnh báo"
                empty="Không có cảnh báo."
                lines={data.alerts.map(one => ({
                    key: one.id,
                    main: (
                        <>
                            {`${KIND_LABELS[one.kind]}. ${describeEvidence(one.kind, one.evidence).join(". ")}`}
                            {one.address ? ` (${one.address})` : ""}
                        </>
                    ),
                    side: `${STATUS_LABELS[one.status]}, ${formatTime(one.last_seen)}`,
                }))}
            />
            <Lines
                title={`Donate: còn ${formatNumber(data.donate?.donate ?? 0)} donate và ${formatNumber(data.donate?.coin ?? 0)} coin`}
                empty="Chưa có giao dịch."
                lines={data.ledger.map(one => ({
                    key: one.id,
                    main: `${LEDGER_REASONS[one.reason] ?? one.reason}: ${one.amount > 0 ? "+" : ""}${formatNumber(one.amount)} ${ASSETS[one.asset] ?? one.asset}`,
                    side: `còn ${formatNumber(one.balance)}, ${formatTime(one.created_at)}`,
                }))}
            />
            <Lines
                title="Thư gần đây"
                empty="Chưa có thư."
                lines={data.mails.map(one => ({
                    key: one.id,
                    main: [
                        `${one.character}: ${one.title}`,
                        one.money > 0 ? `${formatNumber(one.money)} bạc` : "",
                        one.gold > 0 ? `${formatNumber(one.gold)} vàng` : "",
                        one.has_item ? "có vật phẩm" : "",
                    ]
                        .filter(Boolean)
                        .join(", "),
                    side: `${mailState(one)}, ${formatTime(one.created_at)}`,
                }))}
            />
            <Lines
                title="Lần bị khóa"
                empty="Chưa bị khóa lần nào."
                lines={data.bans.map(one => ({
                    key: one.id,
                    main: `${one.action === "ban_account" ? "Khóa" : "Mở khóa"}${one.reason ? `: ${one.reason}` : ""}`,
                    side: `${one.actor}, ${formatTime(one.created_at)}`,
                }))}
            />
        </div>
    )
}

export default function AccountPage({
    params,
}: {
    params: Promise<{ id: string }>
}) {
    const { id } = use(params)
    const account = useQuery({
        queryKey: ["accounts", "one", id],
        queryFn: () =>
            fetchAPI<AccountOverview>(DASHBOARD_API_ENDPOINTS.account(id)),
    })
    return (
        <div className="space-y-5">
            <Link className={`text-sm ${LINK}`} href="/dashboard/accounts">
                Về danh sách tài khoản
            </Link>
            <Problem error={account.error} />
            {account.isLoading ? <p role="status">Đang tải…</p> : null}
            {account.data ? <Details data={account.data} /> : null}
        </div>
    )
}
