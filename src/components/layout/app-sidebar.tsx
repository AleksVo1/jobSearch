"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BellIcon,
  CompassIcon,
  BriefcaseBusinessIcon,
  DatabaseIcon,
  EyeOffIcon,
  FileTextIcon,
  FileUpIcon,
  GraduationCapIcon,
  LanguagesIcon,
  LayoutDashboardIcon,
  Link2Icon,
  SearchIcon,
  Settings2Icon,
} from "lucide-react";

import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/components/providers/language-provider";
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
  { title: "Applications", href: "/applications", icon: BriefcaseBusinessIcon },
  { title: "Hidden Jobs", href: "/hidden", icon: EyeOffIcon },
];

const profileNav = [
  { title: "HR Agent", href: "/hr-agent", icon: CompassIcon },
  { title: "My Resume", href: "/resume", icon: FileTextIcon },
  { title: "Resume Builder", href: "/resume-builder", icon: FileUpIcon },
  { title: "QA Knowledge Base", href: "/qa-knowledge-base", icon: GraduationCapIcon },
  { title: "SQL Trainer", href: "/sql-trainer", icon: DatabaseIcon },
  { title: "English Learning", href: "/english-learning", icon: LanguagesIcon },
];

const systemNav = [
  { title: "Job Sources", href: "/sources", icon: Link2Icon },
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
      {label ? <SidebarGroupLabel className="px-2 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-slate-500 group-data-[collapsible=icon]:hidden">{label}</SidebarGroupLabel> : null}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                isActive={pathname === item.href}
                render={<Link href={item.href} prefetch={false} />}
                tooltip={item.title}
                onClick={onNavigate}
                className="h-10 rounded-2xl px-3 text-[0.92rem] text-slate-700 transition-all duration-150 data-[active=true]:bg-slate-900 data-[active=true]:text-white data-[active=true]:shadow-sm hover:bg-white/80"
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
  const { t } = useLanguage();

  const localizedSections = [
    { label: "", items: primaryNav.map((item) => ({ ...item, title: t(`nav.${item.title === "Job Feed" ? "jobFeed" : item.title.toLowerCase()}`) })) },
    { label: "", items: jobManagementNav.map((item) => ({ ...item, title: t(`nav.${item.title === "Hidden Jobs" ? "hiddenJobs" : item.title.toLowerCase()}`) })) },
    { label: "", items: profileNav.map((item) => ({ ...item, title: t(`nav.${item.title === "HR Agent" ? "hrAgent" : item.title === "My Resume" ? "myResume" : item.title === "Resume Builder" ? "resumeBuilder" : item.title === "QA Knowledge Base" ? "qaKnowledgeBase" : item.title === "English Learning" ? "englishLearning" : "sqlTrainer"}`) })) },
    { label: "", items: systemNav.map((item) => ({ ...item, title: t(`nav.${item.title === "Job Sources" ? "jobSources" : "settings"}`) })) },
  ];

  const handleNavigate = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-3 px-3 py-3 group-data-[collapsible=icon]:px-2">
        <div className="rounded-[1.35rem] border border-white/80 bg-white/86 p-3 shadow-sm group-data-[collapsible=icon]:p-2.5">
          <div className="flex items-center justify-between gap-3 group-data-[collapsible=icon]:justify-center">
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <h2 className="mt-1 text-sm font-semibold text-slate-950">{t("nav.menu")}</h2>
            </div>
            <SidebarTrigger className="rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm transition-none" />
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-2 px-2 pb-4">
        {localizedSections.map((section) => (
          <SidebarSection key={section.items[0]?.href} label={section.label} items={section.items} pathname={pathname} onNavigate={handleNavigate} />
        ))}
      </SidebarContent>

      <SidebarFooter className="px-3 pb-4 group-data-[collapsible=icon]:px-2">
        <Separator className="bg-slate-200/80" />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
