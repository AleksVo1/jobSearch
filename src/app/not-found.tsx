import Link from "next/link";
import { SearchXIcon } from "lucide-react";

import { JobText } from "@/components/common/job-text";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center py-8">
      <Card className="w-full max-w-xl border-border bg-card text-card-foreground shadow-sm">
        <CardHeader className="space-y-3">
          <div className="inline-flex size-11 items-center justify-center rounded-2xl border border-border bg-muted text-muted-foreground">
            <SearchXIcon className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <CardTitle className="text-xl">
              <JobText uk="Сторінку не знайдено (404)" en="Page not found (404)" />
            </CardTitle>
            <CardDescription className="text-sm leading-6 text-muted-foreground">
              <JobText
                uk="Запитаної сторінки не існує або її було переміщено."
                en="The requested page does not exist or may have been moved."
              />
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            <JobText
              uk="Оберіть один із розділів нижче, щоб продовжити роботу."
              en="Choose one of the workspace sections below to continue."
            />
          </p>
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2">
          <Link href="/vacancies" className={buttonVariants({ size: "sm" })}>
            <JobText uk="Вакансії" en="Vacancies" />
          </Link>
          <Link href="/applications" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <JobText uk="Відгуки" en="Applications" />
          </Link>
          <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <JobText uk="Дашборд" en="Dashboard" />
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
