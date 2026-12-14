"use client";

import Link from "next/link";
import { useLanguage } from "@/components/providers/language-provider";
import { features, featureTiles, type FeatureSlug } from "./landing-v2-content";
import styles from "./landing-v2.module.css";

export function LandingV2({ feature, authEnabled = false }: { feature?: FeatureSlug; authEnabled?: boolean }) {
  const { language, setLanguage } = useLanguage();
  const i = language === "uk" ? 1 : 0;
  const uk = i === 1;
  const p = (en: string, ua: string) => uk ? ua : en;
  const current = features.find(item => item.slug === feature);
  const browse = p("Browse vacancies", "Переглянути вакансії");
  return <div className={styles.landing} data-native-i18n lang={language}>
    <a className={styles.skip} href="#landing-v2-content">{p("Skip to content", "До основного вмісту")}</a>
    <header className={styles.header}><div className={styles.bar}>
      <Link prefetch={false} className={styles.brand} href="/">JobSearch</Link>
      <nav aria-label={p("Explore the tools", "Можливості JobSearch")}>
        <Link prefetch={false} href="/#features">{p("Features", "Можливості")}</Link>
        <Link prefetch={false} href="/#workflow">{p("How it works", "Як це працює")}</Link>
        <Link prefetch={false} href="/#faq">FAQ</Link>
      </nav>
      <div className={styles.controls}>
        <button type="button" className={styles.button} lang={uk ? "en" : "uk"} onClick={() => setLanguage(uk ? "en" : "uk")}>
          {uk ? "English" : "Українська"}
        </button>
        {authEnabled ? <Link prefetch={false} className={styles.button} href="/auth">{p("Sign in", "Увійти")}</Link> : null}
      </div>
    </div></header>
    <div id="landing-v2-content" tabIndex={-1} className={styles.content}>
      {current ? <>
        <section className={styles.featureHero}>
          <Link prefetch={false} href="/#features">{p("← Back to all features", "← До всіх можливостей")}</Link>
          <h1>{current.heading[i]}</h1><p>{current.intro[i]}</p>
          <div className={styles.controls}>
            <Link prefetch={false} href={current.href} className={`${styles.button} ${styles.primary}`}>{current.label[i]}</Link>
            {feature === "resume-ats" ? <Link prefetch={false} className={styles.button} href="/resume">{p("Review my resume", "Перевірити резюме")}</Link> : null}
          </div>
        </section>
        <section aria-label={p("Practical steps", "Практичні кроки")} className={styles.grid}>
          {current.steps.map(([title, body]) => <article key={title[0]} className={styles.tile}><h2>{title[i]}</h2><p>{body[i]}</p></article>)}
        </section>
        <nav aria-label={p("Other features", "Інші можливості")} className={styles.controls}>
          {features.filter(item => item.slug !== feature).map(item => <Link prefetch={false} key={item.slug} className={styles.button} href={`/features/${item.slug}`}>{featureTiles[features.indexOf(item)][0][i]}</Link>)}
        </nav>
      </> : <>
        <section id="problem" className={styles.hero}>
          <span className={styles.eyebrow}>{p("A workspace for your job search", "Робочий простір для пошуку роботи")}</span>
          <h1>{p("Jobs, resumes, and applications in one place.", "Вакансії, резюме й відгуки в одному місці.")}</h1>
          <p>{p("Browse vacancies, compare their requirements with your resume, and keep track of what to do next. Start with the step you need today.", "Переглядайте вакансії, звіряйте вимоги зі своїм резюме й записуйте, що робити далі. Почніть із того кроку, який потрібен вам сьогодні.")}</p>
          <div className={styles.controls}><Link prefetch={false} className={`${styles.button} ${styles.primary}`} href="/vacancies">{browse}</Link><Link prefetch={false} className={styles.button} href="#features">{p("Explore features", "Переглянути можливості")}</Link></div>
        </section>
        <section id="features"><h2>{p("Explore the tools", "Можливості JobSearch")}</h2><div className={styles.grid}>
          {features.map((item, index) => {
            const [title, body, label] = featureTiles[index];
            return <article className={styles.tile} key={item.slug}><h3>{title[i]}</h3><p>{body[i]}</p>
              <Link prefetch={false} className={styles.button} href={`/features/${item.slug}`}>{label[i]} <span aria-hidden="true">→</span></Link>
            </article>;
          })}
        </div></section>
        <section id="workflow"><h2>{p("How it works", "Як це працює")}</h2><ol className={styles.steps}>
          <li>{p("Open one vacancy.", "Відкрийте одну вакансію.")}</li>
          <li>{p("Review the requirements.", "Перевірте вимоги.")}</li>
          <li>{p("Once you’ve applied, record what comes next.", "Після надсилання відгуку зафіксуйте наступний крок.")}</li>
        </ol></section>
        <section id="faq"><h2>FAQ</h2><details><summary>{p("Does JobSearch apply for me?", "Сайт надсилає відгук замість мене?")}</summary>
          <p>{p("No. You decide where and what to send. The tracker helps you record what happened.", "Ні. Ви самі вирішуєте, куди й що надсилати. Трекер допомагає записати результат.")}</p></details></section>
      </>}
    </div>
    <footer className={styles.footer}><strong>JobSearch</strong><Link prefetch={false} href="/vacancies" className={styles.button}>{browse}</Link></footer>
  </div>;
}
