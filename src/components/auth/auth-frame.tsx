"use client";

import Image from "next/image";
import Link from "next/link";
import { type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import {
  ArrowLeftIcon, ArrowRightIcon, CircleAlertIcon, LoaderCircleIcon,
  MonitorIcon, MoonIcon, SunIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { setWorkspaceTheme, useWorkspaceTheme } from "@/components/providers/workspace-theme";
import styles from "./account.module.css";

export function useAccountText() {
  const { language } = useLanguage();
  return (uk: string, en: string) => language === "uk" ? uk : en;
}

function Appearance() {
  const t = useAccountText();
  const theme = useWorkspaceTheme();
  const Icon = theme === "system" ? MonitorIcon : theme === "light" ? SunIcon : MoonIcon;
  return (
    <label className={styles.appearance}>
      <Icon aria-hidden="true" size={20} />
      <select
        aria-label={t("Тема оформлення", "Appearance")}
        value={theme}
        onChange={event => setWorkspaceTheme(event.target.value)}
      >
        <option value="system">{t("Як у системі", "System")}</option>
        <option value="light">{t("Світла", "Light")}</option>
        <option value="dark">{t("Темна", "Dark")}</option>
      </select>
    </label>
  );
}

export function AuthFrame({ view, children }: {
  view: "login" | "signup" | "claim";
  children: ReactNode;
}) {
  const { language, setLanguage } = useLanguage();
  const t = useAccountText();
  const [headline, description] = {
    login: [
      t("Резюме й відгуки в одному місці.", "Your resume and applications, together."),
      t("Переглядайте вакансії, стежте за відповідями й готуйтеся до співбесід.", "Browse jobs, keep track of replies and prepare for interviews."),
    ],
    signup: [
      t("Від першого відгуку до співбесіди.", "From first application to interview."),
      t("Користуйтеся своїм робочим простором на різних пристроях.", "Access your workspace across your devices."),
    ],
    claim: [
      t("Продовжуйте свій пошук.", "Pick up where you left off."),
      t("Ви самі вирішуєте, чи переносити гостьові дані.", "You decide whether to transfer your guest data."),
    ],
  }[view];
  const back = (
    <Link href="/dashboard" prefetch={false} className={styles.back}>
      <ArrowLeftIcon aria-hidden="true" size={16} />{t("До робочого простору", "Back to workspace")}
    </Link>
  );
  return (
    <div className={styles.auth} data-native-i18n>
      <header className={styles.header}>
        <Link href="/" prefetch={false} className={styles.brand}>
          <Image src="/jobsearch-mark.jpeg" alt="" width={35} height={35} unoptimized />JobSearch
        </Link>
        {back}
        <div className={styles.language} role="group" aria-label={t("Мова", "Language")}>
          {(["uk", "en"] as const).map(locale => (
            <button type="button" key={locale} aria-pressed={language === locale} onClick={() => setLanguage(locale)}>
              {locale === "uk" ? "UA" : "EN"}
            </button>
          ))}
        </div>
        <Appearance />
      </header>
      <div className={styles.stage}>
        <div className={styles.split}>
          <div className={styles.hero}>
            <div className={styles.caption}>
              <p>{headline}</p>
              <p>{description}</p>
            </div>
          </div>
          <section className={styles.formSide}>
            <div className={styles.inner}>{children}</div>
          </section>
        </div>
        <div className={styles.mobileBack}>{back}</div>
      </div>
    </div>
  );
}

export function Notice({ children, warning = false }: { children: ReactNode; warning?: boolean }) {
  return (
    <p className={styles.notice} role="alert" data-warning={warning}>
      <CircleAlertIcon aria-hidden="true" size={19} /><span>{children}</span>
    </p>
  );
}

export function Submit({ label, working }: { label: string; working: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.primary} disabled={pending} aria-busy={pending}>
      <span aria-live="polite">{pending ? working : label}</span>
      {pending ? <LoaderCircleIcon size={18} aria-hidden="true" className="motion-safe:animate-spin" /> : <ArrowRightIcon aria-hidden="true" size={18} />}
    </button>
  );
}
