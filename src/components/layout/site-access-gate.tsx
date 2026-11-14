"use client";

import { LockKeyholeIcon, ShieldCheckIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const UNLOCK_KEY = "job-searches-site-unlocked";
const EXCLUDED_PATHS = new Set(["/", "/dashboard", "/qa-knowledge-base", "/sql-trainer", "/auth"]);

function isExcluded(pathname: string) {
  return EXCLUDED_PATHS.has(pathname);
}

export function SiteAccessGate({ children, authEnabled }: { children: React.ReactNode; authEnabled: boolean }) {
  const pathname = usePathname();
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const excluded = isExcluded(pathname);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setUnlocked(window.sessionStorage.getItem(UNLOCK_KEY) === "true");
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password === "198669") {
      window.sessionStorage.setItem(UNLOCK_KEY, "true");
      setUnlocked(true);
      setError(false);
      setPassword("");
      return;
    }
    setError(true);
  }

  const locked = !authEnabled && ready && !excluded && !unlocked;
  return (
    <>
      <div className={locked ? "pointer-events-none select-none blur-md" : undefined} aria-hidden={locked || undefined}>{children}</div>
      {locked ? <div className="fixed inset-0 z-[200] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm">
        <form onSubmit={submit} className="w-full max-w-sm rounded-[1.75rem] border border-white/70 bg-[linear-gradient(145deg,#ffffff_0%,#e0f2fe_100%)] p-6 shadow-2xl shadow-slate-950/30">
          <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-slate-950 text-white"><LockKeyholeIcon className="size-5" /></div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">Обмежений доступ</p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-950">Введіть пароль</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Ця сторінка доступна після підтвердження доступу.</p>
          <label className="mt-5 grid gap-2 text-sm font-medium text-slate-700">Пароль
            <Input autoFocus type="password" inputMode="numeric" value={password} onChange={(event) => { setPassword(event.target.value); setError(false); }} aria-invalid={error} className="h-11 rounded-xl border-slate-300 bg-white" />
          </label>
          {error ? <p className="mt-2 text-sm text-rose-700">Невірний пароль.</p> : null}
          <Button type="submit" className="mt-5 w-full rounded-xl"><ShieldCheckIcon />Відкрити сторінку</Button>
        </form>
      </div> : null}
    </>
  );
}
