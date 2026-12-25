"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { OrderForm } from "./order-form"
import {
    formatNumber,
    formatTime,
    Problem,
} from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { confirmWithReason } from "@/lib/admin/reason-prompt"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { CHANNELS } from "@/lib/donate"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = ["donate-orders"]

type Order = {
    id: number
    amount_vnd: number
    donate: number
    coin: number
    channel: string
    transaction_code: string
    note: string
    created_by: string
    created_at: string
    reversed_at: string | null
    reversed_by: string | null
    reverse_reason: string | null
    accounts: { username: string } | null
}

type Orders = { orders: Order[]; isEnabled: boolean; isTestOnly: boolean }

function OrderTable({ orders }: { orders: Order[] }) {
    const queryClient = useQueryClient()
    const reverse = useMutation({
        mutationFn: async (orderId: number) => {
            const reason = await confirmWithReason("reverse_donate")
            return fetchAPI<{ donateOwed: number; coinOwed: number }>(
                DASHBOARD_API_ENDPOINTS.donateReverse(orderId),
                { method: "POST", body: JSON.stringify({ reason }) }
            )
        },
        onSuccess: () =>
            void queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })
    if (orders.length === 0) {
        return <p className="text-muted-foreground">Chưa có phiếu nào.</p>
    }
    return (
        <div className="space-y-3">
            <Problem error={reverse.error} />
            {reverse.isSuccess ? (
                <p role="status">
                    Đã đảo phiếu. Người chơi còn thiếu{" "}
                    {formatNumber(reverse.data.donateOwed)} donate và{" "}
                    {formatNumber(reverse.data.coinOwed)} coin vì đã tiêu, lần
                    thêm sau sẽ trừ trước.
                </p>
            ) : null}
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Phiếu</TableHead>
                        <TableHead>Tài khoản</TableHead>
                        <TableHead className="text-right">Số tiền</TableHead>
                        <TableHead className="text-right">
                            Donate / coin
                        </TableHead>
                        <TableHead>Kênh, mã giao dịch</TableHead>
                        <TableHead>Người nhập</TableHead>
                        <TableHead>Tình trạng</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {orders.map(order => (
                        <TableRow key={order.id}>
                            <TableCell>
                                {order.id}
                                <br />
                                {formatTime(order.created_at)}
                            </TableCell>
                            <TableCell>{order.accounts?.username}</TableCell>
                            <TableCell className="text-right tabular-nums">
                                {formatNumber(order.amount_vnd)} đ
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                                {formatNumber(order.donate)} /{" "}
                                {formatNumber(order.coin)}
                            </TableCell>
                            <TableCell className="whitespace-normal">
                                {CHANNELS[order.channel]}:{" "}
                                {order.transaction_code}
                                {order.note ? ` (${order.note})` : ""}
                            </TableCell>
                            <TableCell>{order.created_by}</TableCell>
                            <TableCell className="whitespace-normal">
                                {order.reversed_at ? (
                                    `Đã đảo: ${order.reverse_reason}`
                                ) : (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={reverse.isPending}
                                        onClick={() => reverse.mutate(order.id)}
                                    >
                                        Đảo phiếu
                                    </Button>
                                )}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    )
}

export default function DonatePage() {
    const queryClient = useQueryClient()
    const { data, error, isLoading } = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () => fetchAPI<Orders>(DASHBOARD_API_ENDPOINTS.donateOrders),
    })
    const toggle = useMutation({
        mutationFn: (isEnabled: boolean) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.donateSwitch, {
                method: "PUT",
                body: JSON.stringify({ isEnabled }),
            }),
        onSuccess: () =>
            void queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })

    if (isLoading) return <p role="status">Đang tải…</p>
    if (error || !data) return <Problem error={error} />
    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Công tắc donate</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    <label className="flex items-center gap-3">
                        <Switch
                            checked={data.isEnabled}
                            disabled={toggle.isPending}
                            onCheckedChange={isOn => toggle.mutate(isOn)}
                        />
                        {data.isEnabled ? "Đang bật" : "Đang tắt"}
                    </label>
                    <p className="text-sm text-muted-foreground">
                        Khi tắt: không thêm donate, không đổi coin, không nhận
                        quà mốc, không mua ở shop donate. Vẫn đảo được phiếu.
                    </p>
                    {data.isTestOnly ? (
                        <p className="text-sm">
                            Đăng nhập hai bước đang tắt, nên chỉ dùng được kênh
                            Thử nghiệm. Phiếu thử không tính vào doanh thu.
                        </p>
                    ) : null}
                    <Problem error={toggle.error} />
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Thêm donate</CardTitle>
                </CardHeader>
                <CardContent>
                    <OrderForm isTestOnly={data.isTestOnly} />
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>100 phiếu gần nhất</CardTitle>
                </CardHeader>
                <CardContent>
                    <OrderTable orders={data.orders} />
                </CardContent>
            </Card>
        </div>
    )
}
