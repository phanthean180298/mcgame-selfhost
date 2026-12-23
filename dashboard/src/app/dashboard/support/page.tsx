"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import {
    RequestCard,
    type SupportRequest,
} from "@/app/dashboard/support/request-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import { fetchAPI } from "@/services/api"

const QUERY_KEY = "support-requests"
const TABS = [
    { status: "open", label: "Waiting" },
    { status: "answered", label: "Answered" },
] as const

export default function SupportPage() {
    const queryClient = useQueryClient()
    const [status, setStatus] = useState<"open" | "answered">("open")
    const list = useQuery({
        queryKey: [QUERY_KEY, status],
        queryFn: () =>
            fetchAPI<{ requests: SupportRequest[] }>(
                `${DASHBOARD_API_ENDPOINTS.support}?status=${status}`
            ),
        refetchInterval: 30_000,
    })
    const send = useMutation({
        mutationFn: (body: { id: number; answer: string }) =>
            fetchAPI(DASHBOARD_API_ENDPOINTS.support, {
                method: "POST",
                body: JSON.stringify(body),
            }),
        onSuccess: () => {
            toast.success("Answer sent by mail")
            void queryClient.invalidateQueries({ queryKey: [QUERY_KEY] })
        },
        onError: error => toast.error(error.message),
    })

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Support requests</CardTitle>
                <div className="flex gap-2">
                    {TABS.map(tab => (
                        <Button
                            key={tab.status}
                            size="sm"
                            aria-pressed={status === tab.status}
                            variant={
                                status === tab.status ? "default" : "outline"
                            }
                            onClick={() => setStatus(tab.status)}
                        >
                            {tab.label}
                        </Button>
                    ))}
                </div>
            </CardHeader>
            <CardContent>
                {list.isLoading ? <p role="status">Loading requests…</p> : null}
                {list.error ? (
                    <p role="alert" className="text-destructive">
                        {list.error.message}
                    </p>
                ) : null}
                {list.data?.requests.length === 0 ? (
                    <p className="text-muted-foreground">No request here.</p>
                ) : null}
                {list.data?.requests.map(request => (
                    <RequestCard
                        key={request.id}
                        request={request}
                        isSending={send.isPending}
                        onAnswer={answer =>
                            send.mutate({ id: request.id, answer })
                        }
                    />
                ))}
            </CardContent>
        </Card>
    )
}
