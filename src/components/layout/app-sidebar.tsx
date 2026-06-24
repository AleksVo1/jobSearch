"use client";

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
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

const primaryNav = [
  { title: "Home", href: "/dashboard", icon: LayoutDashboardIcon },
  { title: "Job Feed", href: "/vacancies", icon: SearchIcon },
  { title: "Notifications", href: "/notifications", icon: BellIcon },
];

const jobManagementNav = [
  { title: "Saved Jobs", href: "/saved", icon: BriefcaseBusinessIcon },
  { title: "Hidden Jobs", href: "/hidden", icon: EyeOffIcon },
];

const profileNav = [
  { title: "My Resume", href: "/resume", icon: FileTextIcon },
  { title: "Resume Builder", href: "/resume-builder", icon: FileUpIcon },
];

const systemNav = [
  { title: "Job Sources", href: "/sources", icon: Link2Icon },
  { title: "Greenhouse Boards", href: "/greenhouse-companies", icon: Building2Icon },
  { title: "Parser Runs", href: "/parser-runs", icon: ShieldCheckIcon },
  { title: "Settings", href: "/settings", icon: Settings2Icon },
];

function SidebarSection({
  label,
  items,
  pathname,
  onNavigate,
}: {
  label: string;
  items: Array<{ title: string; href: string; icon: typeof LayoutDashboardIcon }>;
  pathname: string;
  onNavigate: () => void;
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="px-2 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-slate-500">
        {label}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                isActive={pathname === item.href}
                render={<Link href={item.href} />}
                tooltip={item.title}
                onClick={onNavigate}
                className="h-11 rounded-2xl px-3 text-[0.95rem] text-slate-700 transition-all data-[active=true]:bg-slate-900 data-[active=true]:text-white data-[active=true]:shadow-sm hover:bg-white/80"
              >
                <item.icon />
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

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
        <div className="rounded-[1.5rem] border border-white/80 bg-white/86 p-3 shadow-sm group-data-[collapsible=icon]:px-2.5 group-data-[collapsible=icon]:py-3">
          <div className="flex items-start justify-between gap-3 group-data-[collapsible=icon]:justify-center">
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                QA Career Hub
              </p>
              <h2 className="mt-1 text-sm font-semibold text-slate-950">
                Job Search Control Center
              </h2>
            </div>
            <SidebarTrigger className="rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2 group-data-[collapsible=icon]:hidden">
            <Badge className="rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
              Match-first
            </Badge>
            <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">
              Connected Sources
            </Badge>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-2 px-2 pb-4">
        <SidebarSection
          label="Main Menu"
          items={primaryNav}
          pathname={pathname}
          onNavigate={handleNavigate}
        />
        <SidebarSection
          label="Job Management"
          items={jobManagementNav}
          pathname={pathname}
          onNavigate={handleNavigate}
        />
        <SidebarSection
          label="Profile & Data"
          items={profileNav}
          pathname={pathname}
          onNavigate={handleNavigate}
        />
        <SidebarSection
          label="Manage Integrations"
          items={systemNav}
          pathname={pathname}
          onNavigate={handleNavigate}
        />
      </SidebarContent>

      <SidebarFooter className="px-3 pb-4 group-data-[collapsible=icon]:px-2">
        <Separator className="bg-slate-200/80" />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
