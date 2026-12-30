"use client"

import { useDeferredValue, useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { Field, Problem } from "@/components/donate/form-parts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fetchAPI } from "@/services/api"

export type Thing = { id: number; name: string }

/** Finds one thing by name or number and hands it over. `path` must answer `{rows: Thing[]}` to `search`. */
export function ThingSearch({
    label,
    path,
    params = {},
    verb = "Chọn",
    isFocused = false,
    onPick,
}: {
    label: string
    path?: string
    params?: Record<string, string>
    verb?: string
    /** Takes the cursor as soon as it appears. */
    isFocused?: boolean
    onPick: (thing: Thing) => void
}) {
    const id = useId()
    const [search, setSearch] = useState("")
    const wanted = useDeferredValue(search.trim())
    const address = `${path ?? DASHBOARD_API_ENDPOINTS.giftOptions}?${new URLSearchParams({ ...params, search: wanted })}`
    const found = useQuery({
        queryKey: ["things", address],
        enabled: wanted.length > 0,
        queryFn: () => fetchAPI<{ rows: Thing[] }>(address),
    })
    const rows = wanted ? (found.data?.rows ?? []) : []

    return (
        <div className="space-y-2">
            <Field id={id} label={label}>
                <Input
                    id={id}
                    value={search}
                    placeholder="Gõ tên hoặc mã số"
                    autoComplete="off"
                    autoFocus={isFocused}
                    onChange={event => setSearch(event.target.value)}
                    onKeyDown={event => {
                        if (event.key === "Enter") event.preventDefault()
                    }}
                />
            </Field>
            <Problem error={found.error} />
            {found.isSuccess && wanted && rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    Không tìm thấy.
                </p>
            ) : null}
            {rows.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                    {rows.map(thing => (
                        <li key={thing.id}>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    onPick(thing)
                                    setSearch("")
                                }}
                            >
                                {verb} {thing.name} ({thing.id})
                            </Button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    )
}
