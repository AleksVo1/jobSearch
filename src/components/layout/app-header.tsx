import Image from "next/image";
import Link from "next/link";
import { BellIcon, MenuIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="flex items-center gap-3 px-4 py-4 md:px-6">
        <SidebarTrigger className="rounded-xl ring-1 ring-slate-200">
          <MenuIcon />
        </SidebarTrigger>
        <Link
          href="/dashboard"
          className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-slate-200 transition-opacity hover:opacity-90"
        >
          <Image
            src="/site-logo.png"
            alt="AI Resume Job Search Service"
            width={40}
            height={40}
            className="h-full w-full object-cover"
            priority
          />
        </Link>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold">
            Job search workspace
          </h1>
          <p className="text-sm text-muted-foreground">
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
