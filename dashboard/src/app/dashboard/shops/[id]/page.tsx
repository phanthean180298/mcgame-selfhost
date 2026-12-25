import { notFound } from "next/navigation"

import { ShopGoods } from "./shop-goods"

type ShopPageProps = { params: Promise<{ id: string }> }

export default async function ShopPage({ params }: ShopPageProps) {
    const id = Number((await params).id)
    if (!Number.isInteger(id) || id < -1) notFound()
    return <ShopGoods shop={id} />
}
