import Link from "next/link";
import {
  BellIcon,
  Building2Icon,
  BriefcaseBusinessIcon,
  EyeOffIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  Link2Icon,
  SearchIcon,
  Settings2Icon,
  ShieldCheckIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

const primaryNav = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
  { title: "Vacancies", href: "/vacancies", icon: SearchIcon },
  { title: "Notifications", href: "/notifications", icon: BellIcon },
  { title: "Saved", href: "/saved", icon: BriefcaseBusinessIcon },
  { title: "Hidden", href: "/hidden", icon: EyeOffIcon },
  { title: "Resume", href: "/resume", icon: FileTextIcon },
];

const systemNav = [
  { title: "Sources", href: "/sources", icon: Link2Icon },
  { title: "Greenhouse Boards", href: "/greenhouse-companies", icon: Building2Icon },
  { title: "Parser Runs", href: "/parser-runs", icon: ShieldCheckIcon },
  { title: "Settings", href: "/settings", icon: Settings2Icon },
];

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-3 px-3 py-4">
        <div className="flex items-center gap-3 rounded-xl bg-sidebar-primary px-3 py-3 text-sidebar-primary-foreground">
          <div className="flex size-10 items-center justify-center rounded-lg bg-white/14">
            <BriefcaseBusinessIcon />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">
              QA Job Search
            </span>
            <span className="text-xs text-sidebar-primary-foreground/80">
              Infrastructure stage
            </span>
          </div>
          <Badge variant="secondary">MVP</Badge>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {primaryNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    tooltip={item.title}
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {systemNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    tooltip={item.title}
                  >
                    <item.icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="px-3 pb-4">
        <Separator />
        <div className="flex flex-col gap-1 pt-3 text-xs text-sidebar-foreground/70">
          <span>Next.js 16 + Tailwind 4 + shadcn/ui</span>
          <span>Neon + Drizzle + OpenAI skeleton</span>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
