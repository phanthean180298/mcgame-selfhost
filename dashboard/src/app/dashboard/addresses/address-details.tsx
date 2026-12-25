"use client"

import { type FormEvent, useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
    Field,
    formatNumber,
    formatTime,
    NumberField,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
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
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    type AddressAccount,
    type AddressRow,
    type AddressRule,
    MAX_BLOCK_HOURS,
    MAX_NOTE,
    type RuleKind,
} from "@/lib/watch"
import { fetchAPI } from "@/services/api"

const DEFAULT_BLOCK_HOURS = 24

function useRefresh() {
    const queryClient = useQueryClient()
    return () => {
        void queryClient.invalidateQueries({ queryKey: ["addresses"] })
        void queryClient.invalidateQueries({ queryKey: ["alerts"] })
    }
}

function RuleLine({ title, rule }: { title: string; rule: AddressRule }) {
    const refresh = useRefresh()
    const end = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.addressRule(rule.id), {
                method: "DELETE",
            }),
        onSettled: refresh,
    })
    return (
        <div className="flex flex-wrap items-center gap-3 text-sm">
            <p>
                <strong>{title}</strong>
                {rule.until
                    ? ` đến ${formatTime(rule.until)}`
                    : ", không thời hạn"}
                . Lý do: {rule.reason}. Người đặt: {rule.by}
            </p>
            <Button
                variant="outline"
                size="sm"
                disabled={end.isPending}
                onClick={() => end.mutate()}
            >
                Gỡ
            </Button>
            <Problem error={end.error} />
        </div>
    )
}

function RuleForm({ row }: { row: AddressRow }) {
    const refresh = useRefresh()
    const [kind, setKind] = useState<RuleKind>("pass")
    const [hours, setHours] = useState(DEFAULT_BLOCK_HOURS)
    const [reason, setReason] = useState("")
    const save = useMutation({
        mutationFn: () =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.addresses, {
                method: "POST",
                body: JSON.stringify({
                    address: row.address,
                    kind,
                    hours: kind === "block" ? hours : null,
                    reason,
                }),
            }),
        onSuccess: () => {
            setReason("")
            refresh()
        },
    })

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        save.mutate()
    }

    return (
        <form className="space-y-3" onSubmit={handleSubmit}>
            <div className="grid gap-3 sm:grid-cols-3">
                <Field id="rule-kind" label="Việc cần làm">
                    <select
                        id="rule-kind"
                        className={SELECT_CLASS}
                        value={kind}
                        onChange={event =>
                            setKind(event.target.value as RuleKind)
                        }
                    >
                        <option value="pass">Bỏ qua, không cảnh báo</option>
                        <option value="block" disabled={!row.is_public}>
                            Khóa đăng nhập từ IP này
                        </option>
                    </select>
                </Field>
                {kind === "block" ? (
                    <NumberField
                        id="rule-hours"
                        label={`Số giờ khóa (tối đa ${MAX_BLOCK_HOURS})`}
                        value={hours}
                        onChange={setHours}
                    />
                ) : null}
                <Field id="rule-reason" label="Lý do">
                    <Input
                        id="rule-reason"
                        value={reason}
                        maxLength={MAX_NOTE}
                        placeholder="Ví dụ: quán net, người nhà"
                        required
                        onChange={event => setReason(event.target.value)}
                    />
                </Field>
            </div>
            {kind === "block" ? (
                <p className="max-w-prose text-sm text-muted-foreground">
                    Mọi người dùng chung IP này đều không đăng nhập được, kể cả
                    người không liên quan. Mạng di động và quán net thường dùng
                    chung một IP. Người đang chơi không bị đẩy ra.
                </p>
            ) : null}
            <Problem error={save.error} />
            <Button
                type="submit"
                variant={kind === "block" ? "destructive" : "default"}
                disabled={save.isPending || !reason.trim()}
            >
                {kind === "block" ? "Khóa IP" : "Thêm vào danh sách bỏ qua"}
            </Button>
        </form>
    )
}

export function AddressDetails({ row }: { row: AddressRow }) {
    const accounts = useQuery({
        queryKey: ["addresses", "accounts", row.address],
        queryFn: () =>
            fetchAPI<{ rows: AddressAccount[] }>(
                DASHBOARD_API_ENDPOINTS.addressAccounts(row.address)
            ),
    })

    return (
        <div className="space-y-5">
            {row.passed ? (
                <RuleLine title="Đang bỏ qua" rule={row.passed} />
            ) : null}
            {row.blocked ? (
                <RuleLine title="Đang khóa" rule={row.blocked} />
            ) : null}
            <Problem error={accounts.error} />
            {accounts.isLoading ? <p role="status">Đang tải…</p> : null}
            {accounts.data ? (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Tài khoản</TableHead>
                            <TableHead>Nhân vật</TableHead>
                            <TableHead className="text-right">
                                Lần đăng nhập, 7 ngày
                            </TableHead>
                            <TableHead>Lần cuối</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {accounts.data.rows.map(account => (
                            <TableRow key={account.account_id}>
                                <TableCell>
                                    {account.username}
                                    {account.is_banned ? " (đang khóa)" : ""}
                                </TableCell>
                                <TableCell className="whitespace-normal">
                                    {account.characters.length === 0
                                        ? "Chưa có"
                                        : account.characters.map(one => (
                                              <Link
                                                  key={one.id}
                                                  className="mr-3 underline underline-offset-4"
                                                  href={`/dashboard/players/${one.id}`}
                                              >
                                                  {one.name}
                                              </Link>
                                          ))}
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                    {formatNumber(account.logins)}
                                </TableCell>
                                <TableCell>
                                    {formatTime(account.last_login)}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            ) : null}
            <RuleForm row={row} />
        </div>
    )
}
