"use client"

import { GiftSets } from "@/app/dashboard/gifts/gift-sets"
import { GiftSources } from "@/app/dashboard/gifts/gift-sources"
import { PlanList } from "@/app/dashboard/gifts/plan-list"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function GiftsPage() {
    return (
        <Tabs defaultValue="sources" className="space-y-5">
            <TabsList>
                <TabsTrigger value="sources">Nguồn quà</TabsTrigger>
                <TabsTrigger value="plans">Ước nguyện và quà rút</TabsTrigger>
                <TabsTrigger value="sets">Bộ quà từ nguồn online</TabsTrigger>
            </TabsList>
            <TabsContent value="sources">
                <GiftSources />
            </TabsContent>
            <TabsContent value="plans">
                <PlanList />
            </TabsContent>
            <TabsContent value="sets">
                <GiftSets />
            </TabsContent>
        </Tabs>
    )
}
