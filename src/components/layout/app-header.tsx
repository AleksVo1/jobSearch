import Image from "next/image";
import Link from "next/link";
import { BellIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="flex items-center gap-3 px-4 py-4 md:px-6">
        <SidebarTrigger className="shrink-0 rounded-xl ring-1 ring-slate-200 md:hidden" />

        <Link
          href="/dashboard"
          className="flex h-14 w-36 shrink-0 items-center justify-center rounded-xl bg-white px-2 ring-1 ring-slate-200 transition-opacity hover:opacity-90 sm:h-16 sm:w-44 md:w-48"
        >
          <Image
            src="/site-logo.png"
            alt="AI Resume Job Search Service"
            width={192}
            height={96}
            className="h-full w-full object-contain"
            priority
          />
        </Link>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold sm:text-lg">
            Job search workspace
          </h1>
          <p className="hidden text-sm text-muted-foreground sm:block">
            Track new vacancies, compare them with your resume, and keep the best opportunities in one place.
          </p>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <Button
            variant="outline"
            size="sm"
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
