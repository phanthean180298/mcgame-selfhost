import { notFound } from "next/navigation"

import { RewardEditor } from "./table-editor"

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>
}) {
    const id = Number((await params).id)
    if (!Number.isSafeInteger(id) || id < 1) notFound()
    return <RewardEditor id={id} />
}
