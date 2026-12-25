"use client"

import { type FormEvent, useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { formatNumber, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { buildQueryString, fetchAPI } from "@/services/api"

export type DonateAccount = {
    id: string
    username: string
    characters: string[]
    donate: number
    coin: number
    donate_owed: number
    coin_owed: number
}

export function AccountSearch({
    selected,
    onSelect,
}: {
    selected: DonateAccount | null
    onSelect: (account: DonateAccount) => void
}) {
    const [text, setText] = useState("")
    const [search, setSearch] = useState("")
    const { data, error, isFetching } = useQuery({
        queryKey: ["donate-accounts", search],
        queryFn: () =>
            fetchAPI<{ accounts: DonateAccount[] }>(
                `${DASHBOARD_API_ENDPOINTS.donateAccounts}?${buildQueryString({ search })}`
            ),
        enabled: search.length >= 2,
    })

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setSearch(text.trim())
    }

    return (
        <div className="space-y-3">
            <form className="flex items-end gap-2" onSubmit={handleSubmit}>
                <div className="flex-1 space-y-1">
                    <Label htmlFor="donate-search">
                        Tên tài khoản hoặc tên nhân vật
                    </Label>
                    <Input
                        id="donate-search"
                        value={text}
                        onChange={event => setText(event.target.value)}
                    />
                </div>
                <Button type="submit" variant="outline" disabled={isFetching}>
                    Tìm
                </Button>
            </form>
            <Problem error={error} />
            {data && data.accounts.length === 0 ? (
                <p className="text-muted-foreground">Không tìm thấy.</p>
            ) : null}
            <ul className="space-y-2">
                {(data?.accounts ?? []).map(account => (
                    <li key={account.id}>
                        <Button
                            type="button"
                            variant={
                                account.id === selected?.id
                                    ? "default"
                                    : "outline"
                            }
                            aria-pressed={account.id === selected?.id}
                            className="h-auto w-full justify-start whitespace-normal py-2 text-left"
                            onClick={() => onSelect(account)}
                        >
                            {account.username} · nhân vật:{" "}
                            {account.characters.join(", ") || "chưa có"} · còn{" "}
                            {formatNumber(account.donate)} donate,{" "}
                            {formatNumber(account.coin)} coin
                        </Button>
                    </li>
                ))}
            </ul>
        </div>
    )
}
