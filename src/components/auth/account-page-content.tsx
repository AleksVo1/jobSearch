"use client";

import Link from "next/link";
import { type ReactNode, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import {
  BadgeCheckIcon, BriefcaseBusinessIcon, CalendarDaysIcon, ChevronRightIcon, CircleAlertIcon,
  FileTextIcon, FileUpIcon, LanguagesIcon, LogOutIcon, MonitorIcon, Settings2Icon,
} from "lucide-react";

import { signOutAction } from "@/app/auth/actions";
import { useLanguage } from "@/components/providers/language-provider";
import { useWorkspaceTheme } from "@/components/providers/workspace-theme";
import { useAccountText } from "./auth-frame";
import styles from "./account.module.css";

type Summary = {
  resumeAvailable: boolean;
  hasResume: boolean;
  hasUploads: boolean;
  atsScore: number | null;
  applicationCount: number | null;
  replyCount: number | null;
  hasDraft: boolean | null;
};

// A streamed boundary can hydrate after the workspace has already restored Ukrainian.
// Its first render must still match the English SSR snapshot. Context drives later updates.
const subscribe = () => () => {};
export function AccountShortcuts({ summary }: { summary?: Summary }) {
  const { language } = useLanguage();
  const locale = useSyncExternalStore(subscribe, () => language, () => "en" as const);
  const t = (uk: string, en: string) => locale === "uk" ? uk : en;
  const unknown = t("Дані недоступні", "Data unavailable");
  const loading = t("Завантажуємо…", "Loading…");
  const resume = !summary ? loading : !summary.resumeAvailable ? unknown
    : !summary.hasUploads ? t("Резюме ще не завантажено", "No resume uploaded")
    : !summary.hasResume ? t("Активного резюме немає", "No active resume")
    : summary.atsScore === null ? t("Оцінки ATS ще немає", "No ATS score yet")
    : t("Оцінка ATS: ", "ATS score: ") + summary.atsScore + "/100";
  const applications = !summary ? loading : summary.applicationCount === null || summary.replyCount === null ? unknown
    : summary.applicationCount === 0 ? t("Відгуків ще немає", "No applications yet")
    : t("Відгуки: ", "Applications: ") + summary.applicationCount + t(" · Відповіді: ", " · Replies: ") + summary.replyCount;
  const builder = !summary ? loading : summary.hasDraft === null ? unknown
    : summary.hasDraft ? t("Є збережене резюме", "Saved resume available") : t("Створіть перше резюме", "Create your first resume");
  const items = [
    { href: "/resume", icon: FileTextIcon, label: t("Моє резюме", "My resume"), text: resume },
    { href: "/applications", icon: BriefcaseBusinessIcon, label: t("Відгуки", "Applications"), text: applications },
    { href: "/resume-builder", icon: FileUpIcon, label: t("Конструктор резюме", "Resume builder"), text: builder },
  ];
  return (
    <div aria-busy={!summary} data-native-i18n>
      {items.map(({ href, icon: Icon, label, text }) => (
        <Link key={href} href={href} prefetch={false} className={styles.shortcut}>
          <span><Icon size={20} aria-hidden="true" /></span>
          <span>{label}<small>{text}</small></span>
          <ChevronRightIcon aria-hidden="true" size={17} />
        </Link>
      ))}
    </div>
  );
}

function SignOut() {
  const { pending } = useFormStatus();
  const t = useAccountText();
  return <button className={styles.button} type="submit" disabled={pending} aria-busy={pending}>
    <LogOutIcon size={17} aria-hidden="true" />{pending ? t("Виходимо…", "Signing out…") : t("Вийти", "Sign out")}
  </button>;
}

export function AccountPageContent({ email, createdAt, emailConfirmed, children }: {
  email: string | null;
  createdAt: string | null;
  emailConfirmed: boolean;
  children: ReactNode;
}) {
  const { language } = useLanguage();
  const t = useAccountText();
  const theme = useWorkspaceTheme();
  const date = createdAt && Number.isFinite(Date.parse(createdAt))
    ? new Intl.DateTimeFormat(language === "uk" ? "uk-UA" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(createdAt))
    : t("Невідомо", "Unknown");
  const initials = Array.from(email?.split("@")[0] || "?").slice(0, 2).join("").toUpperCase();
  const rows = [
    { icon: CalendarDaysIcon, label: t("Дата реєстрації", "Joined"), value: date },
    { icon: LanguagesIcon, label: t("Мова інтерфейсу", "Interface language"), value: t("Українська", "English") },
    { icon: MonitorIcon, label: t("Тема", "Theme"), value: theme === "system" ? t("Як у системі", "System") : theme === "dark" ? t("Темна", "Dark") : t("Світла", "Light") },
  ];
  return (
    <div className={styles.profile} data-native-i18n>
      <h1>{t("Мій профіль", "My profile")}</h1>
      <section className={styles.identity}>
        <div className={styles.avatar} aria-hidden="true">{initials}</div>
        <div className={styles.who}>
          <h2><bdi>{email || t("Мій акаунт", "My account")}</bdi></h2>
          <span className={styles.verification} data-verified={emailConfirmed}>
            {emailConfirmed ? <BadgeCheckIcon size={17} aria-hidden="true" /> : <CircleAlertIcon size={17} aria-hidden="true" />}
            {emailConfirmed ? t("Пошту підтверджено", "Email verified") : t("Пошту не підтверджено", "Email not verified")}
          </span>
        </div>
        <Link className={styles.button} href="/settings" prefetch={false}>
          <Settings2Icon size={17} aria-hidden="true" />{t("Налаштування", "Settings")}
        </Link>
      </section>
      <div className={styles.panels}>
        <section>
          <h2>{t("Дані акаунта", "Account details")}</h2>
          <dl>
            {rows.map(({ icon: Icon, label, value }) => (
              <div key={label} className={styles.row}>
                <dt><Icon aria-hidden="true" size={19} />{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2>{t("Швидкий доступ", "Quick access")}</h2>
          {children}
        </section>
      </div>
      <div className={styles.session}>
        <span>{t("Сеанс активний", "Session active")}</span>
        <form action={signOutAction}><SignOut /></form>
      </div>
    </div>
  );
}
