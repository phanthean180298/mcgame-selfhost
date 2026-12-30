"use client"

import { useState } from "react"

import { AddressList } from "@/app/dashboard/addresses/address-list"
import { FunnelList } from "@/app/dashboard/addresses/funnel-list"
import {
    type ChosenAccount,
    TransferList,
} from "@/app/dashboard/addresses/transfer-list"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function AddressesPage() {
    const [tab, setTab] = useState("addresses")
    const [account, setAccount] = useState<ChosenAccount | null>(null)

    return (
        <Tabs value={tab} onValueChange={setTab} className="space-y-5">
            <TabsList>
                <TabsTrigger value="addresses">Chung IP</TabsTrigger>
                <TabsTrigger value="funnels">Dồn đồ về một nơi</TabsTrigger>
                <TabsTrigger value="transfers">Giao dịch và thư</TabsTrigger>
            </TabsList>
            <TabsContent value="addresses">
                <AddressList />
            </TabsContent>
            <TabsContent value="funnels">
                <FunnelList
                    onChoose={chosen => {
                        setAccount(chosen)
                        setTab("transfers")
                    }}
                />
            </TabsContent>
            <TabsContent value="transfers">
                <TransferList
                    key={account?.id ?? "all"}
                    account={account}
                    onClear={() => setAccount(null)}
                />
            </TabsContent>
        </Tabs>
    )
}
