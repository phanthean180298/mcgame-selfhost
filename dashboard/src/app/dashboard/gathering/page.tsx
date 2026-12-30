"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"

import { Problem } from "@/components/donate/form-parts"
import { ChangeHistory } from "@/components/game-data/change-history"
import { DASHBOARD_API_ENDPOINTS } from "@/lib/api/endpoints"
import type { DataChange } from "@/lib/bag-contents"
import { gatheringChanges, type GatheringState } from "@/lib/gathering"
import { fetchAPI } from "@/services/api"

import { GatheringEditor } from "./gathering-editor"

type Answer = {
    state: GatheringState
    changes: DataChange[]
    version: number
    origin: number
}

const KEY = ["gathering"]

export default function GatheringPage() {
    const queryClient = useQueryClient()
    const { data, error, isLoading } = useQuery({
        queryKey: KEY,
        queryFn: () => fetchAPI<Answer>(DASHBOARD_API_ENDPOINTS.gathering),
    })
    const refresh = () => queryClient.invalidateQueries({ queryKey: KEY })

    if (isLoading) return <p role="status">Đang tải…</p>
    if (!data) return <Problem error={error} />
    return (
        <div className="space-y-6">
            <GatheringEditor
                key={data.version}
                state={data.state}
                version={data.version}
                onSaved={refresh}
            />
            <ChangeHistory
                changes={data.changes}
                version={data.version}
                origin={data.origin}
                describe={change =>
                    gatheringChanges(
                        change.before as GatheringState,
                        change.after as GatheringState
                    ).map(line => <p key={line}>{line}</p>)
                }
                onDone={refresh}
            />
        </div>
    )
}
