"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { buildHrInterviewPrep } from "@/features/hr-agent/interview-prep";

import styles from "./review.module.css";

export function HrPractice({ title, description, pitch }: {
  title: string; description: string; pitch: () => void;
}) {
  const { language } = useLanguage();
  const t = (uk: string, en: string) => language === "uk" ? uk : en;
  // Practice for an unsubmitted job uses only the selected description.
  // Never create an application or fetch the private case bank to unlock it.
  const prep = useMemo(() => buildHrInterviewPrep({ title, description, language, cases: [] }), [description, language, title]);
  return <div className="space-y-5">
    {prep.warnings.map(line => <p key={line} className={styles.caption}>{line}</p>)}
    {prep.topics.length > 0 && <section><h2 className={styles.heading}>{t("Теми з опису", "Topics from the job")}</h2>
      {prep.topics.map(topic => <details key={topic.key}>
        <summary className={styles.link}>{topic.label}</summary>
        <blockquote className={styles.paper}>{topic.jobEvidence}</blockquote>
        <Link prefetch={false} href={topic.knowledgeHref} className={styles.link}>{t("Перейти до бази знань", "Open knowledge base")}</Link>
      </details>)}
    </section>}
    <section><h2 className={styles.heading}>{t("Технічні запитання для практики", "Technical practice questions")}</h2>
      <ol className="list-decimal space-y-3 pl-5 text-sm">{prep.technicalQuestions.map(item => <li key={item.question}>{item.question}
        {item.jobEvidence && <blockquote className={styles.caption}>{item.jobEvidence}</blockquote>}
      </li>)}</ol>
    </section>
    <section><h2 className={styles.heading}>{t("Приклади з досвіду", "Examples from your work")}</h2>
      <ol className="list-decimal space-y-3 pl-5 text-sm">{prep.behavioralQuestions.map(item => <li key={item.question}>{item.question}</li>)}</ol>
    </section>
    {prep.sqlExercises.length > 0 && <section><h2 className={styles.heading}>{t("Практика SQL", "SQL practice")}</h2>
      {prep.sqlExercises.map(exercise => <div key={exercise.id}><Link prefetch={false} className={styles.link} href={exercise.href}>{exercise.title}</Link><p className={styles.caption}>{exercise.reason}</p></div>)}
    </section>}
    <details><summary className={styles.link}>{t("Що повторити", "What to review")}</summary>
      <ul className="list-disc space-y-2 pl-5 text-sm">{[...prep.checklist, ...(prep.followUpProbes ?? [])].map((item, i) => <li key={i}>{item}</li>)}</ul>
    </details>
    <button className={styles.secondary} onClick={pitch}>{t("Самопрезентація та поради", "Screening pitch and suggestions")}</button>
    <p className={styles.caption}>{t("Для наявного відгуку план із власними кейсами доступний у трекері на етапі скринінгу, запланованої співбесіди або тестового завдання.", "For an existing application, practice with saved cases is available in the tracker at screening, scheduled interview or test task stages.")}</p>
    <Link prefetch={false} className={styles.link} href="/applications">{t("Перейти до відгуків", "View applications")}</Link>
  </div>;
}
