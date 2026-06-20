import Image from "next/image";
import Link from "next/link";
import { BellIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className="flex items-center gap-3 px-4 py-4 md:px-6">
        <Link
          href="/dashboard"
          className="flex h-12 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-slate-200 transition-opacity hover:opacity-90"
        >
          <Image
            src="/site-logo.png"
            alt="AI Resume Job Search Service"
            width={144}
            height={48}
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
