import Image from "next/image";
import Link from "next/link";
import { BellIcon, SparklesIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-white/60 bg-background/72 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-4 md:px-6 lg:px-8">
        <SidebarTrigger className="shrink-0 rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm md:hidden" />

        <Link
          href="/dashboard"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/70 bg-white/88 p-2 shadow-sm transition-transform hover:-translate-y-0.5 sm:h-16 sm:w-16"
        >
          <Image
            src="/site-logo.png"
            alt="QA Job Search Workspace"
            width={96}
            height={96}
            className="h-full w-full object-contain"
            priority
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full bg-sky-100 text-sky-800 hover:bg-sky-100">
              QA Focused
            </Badge>
            <Badge variant="outline" className="rounded-full border-indigo-200 bg-white/70 text-slate-700">
              Daily Vacancy Tracking
            </Badge>
          </div>
          <h1 className="mt-2 truncate text-base font-semibold tracking-tight text-slate-950 sm:text-lg">
            QA Job Search Workspace
          </h1>
          <p className="hidden text-sm text-slate-600 sm:block">
            Review the newest QA roles, track resume match quality, and keep your best opportunities close.
          </p>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <Button
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white/75"
            render={<Link href="/vacancies" />}
          >
            <SparklesIcon data-icon="inline-start" />
            Job Feed
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white/75"
            render={<Link href="/notifications" />}
          >
            <BellIcon data-icon="inline-start" />
            Notifications
          </Button>
        </div>
      </div>
    </header>
  );
}
