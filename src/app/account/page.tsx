import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDaysIcon, MailIcon, Settings2Icon, ShieldCheckIcon } from "lucide-react";

import { signOutAction } from "@/app/auth/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentIdentity } from "@/lib/auth/identity";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) redirect("/auth");

  const createdAt = identity.user.created_at
    ? new Intl.DateTimeFormat("uk-UA", { dateStyle: "long" }).format(new Date(identity.user.created_at))
    : null;

  return <div className="grid gap-5">
    <section className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-sm font-medium text-primary">Профіль</p><h2 className="mt-1 text-3xl font-normal tracking-[-0.035em]">Особистий кабінет</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Керуйте обліковим записом і переходьте до персональних даних пошуку роботи.</p></div>
      <form action={signOutAction}><Button variant="outline" type="submit">Вийти з профілю</Button></form>
    </section>

    <div className="grid gap-4 lg:grid-cols-[1fr_0.72fr]">
      <Card>
        <CardHeader><CardTitle>Дані профілю</CardTitle><CardDescription>Обліковий запис підтверджено через Supabase Auth.</CardDescription></CardHeader>
        <CardContent className="grid gap-3">
          <div className="flex items-center gap-3 rounded-lg bg-muted/65 p-3"><MailIcon className="size-4 text-muted-foreground" /><div className="min-w-0"><p className="text-xs text-muted-foreground">Email</p><p className="truncate text-sm font-medium">{identity.user.email}</p></div></div>
          {createdAt ? <div className="flex items-center gap-3 rounded-lg bg-muted/65 p-3"><CalendarDaysIcon className="size-4 text-muted-foreground" /><div><p className="text-xs text-muted-foreground">Дата реєстрації</p><p className="text-sm font-medium">{createdAt}</p></div></div> : null}
          <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-3 text-emerald-900"><ShieldCheckIcon className="size-4" /><p className="text-sm font-medium">Захищена серверна сесія активна</p></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Швидкі переходи</CardTitle><CardDescription>Основні персональні розділи.</CardDescription></CardHeader>
        <CardContent className="grid gap-2">
          <Link href="/resume" className={buttonVariants({ variant: "outline" })}>Моє резюме</Link>
          <Link href="/applications" className={buttonVariants({ variant: "outline" })}>Мої відгуки</Link>
          <Link href="/settings" className={buttonVariants({ variant: "outline" })}><Settings2Icon />Налаштування</Link>
        </CardContent>
      </Card>
    </div>
  </div>;
}
