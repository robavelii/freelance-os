"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { UserButton } from "@clerk/nextjs"
import {
  Briefcase,
  Clock,
  CreditCard,
  FileText,
  LayoutDashboard,
  Settings2,
  Users,
  type LucideIcon,
} from "lucide-react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

export type NavItem = { title: string; url: string; icon: LucideIcon }

/** Every destination in the app; the header's breadcrumb names pages from this list too. */
export const NAV_ITEMS: NavItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Clients", url: "/clients", icon: Users },
  { title: "Projects", url: "/projects", icon: Briefcase },
  { title: "Time Tracking", url: "/timer", icon: Clock },
  { title: "Invoices", url: "/invoices", icon: FileText },
  { title: "Expenses", url: "/expenses", icon: CreditCard },
  { title: "Settings", url: "/settings", icon: Settings2 },
]

/** The destination a path belongs to: /invoices/abc is under Invoices. */
export function navItemFor(pathname: string) {
  return NAV_ITEMS.find((item) => pathname === item.url || pathname.startsWith(`${item.url}/`))
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const current = navItemFor(pathname)

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="FreelanceOS">
              <Link href="/dashboard">
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-input)] bg-sidebar-primary text-sm font-semibold text-sidebar-primary-foreground"
                >
                  F
                </span>
                <span className="truncate text-[length:var(--text-md)] font-semibold tracking-[var(--tracking-display)] text-sidebar-accent-foreground">
                  FreelanceOS
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <nav aria-label="Main">
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const active = item === current
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                      <Link href={item.url} aria-current={active ? "page" : undefined}>
                        <item.icon aria-hidden="true" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <div className="flex items-center gap-4 p-2">
          <UserButton showName />
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
