import Link from "next/link";
import { redirect } from "next/navigation";

import { claimAnonymousDataAction } from "@/app/auth/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getCurrentIdentity } from "@/lib/auth/identity";

export default async function ClaimPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) redirect("/auth");
  const params = await searchParams;

  return <Card className="mx-auto w-full max-w-xl">
    <CardHeader>
      <CardTitle>Перенести гостьові дані?</CardTitle>
      <CardDescription>Дані цього браузера будуть прив’язані до {identity.user.email}. Операція виконується один раз.</CardDescription>
    </CardHeader>
    <CardContent>
      {params.error ? <p className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{params.error}</p> : null}
      <form action={claimAnonymousDataAction} className="grid gap-4">
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="confirm" value="yes" required className="mt-1" />Підтверджую перенесення гостьових даних до мого профілю.</label>
        <label className="grid gap-2 text-sm font-medium">Код перенесення історичних даних <span className="font-normal text-slate-500">(необов’язково)</span><Input name="legacyCode" type="password" autoComplete="off" /></label>
        <div className="flex gap-3"><Button type="submit">Перенести дані</Button><Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>Пропустити</Link></div>
      </form>
    </CardContent>
  </Card>;
}
