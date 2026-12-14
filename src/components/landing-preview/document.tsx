import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { DocumentPage } from "./document-page";
import { Home, type Cues } from "./home";
import { Arrow } from "./icons";
import { copy, media, route, type Locale, type Page, type Review } from "./routes";

function Brand({ locale }: { locale: Locale }) {
  return (
    <a href={route(locale)} className="logo">
      {/* The private route must receive the review cookie, not an image optimizer request. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" width="39" height="39" src={media + "/mark.png"} />
      JobSearch
    </a>
  );
}

function Header({ locale, page }: Review) {
  const alt = locale === "uk" ? "en" : "uk";
  const home = page === "home" ? "" : route(locale);
  const { ui } = copy[locale];
  const links = (
    <>
      <a href={home + "#features"}>{ui.features}</a>
      <a href={home + "#workflow"}>{ui.workflow}</a>
      <a href={home + "#faq"}>{ui.faq}</a>
    </>
  );
  const signIn = getSupabasePublicConfig() ? (
    <a className="signin" href="/auth">{ui.signin}<Arrow /></a>
  ) : null;

  return (
    <header className="nav glass shell">
      <Brand locale={locale} />
      <nav className="links" aria-label={ui.nav}>{links}</nav>
      <div className="navActions">
        <a className="lang" lang={alt} hrefLang={alt} href={route(alt, page)}
          aria-label={alt === "en" ? "Switch to English" : "Перейти на українську"}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" />
          </svg>
          {alt === "en" ? "EN" : "UA"}
        </a>
        {signIn}
        <details className="mobile-menu">
          <summary className="menu" aria-label={ui.menu}>
            <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 8h18M3 16h18" />
            </svg>
          </summary>
          <nav className="mobileNav" aria-label={ui.mobile}>
            {links}
            {signIn && <a href="/auth">{ui.signin}<Arrow /></a>}
          </nav>
        </details>
      </div>
    </header>
  );
}

function Footer({ locale, page }: Review) {
  const { ui, docs } = copy[locale];
  const link = (key: Exclude<Page, "home">) => (
    <a href={route(locale, key)} aria-current={key === page ? "page" : undefined}>
      {key === "faq" ? ui.faqShort : docs[key].title}
    </a>
  );
  return (
    <footer className="footer-v2">
      <div className="shell footer-grid">
        <div>
          <Brand locale={locale} />
          <p>{ui.footerNote}</p>
        </div>
        <nav aria-label={ui.footerAbout}>
          <h2>JobSearch</h2>
          {link("about")}{link("contact")}{link("faq")}
        </nav>
        <nav aria-label={ui.footerDocs}>
          <h2>{ui.docs}</h2>
          {link("terms")}{link("privacy")}
        </nav>
      </div>
      <div className="shell footnote">
        <span>© 2026 JobSearch</span><span>{ui.draft}</span>
      </div>
    </footer>
  );
}

export function LandingPreview({ locale, page, cues }: Review & { cues: Cues }) {
  const { meta, ui } = copy[locale];
  return (
    <html lang={locale}>
      {/* This Route Handler emits its own document without a Next page shell. */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="robots" content="noindex,nofollow,noarchive" />
        <title>{meta[page].title}</title>
        <meta name="description" content={meta[page].description} />
        <link rel="icon" type="image/png" href={media + "/mark.png"} />
        <link rel="license" href={media + "/OFL.txt"} title="Manrope & Inter, SIL Open Font License" />
        <link rel="stylesheet" href={media + "/landing.css"} />
        <script defer src={media + "/landing.js"} />
        {page === "contact" && <script defer src={media + "/contact.js"} />}
      </head>
      <body id="top" data-route={page}>
        <a className="skip" href="#main">{ui.skip}</a>
        <Header locale={locale} page={page} />
        <main id="main" tabIndex={-1}>
          {page === "home" ? <Home locale={locale} cues={cues} /> : <DocumentPage locale={locale} page={page} />}
        </main>
        <Footer locale={locale} page={page} />
      </body>
    </html>
  );
}
