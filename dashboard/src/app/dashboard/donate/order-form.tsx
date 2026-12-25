"use client"

import { type FormEvent, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { AccountSearch, type DonateAccount } from "./account-search"
import {
    Field,
    formatNumber,
    NumberField,
    Problem,
    SELECT_CLASS,
} from "@/components/donate/form-parts"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import {
    CHANNELS,
    checkOrder,
    isOrderAmount,
    type OrderRequest,
    orderValue,
} from "@/lib/donate"
import { fetchAPI } from "@/services/api"

export function OrderForm({ isTestOnly }: { isTestOnly: boolean }) {
    const queryClient = useQueryClient()
    const [account, setAccount] = useState<DonateAccount | null>(null)
    const [amountVnd, setAmountVnd] = useState(0)
    const [channel, setChannel] = useState(isTestOnly ? "test" : "bank")
    const [transactionCode, setTransactionCode] = useState("")
    const [note, setNote] = useState("")
    const [problem, setProblem] = useState<Error | null>(null)
    const [pending, setPending] = useState<OrderRequest | null>(null)

    const add = useMutation({
        mutationFn: (order: OrderRequest) =>
            fetchAPI<{ orderId: number }>(DASHBOARD_API_ENDPOINTS.donateOrders, {
                method: "POST",
                body: JSON.stringify(order),
            }),
        onSuccess: () => {
            setAccount(null)
            setAmountVnd(0)
            setTransactionCode("")
            setNote("")
            for (const key of ["donate-orders", "donate-accounts"]) {
                void queryClient.invalidateQueries({ queryKey: [key] })
            }
        },
    })

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        add.reset()
        const checked = checkOrder({
            accountId: account?.id,
            amountVnd,
            channel,
            transactionCode,
            note,
        })
        if ("problem" in checked) {
            setProblem(new Error(checked.problem))
            return
        }
        setProblem(null)
        setPending(checked.value)
    }

    const value = isOrderAmount(amountVnd) ? orderValue(amountVnd) : null
    const channels = Object.entries(CHANNELS).filter(
        ([key]) => !isTestOnly || key === "test"
    )

    return (
        <div className="space-y-6">
            <AccountSearch selected={account} onSelect={setAccount} />
            <form className="space-y-4" onSubmit={handleSubmit}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <NumberField
                        id="donate-amount"
                        label="Số tiền (đồng)"
                        value={amountVnd}
                        onChange={setAmountVnd}
                    />
                    <Field id="donate-channel" label="Kênh nhận">
                        <select
                            id="donate-channel"
                            className={SELECT_CLASS}
                            value={channel}
                            onChange={event => setChannel(event.target.value)}
                        >
                            {channels.map(([key, name]) => (
                                <option key={key} value={key}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field id="donate-code" label="Mã giao dịch">
                        <Input
                            id="donate-code"
                            value={transactionCode}
                            onChange={event =>
                                setTransactionCode(event.target.value)
                            }
                        />
                    </Field>
                    <Field id="donate-note" label="Ghi chú (không bắt buộc)">
                        <Input
                            id="donate-note"
                            value={note}
                            onChange={event => setNote(event.target.value)}
                        />
                    </Field>
                </div>
                <p>
                    {value
                        ? `Sẽ cộng ${formatNumber(value.donate)} donate và ${formatNumber(value.coin)} coin, đổi được ${formatNumber(value.gold)} vàng.`
                        : "Số tiền phải là bội số của 1.000 đ."}
                </p>
                <Problem error={problem ?? add.error} />
                {add.isSuccess ? (
                    <p role="status">Đã cộng, phiếu số {add.data.orderId}.</p>
                ) : null}
                <Button type="submit" disabled={add.isPending}>
                    Xem lại và cộng
                </Button>
            </form>
            <AlertDialog
                open={pending !== null}
                onOpenChange={isOpen => {
                    if (!isOpen) setPending(null)
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Cộng cho tài khoản {account?.username}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {value && pending
                                ? `${formatNumber(pending.amountVnd)} đ qua ${CHANNELS[pending.channel]}, mã ${pending.transactionCode}. Cộng ${formatNumber(value.donate)} donate và ${formatNumber(value.coin)} coin.`
                                : ""}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Quay lại</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                if (pending) add.mutate(pending)
                            }}
                        >
                            Cộng ngay
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    )
}
