"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { LogOutIcon } from "lucide-react";

import { signOutAction } from "@/app/auth/actions";
import { useLanguage } from "@/components/providers/language-provider";
import { HomeLayout, type HomeContent } from "@/components/landing-preview/home-layout";
import { TourPlayer } from "./tour-player";
import { useLandingSession } from "./session";
import type { PublishedSubpageSlug } from "./public-docs";
import mark from "@/components/landing-preview/assets/mark.png";

type Props = {
  page: "home" | PublishedSubpageSlug;
  content?: { en: HomeContent; uk: HomeContent };
} & (
  | { en: ReactNode; uk: ReactNode; localized?: never }
  | { localized: ReactNode; en?: never; uk?: never }
);

function Brand() {
  return (
    <Link href="/" prefetch={false} className="logo">
      <Image alt="" width={39} height={39} src={mark} unoptimized />
      JobSearch
    </Link>
  );
}

export function LandingFrame({ page, uk, en, content, localized }: Props) {
  const { signedIn, authEnabled } = useLandingSession();
  const { language, setLanguage, t } = useLanguage();
  const ua = language === "uk";
  const home = page === "home" ? "" : "/";
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const element = menu.current;
    if (!element) return;
    const close = () => { element.open = false; };
    function outside(event: Event) {
      if (event.target instanceof Node && !element?.contains(event.target)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && element?.open) {
        close();
        element.querySelector("summary")?.focus();
      }
    }
    function anchor() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target) return;
      const heading = target.querySelector<HTMLElement>("h1[tabindex], h2[tabindex], h3[tabindex]");
      (target.id === "main-content" ? target : heading)?.focus({ preventScroll: true });
    }
    const wide = window.matchMedia("(min-width: 851px)");
    wide.addEventListener("change", close);
    document.addEventListener("keydown", escape);
    document.addEventListener("click", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("hashchange", anchor);
    if (location.hash) anchor();
    return () => {
      wide.removeEventListener("change", close);
      document.removeEventListener("keydown", escape);
      document.removeEventListener("click", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("hashchange", anchor);
    };
  }, [page]);

  const links = (
    <>
      <a href={home + "#features"}>{ua ? "Можливості" : "Features"}</a>
      <a href={home + "#workflow"}>{ua ? "Як це працює" : "How it works"}</a>
      <a href={home + "#faq"}>{ua ? "Запитання" : "FAQ"}</a>
      <Link href="/dashboard" prefetch={false}>{ua ? "Робочий простір" : "Workspace"}</Link>
    </>
  );
  const account = signedIn ? (
    <>
      <Link href="/account" prefetch={false} className="profile">{t("nav.profile")}</Link>
      <form action={signOutAction}>
        <button type="submit" aria-label={t("nav.signOut")} title={t("nav.signOut")}>
          <LogOutIcon aria-hidden="true" size={18} />
          <span>{t("nav.signOut")}</span>
        </button>
      </form>
    </>
  ) : authEnabled && (
    <Link className="account-link" href="/auth" prefetch={false}>{t("nav.signIn")}<span className="out-arrow" /></Link>
  );

  return (
    <div className="jobsearch-landing" data-native-i18n="" lang={language} id="top">
      <link rel="license" href="/landing-v5/OFL.txt" title="Manrope &amp; Inter, SIL Open Font License" />
      <a className="skip" href="#main-content">{ua ? "До основного вмісту" : "Skip to content"}</a>
      <header className="nav glass shell">
        <Brand />
        <nav className="links" aria-label={ua ? "Основна навігація" : "Main navigation"}>{links}</nav>
        <div className="navActions">
          <button type="button" className="lang" aria-label={ua ? "Switch to English" : "Перейти на українську"}
            lang={ua ? "en" : "uk"} onClick={() => setLanguage(ua ? "en" : "uk")}>
            <span className="globe" />
            {ua ? "EN" : "UA"}
          </button>
          {account && <div className="desktop-account">{account}</div>}
          <details ref={menu} className="mobile-menu">
            <summary className="menu" aria-label={ua ? "Меню" : "Menu"}>
              <span className="menu-bars" />
            </summary>
            <nav className="mobileNav" aria-label={ua ? "Мобільна навігація" : "Mobile navigation"}
              onClick={event => {
                if (event.target instanceof Element && event.target.closest("a") && menu.current) {
                  menu.current.open = false;
                }
              }}>
              {links}{account}
            </nav>
          </details>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        {content && <HomeLayout compact content={content[language]} player={<TourPlayer video={content[language].video} />} />}
        {localized ?? (ua ? uk : en)}
      </main>
      <footer className="footer-v2">
        <div className="shell footer-grid">
          <div>
            <Brand />
            <p>{ua ? "Вакансії, резюме й відгуки в одному робочому просторі."
              : "Job listings, resumes and application tracking in one workspace."}</p>
          </div>
          <nav aria-label={ua ? "Про JobSearch" : "About JobSearch"}>
            <h2>JobSearch</h2>
            <Link href="/about" prefetch={false} aria-current={page === "about" ? "page" : undefined}>
              {ua ? "Про нас" : "About Us"}
            </Link>
            <Link href="/guide" prefetch={false} aria-current={page === "guide" ? "page" : undefined}>
              {ua ? "Гід по сервісу" : "User Guide"}
            </Link>
            <Link href="/faq" prefetch={false} aria-current={page === "faq" ? "page" : undefined}>
              {ua ? "Поширені запитання" : "FAQ"}
            </Link>
            <Link href="/contact" prefetch={false} aria-current={page === "contact" ? "page" : undefined}>
              {ua ? "Зв’язатися з нами" : "Contact Us"}
            </Link>
          </nav>
          <nav aria-label={ua ? "Документи сервісу" : "Service documents"}>
            <h2>{ua ? "Документи" : "Documents"}</h2>
            <Link href="/terms" prefetch={false} aria-current={page === "terms" ? "page" : undefined}>
              {ua ? "Умови користування" : "Terms of Use"}
            </Link>
            <Link href="/privacy" prefetch={false} aria-current={page === "privacy" ? "page" : undefined}>
              {ua ? "Політика конфіденційності" : "Privacy Policy"}
            </Link>
          </nav>
        </div>
        <div className="shell footnote">
          <span>© 2026 JobSearch</span>
          <a href="#top">{ua ? "Нагору ↑" : "Back to top ↑"}</a>
        </div>
      </footer>
    </div>
  );
}
