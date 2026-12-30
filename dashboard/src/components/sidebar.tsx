"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
    BellRing,
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    ChartColumn,
    ChartNoAxesColumn,
    ChevronLeft,
    ChevronRight,
    DatabaseBackup,
    Gem,
    Gift,
    Globe,
    HandCoins,
    LifeBuoy,
    type LucideIcon,
    Mail,
    Megaphone,
    Medal,
    Newspaper,
    Percent,
    MapPin,
    Network,
    Package,
    PackageOpen,
    PawPrint,
    PersonStanding,
    Pickaxe,
    ScrollText,
    Settings,
    Shield,
    ShoppingCart,
    Skull,
    Swords,
    Ticket,
    Trophy,
    UserCog,
    Users,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
    isNavItemActive,
    NAV_GROUPS,
    type NavItem,
} from "@/constants/navigation"
import { cn } from "@/lib/utils"

const ICONS: Readonly<Record<string, LucideIcon>> = {
    "/dashboard": Network,
    "/dashboard/activities": CalendarDays,
    "/dashboard/events": CalendarClock,
    "/dashboard/npcs": PersonStanding,
    "/dashboard/backup": DatabaseBackup,
    "/dashboard/donate": HandCoins,
    "/dashboard/coin-milestones": Trophy,
    "/dashboard/donate-shop": Gem,
    "/dashboard/donate-report": ChartColumn,
    "/dashboard/boss-loot": Skull,
    "/dashboard/box-items": PackageOpen,
    "/dashboard/creatures": PawPrint,
    "/dashboard/daily-signin-rewards": CalendarCheck,
    "/dashboard/economy": ChartNoAxesColumn,
    "/dashboard/game-config": Settings,
    "/dashboard/gathering": Pickaxe,
    "/dashboard/gift-codes": Ticket,
    "/dashboard/gifts": Gift,
    "/dashboard/accounts": UserCog,
    "/dashboard/addresses": Globe,
    "/dashboard/alerts": BellRing,
    "/dashboard/announcements": Megaphone,
    "/dashboard/rankings": Medal,
    "/dashboard/rates": Percent,
    "/dashboard/shops": ShoppingCart,
    "/dashboard/site-posts": Newspaper,
    "/dashboard/gm-log": ScrollText,
    "/dashboard/items": Package,
    "/dashboard/loot": Swords,
    "/dashboard/mail": Mail,
    "/dashboard/players": Users,
    "/dashboard/scene-items": MapPin,
    "/dashboard/support": LifeBuoy,
}

type SidebarProps = {
    adminUser: string
}

export function Sidebar({ adminUser }: SidebarProps) {
    const pathname = usePathname()
    const [collapsed, setCollapsed] = useState(false)

    return (
        <div
            className={cn(
                "flex flex-col border-r bg-card transition-all duration-300",
                collapsed ? "w-16" : "w-64"
            )}
        >
            <div className="flex h-16 items-center justify-between border-b px-4">
                {!collapsed ? (
                    <div className="flex items-center gap-2">
                        <Shield className="h-6 w-6 text-primary" />
                        <span className="text-lg font-bold">Quản trị game</span>
                    </div>
                ) : null}
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setCollapsed(current => !current)}
                    className="h-8 w-8"
                    aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
                >
                    {collapsed ? (
                        <ChevronRight className="h-4 w-4" />
                    ) : (
                        <ChevronLeft className="h-4 w-4" />
                    )}
                </Button>
            </div>

            <nav
                aria-label="Menu quản trị"
                className="flex-1 space-y-4 overflow-y-auto p-2 pb-8 [mask-image:linear-gradient(to_bottom,black_calc(100%-2rem),transparent)]"
            >
                {NAV_GROUPS.map(group => (
                    <section key={group.title} aria-label={group.title}>
                        {!collapsed ? (
                            <h2 className="px-3 pb-1 text-xs font-semibold text-muted-foreground">
                                {group.title}
                            </h2>
                        ) : null}
                        {group.items.map(item => (
                            <NavEntry
                                key={item.href}
                                item={item}
                                isActive={isNavItemActive(pathname, item.href)}
                                collapsed={collapsed}
                            />
                        ))}
                    </section>
                ))}
            </nav>

            <div className="border-t p-4">
                {!collapsed ? (
                    <div className="text-xs text-muted-foreground">
                        <p>Đang đăng nhập:</p>
                        <p className="font-medium text-foreground">
                            {adminUser}
                        </p>
                    </div>
                ) : null}
            </div>
        </div>
    )
}

type NavEntryProps = {
    item: NavItem
    isActive: boolean
    collapsed: boolean
}

function NavEntry({ item, isActive, collapsed }: NavEntryProps) {
    const Icon = ICONS[item.href] ?? Shield

    return (
        <Link
            href={item.href}
            title={collapsed ? item.title : undefined}
            aria-label={collapsed ? item.title : undefined}
            aria-current={isActive ? "page" : undefined}
            className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                collapsed && "justify-center"
            )}
        >
            <Icon className="h-5 w-5 shrink-0" />
            {!collapsed ? <span>{item.title}</span> : null}
        </Link>
    )
}
