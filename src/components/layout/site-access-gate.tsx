"use client";

import { LockKeyholeIcon, ShieldCheckIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { isPublicPage } from "@/lib/workspace-theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const EXCLUDED_PATHS = new Set(["/dashboard", "/qa-knowledge-base", "/sql-trainer", "/auth"]);

function isExcluded(pathname: string) {
  return isPublicPage(pathname) || EXCLUDED_PATHS.has(pathname) || pathname.startsWith("/qa-leads");
}

export function SiteAccessGate({
  children,
  gateEnabled,
  initialUnlocked,
}: {
  children: React.ReactNode;
  gateEnabled: boolean;
  initialUnlocked: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(initialUnlocked);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const excluded = isExcluded(pathname);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/access-gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (response.ok) {
        setUnlocked(true);
        setPassword("");
        router.refresh();
        return;
      }

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(payload?.error ?? "Невірний пароль.");
    } catch {
      setError("Не вдалося перевірити пароль. Спробуйте ще раз.");
    } finally {
      setSubmitting(false);
    }
  }

  const locked = gateEnabled && !excluded && !unlocked;
  if (!locked) {
    return <>{children}</>;
  }

  return (
    <div className="fixed inset-0 z-[200] grid place-items-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl shadow-slate-950/20">
        <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-slate-950 text-white">
          <LockKeyholeIcon className="size-4" />
        </div>
        <p className="text-sm font-medium text-primary">Обмежений доступ</p>
        <h1 className="mt-1.5 text-2xl font-normal tracking-[-0.025em] text-slate-950">Введіть пароль</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Ця сторінка доступна після підтвердження доступу.</p>
        <label className="mt-5 grid gap-2 text-sm font-medium text-slate-700">
          Пароль
          <Input
            autoFocus
            type="password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError(null);
            }}
            aria-invalid={Boolean(error)}
          />
        </label>
        {error ? <p className="mt-2 text-sm text-rose-700">{error}</p> : null}
        <Button type="submit" disabled={submitting} className="mt-5 w-full">
          <ShieldCheckIcon />
          {submitting ? "Перевірка..." : "Відкрити сторінку"}
        </Button>
      </form>
    </div>
  );
}
