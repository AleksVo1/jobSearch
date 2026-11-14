import Link from "next/link";

import { signInAction, signUpAction } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const params = await searchParams;
  const configured = Boolean(getSupabasePublicConfig());

  return <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-[0.8fr_1.2fr]">
    <section className="flex flex-col justify-between bg-slate-950 p-6 text-white sm:p-8">
      <div><p className="text-sm font-medium text-blue-300">Job Search Workspace</p><h2 className="mt-3 max-w-sm text-3xl font-normal leading-tight tracking-[-0.035em]">Ваші вакансії, резюме та прогрес — в одному профілі.</h2><p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">Після входу дані синхронізуються між пристроями. Гостьові записи можна перенести окремим підтвердженням.</p></div>
      <Link href="/dashboard" className="mt-10 text-sm font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">Повернутися до сайту</Link>
    </section>
    <section className="p-4 sm:p-6 lg:p-8">
      <div className="mb-6"><h1 className="text-2xl font-normal tracking-[-0.025em]">Вхід або реєстрація</h1><p className="mt-1 text-sm text-muted-foreground">Оберіть потрібну дію. Дані залишаться у вашому профілі.</p></div>
      <div className="space-y-2">
        {!configured ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Авторизація стане доступною після додавання ключів Supabase.</p> : null}
        {params.error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{params.error}</p> : null}
        {params.message ? <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{params.message}</p> : null}
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2"><AuthForm title="Вхід" action={signInAction} submit="Увійти" disabled={!configured} /><AuthForm title="Реєстрація" action={signUpAction} submit="Створити акаунт" disabled={!configured} /></div>
      <p className="mt-5 text-sm leading-6 text-muted-foreground">Після підтвердження email ви зможете окремо підтвердити перенесення гостьових даних.</p>
    </section>
  </div>;
}

function AuthForm({ title, action, submit, disabled }: { title: string; action: (formData: FormData) => Promise<void>; submit: string; disabled: boolean }) {
  return <Card className="bg-white">
    <CardHeader><CardTitle className="text-lg">{title}</CardTitle></CardHeader>
    <CardContent>
      <form action={action} className="grid gap-4">
        <label className="grid gap-2 text-sm font-medium">Email<Input name="email" type="email" autoComplete="email" required disabled={disabled} /></label>
        <label className="grid gap-2 text-sm font-medium">Пароль<Input name="password" type="password" autoComplete={title === "Вхід" ? "current-password" : "new-password"} minLength={8} required disabled={disabled} /></label>
        <Button type="submit" disabled={disabled}>{submit}</Button>
      </form>
    </CardContent>
  </Card>;
}
