import Link from "next/link";

import { signInAction, signUpAction } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export default async function AuthPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const params = await searchParams;
  const configured = Boolean(getSupabasePublicConfig());

  return <div className="mx-auto grid w-full max-w-4xl gap-5 md:grid-cols-2">
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle>Ваш профіль</CardTitle>
        <CardDescription>Увійдіть або створіть акаунт, щоб синхронізувати власні дані між пристроями.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {!configured ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Авторизація стане доступною після додавання ключів Supabase.</p> : null}
        {params.error ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{params.error}</p> : null}
        {params.message ? <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{params.message}</p> : null}
      </CardContent>
    </Card>
    <AuthForm title="Вхід" action={signInAction} submit="Увійти" disabled={!configured} />
    <AuthForm title="Реєстрація" action={signUpAction} submit="Створити акаунт" disabled={!configured} />
    <p className="text-sm text-slate-500 md:col-span-2">Після підтвердження email ви зможете окремо підтвердити перенесення гостьових даних. <Link href="/dashboard" className="underline">Повернутися до сайту</Link>.</p>
  </div>;
}

function AuthForm({ title, action, submit, disabled }: { title: string; action: (formData: FormData) => Promise<void>; submit: string; disabled: boolean }) {
  return <Card>
    <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
    <CardContent>
      <form action={action} className="grid gap-4">
        <label className="grid gap-2 text-sm font-medium">Email<Input name="email" type="email" autoComplete="email" required disabled={disabled} /></label>
        <label className="grid gap-2 text-sm font-medium">Пароль<Input name="password" type="password" autoComplete={title === "Вхід" ? "current-password" : "new-password"} minLength={8} required disabled={disabled} /></label>
        <Button type="submit" disabled={disabled}>{submit}</Button>
      </form>
    </CardContent>
  </Card>;
}
