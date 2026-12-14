"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenCheckIcon,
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
  ContactRoundIcon,
  SearchIcon,
  Settings2Icon,
} from "lucide-react";

import { WorkspacePreferencesFields } from "@/components/layout/workspace-preferences";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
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
];

const jobManagementNav = [
  { title: "Applications", href: "/applications", icon: BriefcaseBusinessIcon },
  { title: "Hidden Jobs", href: "/hidden", icon: EyeOffIcon },
  { title: "Job Search", href: "/qa-leads", icon: ContactRoundIcon },
];

const careerNav = [
  { title: "HR Agent", href: "/hr-agent", icon: CompassIcon },
  { title: "My Resume", href: "/resume", icon: FileTextIcon },
  { title: "Resume Builder", href: "/resume-builder", icon: FileUpIcon },
  { title: "QA Knowledge Base", href: "/qa-knowledge-base", icon: GraduationCapIcon },
  { title: "SQL Trainer", href: "/sql-trainer", icon: DatabaseIcon },
  { title: "English Learning", href: "/english-learning", icon: LanguagesIcon },
  { title: "ISTQB CTFL", href: "/istqb", icon: BookOpenCheckIcon },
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
    <SidebarGroup className="px-2 py-1.5">
      {label ? <SidebarGroupLabel className="h-7 px-2 text-xs font-medium tracking-normal text-muted-foreground group-data-[collapsible=icon]:hidden">{label}</SidebarGroupLabel> : null}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                isActive={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                render={<Link href={item.href} />}
                tooltip={item.title}
                onClick={onNavigate}
                className="h-11 rounded-lg px-2.5 text-sm text-sidebar-foreground transition-[background-color,color,transform] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.98] data-[active=true]:bg-primary data-[active=true]:font-medium data-[active=true]:text-primary-foreground hover:bg-sidebar-accent md:h-9"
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
  const { t, language } = useLanguage();

  const localizedSections = [
    { label: t("nav.mainMenu"), items: [...primaryNav, ...jobManagementNav].map((item) => ({ ...item, title: t(`nav.${item.title === "Job Feed" ? "jobFeed" : item.title === "Hidden Jobs" ? "hiddenJobs" : item.title === "Job Search" ? "qaLeads" : item.title.toLowerCase()}`) })) },
  { label: t("nav.profileData"), items: careerNav.map((item) => ({ ...item, title: t(`nav.${item.title === "Account" ? "account" : item.title === "HR Agent" ? "hrAgent" : item.title === "My Resume" ? "myResume" : item.title === "Resume Builder" ? "resumeBuilder" : item.title === "QA Knowledge Base" ? "qaKnowledgeBase" : item.title === "English Learning" ? "englishLearning" : item.title === "ISTQB CTFL" ? "istqbCtfl" : "sqlTrainer"}`) })) },
    { label: t("nav.manageIntegrations"), items: systemNav.map((item) => ({ ...item, title: t(`nav.${item.title === "Job Sources" ? "jobSources" : "settings"}`) })) },
  ];

  const handleNavigate = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-2.5 group-data-[collapsible=icon]:px-2">
        <div className="flex h-11 items-center gap-2.5 group-data-[collapsible=icon]:justify-center">
          <Link href="/" aria-label={language === "uk" ? "На головну" : "Back to home"} className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-sidebar-border bg-card p-1.5"><Image src="/jobsearch-mark.jpeg" alt="" width={32} height={32} className="size-full rounded-md object-cover" /></Link>
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden" data-native-i18n>
            <p className="truncate text-sm font-medium tracking-[-0.015em] text-sidebar-foreground">{t("header.title")}</p>
            <p className="truncate text-xs text-muted-foreground">{language === "uk" ? "Пошук роботи для QA" : "Job search for QA"}</p>
          </div>
          <SidebarTrigger aria-label={language === "uk" ? "Закрити меню" : "Close navigation"} className="size-11 shrink-0 group-data-[collapsible=icon]:hidden md:size-9" />
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-1 pb-3">
        {localizedSections.map((section) => (
          <SidebarSection key={section.items[0]?.href} label={section.label} items={section.items} pathname={pathname} onNavigate={handleNavigate} />
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2 group-data-[collapsible=icon]:px-1">
        {isMobile ? <details className="p-2"><summary className="flex min-h-11 cursor-pointer items-center">{language === "uk" ? "Вигляд інтерфейсу" : "Display preferences"}</summary><WorkspacePreferencesFields /></details> : <ThemeSwitcher />}
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
