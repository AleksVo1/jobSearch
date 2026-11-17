"use client";

import { LockKeyholeIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function QaLeadsUnlockForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    try {
      const response = await fetch("/api/qa-leads/access", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Не вдалося підтвердити доступ.");
      router.replace("/qa-leads"); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Не вдалося підтвердити доступ."); } finally { setPending(false); }
  }
  return <main className="mx-auto grid min-h-[70vh] w-full max-w-md place-items-center px-4"><form onSubmit={submit} className="w-full rounded-2xl border bg-card p-6 shadow-sm"><div className="flex size-10 items-center justify-center rounded-lg bg-slate-950 text-white"><LockKeyholeIcon className="size-4" /></div><h1 className="mt-5 text-2xl font-medium tracking-tight">QA ліди</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Введіть пароль, щоб переглядати ліди та запускати парсер.</p><label className="mt-5 grid gap-2 text-sm font-medium">Пароль<Input autoFocus required type="password" inputMode="numeric" value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}<Button disabled={pending} type="submit" className="mt-5 w-full">{pending ? "Перевіряю…" : "Відкрити"}</Button></form></main>;
}
