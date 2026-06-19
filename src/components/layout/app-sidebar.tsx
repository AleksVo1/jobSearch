"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BellIcon,
  BriefcaseBusinessIcon,
  Building2Icon,
  EyeOffIcon,
  FileTextIcon,
  FileUpIcon,
  LayoutDashboardIcon,
  Link2Icon,
  SearchIcon,
  Settings2Icon,
  ShieldCheckIcon,
} from "lucide-react";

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
  useSidebar,
} from "@/components/ui/sidebar";

const primaryNav = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboardIcon },
  { title: "Vacancies", href: "/vacancies", icon: SearchIcon },
  { title: "Notifications", href: "/notifications", icon: BellIcon },
  { title: "Saved", href: "/saved", icon: BriefcaseBusinessIcon },
  { title: "Hidden", href: "/hidden", icon: EyeOffIcon },
  { title: "Resume", href: "/resume", icon: FileTextIcon },
  { title: "Resume Builder", href: "/resume-builder", icon: FileUpIcon },
];

const systemNav = [
  { title: "Sources", href: "/sources", icon: Link2Icon },
  { title: "Greenhouse Boards", href: "/greenhouse-companies", icon: Building2Icon },
  { title: "Parser Runs", href: "/parser-runs", icon: ShieldCheckIcon },
  { title: "Settings", href: "/settings", icon: Settings2Icon },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  const handleNavigate = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-3 px-3 py-4 group-data-[collapsible=icon]:px-2">
        <div className="flex items-center gap-3 rounded-xl bg-sidebar-primary px-3 py-3 text-sidebar-primary-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/14 ring-1 ring-white/15 group-data-[collapsible=icon]:size-8">
            <Image
              src="/site-logo.png"
              alt="AI Resume Job Search Service"
              width={40}
              height={40}
              className="h-full w-full object-cover"
              priority
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold">
              AI Resume
            </span>
            <span className="truncate text-xs text-sidebar-primary-foreground/75">
              Job Search Service
            </span>
          </div>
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
                    isActive={pathname === item.href}
                    render={<Link href={item.href} />}
                    tooltip={item.title}
                    onClick={handleNavigate}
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
                    isActive={pathname === item.href}
                    render={<Link href={item.href} />}
                    tooltip={item.title}
                    onClick={handleNavigate}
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
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
