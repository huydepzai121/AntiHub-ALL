"use client"

import * as React from "react"
import {
  IconChartBar,
  IconDashboard,
  IconListDetails,
  IconSettings,
  IconUserCircle
} from "@tabler/icons-react"
import { useTranslations } from "next-intl"
import { NavMain } from "@/components/nav-main"
import { NavSecondary } from "@/components/nav-secondary"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { getStoredUser } from "@/lib/api"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const t = useTranslations("nav")
  const [user, setUser] = React.useState({
    name: t("guest"),
    email: t("notLoggedIn"),
    avatar: "/logo_light.png",
  })

  const navMain = [
    {
      title: t("dashboard"),
      url: "/dashboard",
      icon: IconDashboard,
    },
    {
      title: t("accounts"),
      url: "/dashboard/accounts",
      icon: IconListDetails,
    },
    {
      title: t("analytics"),
      url: "/dashboard/analytics",
      icon: IconChartBar,
    }
  ]

  const navSecondary = [
    {
      title: t("settings"),
      url: "/dashboard/settings",
      icon: IconSettings,
    },
    {
      title: t("profile"),
      url: "/dashboard/profile",
      icon: IconUserCircle,
    }
  ]

  React.useEffect(() => {
    const storedUser = getStoredUser()
    if (storedUser) {
      setUser({
        name: storedUser.username,
        email: storedUser.username,
        avatar: storedUser.avatar_url || "/logo_light.png",
      })
    }
  }, [])

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <a href="/dashboard" className="flex items-center gap-2">
                <img
                  src="/logo_light.png"
                  alt="AntiHub Logo"
                  className="h-5 w-5"
                />
                <span className="text-base font-semibold">AntiHub</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} />
        <NavSecondary items={navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}
