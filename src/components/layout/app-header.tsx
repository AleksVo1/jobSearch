import Link from "next/link";
import { BellIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="flex items-center gap-3 px-4 py-4 md:px-6">
        <SidebarTrigger />

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold">
            AI Resume Job Search Service
          </h1>
          <p className="text-sm text-muted-foreground">
            Base infrastructure for parsers, vacancies, resume analysis, and
            cover letters.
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
