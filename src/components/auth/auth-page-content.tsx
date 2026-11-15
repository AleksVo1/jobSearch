"use client";

import Link from "next/link";

import { signInAction, signUpAction } from "@/app/auth/actions";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const copy = {
  uk: {
    product: "Робочий простір пошуку роботи",
    headline: "Синхронізація вакансій, резюме та прогресу",
    description: "Увійдіть, щоб працювати з одного профілю на всіх пристроях. Після реєстрації система запропонує перенести гостьові дані.",
    back: "Повернутися до сайту",
    title: "Увійти або створити акаунт",
    subtitle: "Використовуйте один акаунт на всіх пристроях.",
    unavailable: "Авторизація стане доступною після додавання ключів Supabase.",
    signIn: "Вхід",
    signUp: "Реєстрація",
    password: "Пароль",
    signInSubmit: "Увійти",
    signUpSubmit: "Створити акаунт",
    claim: "Після підтвердження email система запропонує перенести гостьові дані.",
  },
  en: {
    product: "Job Search Workspace",
    headline: "Keep vacancies, resumes, and progress in sync",
    description: "Sign in to use one profile across all your devices. After registration, you can transfer your guest data.",
    back: "Back to the website",
    title: "Sign in or create an account",
    subtitle: "Use one account across all your devices.",
    unavailable: "Authentication will be available after the Supabase keys are configured.",
    signIn: "Sign in",
    signUp: "Registration",
    password: "Password",
    signInSubmit: "Sign in",
    signUpSubmit: "Create account",
    claim: "After confirming your email, you can transfer your guest data.",
  },
} as const;

const knownMessages: Record<string, { uk: string; en: string }> = {
  "Авторизація ще не налаштована.": { uk: "Авторизація ще не налаштована.", en: "Authentication is not configured yet." },
  "Перевірте email і підтвердьте реєстрацію.": { uk: "Перевірте email і підтвердьте реєстрацію.", en: "Check your email and confirm your registration." },
  "Ліміт листів Supabase вичерпано. Зачекайте приблизно годину або налаштуйте власний SMTP.": {
    uk: "Ліміт листів Supabase вичерпано. Зачекайте приблизно годину або налаштуйте власний SMTP.",
    en: "The Supabase email limit has been reached. Wait about an hour or configure custom SMTP.",
  },
};

function localizeMessage(message: string | undefined, language: "uk" | "en") {
  if (!message) return null;
  return knownMessages[message]?.[language] ?? message;
}

export function AuthPageContent({ configured, error, message }: { configured: boolean; error?: string; message?: string }) {
  const { language, setLanguage } = useLanguage();
  const text = copy[language];
  const localizedError = localizeMessage(error, language);
  const localizedMessage = localizeMessage(message, language);

  return (
    <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[0.78fr_1.22fr]" data-native-i18n>
      <section className="flex flex-col justify-between bg-[#111318] p-6 text-white sm:p-8">
        <div>
          <p className="text-sm font-medium text-blue-300">{text.product}</p>
          <h2 className="mt-3 max-w-sm text-3xl font-medium leading-tight tracking-[-0.035em]">{text.headline}</h2>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">{text.description}</p>
        </div>
        <Link href="/dashboard" className="mt-10 text-sm font-medium text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">{text.back}</Link>
      </section>
      <section className="p-4 sm:p-6 lg:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-medium tracking-[-0.025em]">{text.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{text.subtitle}</p>
          </div>
          <div className="inline-flex shrink-0 rounded-lg border border-border bg-muted p-0.5" aria-label={language === "uk" ? "Мова" : "Language"}>
            {(["uk", "en"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setLanguage(option)}
                className={`h-8 min-w-9 rounded-md px-2 text-xs font-semibold transition-[background-color,color,box-shadow] duration-150 ${language === option ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                aria-pressed={language === option}
              >
                {option === "uk" ? "UA" : "EN"}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          {!configured ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{text.unavailable}</p> : null}
          {localizedError ? <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{localizedError}</p> : null}
          {localizedMessage ? <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{localizedMessage}</p> : null}
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <AuthForm mode="sign-in" title={text.signIn} action={signInAction} submit={text.signInSubmit} passwordLabel={text.password} disabled={!configured} />
          <AuthForm mode="sign-up" title={text.signUp} action={signUpAction} submit={text.signUpSubmit} passwordLabel={text.password} disabled={!configured} />
        </div>
        <p className="mt-5 text-sm leading-6 text-muted-foreground">{text.claim}</p>
      </section>
    </div>
  );
}

function AuthForm({ mode, title, action, submit, passwordLabel, disabled }: {
  mode: "sign-in" | "sign-up";
  title: string;
  action: (formData: FormData) => Promise<void>;
  submit: string;
  passwordLabel: string;
  disabled: boolean;
}) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">{title}</CardTitle></CardHeader>
      <CardContent>
        <form action={action} className="grid gap-4">
          <label className="grid gap-2 text-sm font-medium">Email<Input name="email" type="email" autoComplete="email" required disabled={disabled} /></label>
          <label className="grid gap-2 text-sm font-medium">{passwordLabel}<Input name="password" type="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} minLength={8} required disabled={disabled} /></label>
          <Button type="submit" disabled={disabled}>{submit}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
