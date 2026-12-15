"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon, ExternalLinkIcon, MailIcon } from "lucide-react";

import type { Locale } from "@/components/landing-preview/routes";

const GITHUB_ISSUES_URL = "https://github.com/AleksVo1/jobSearch/issues/new";
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";

const labels = {
  uk: {
    heading: "Підготувати звернення",
    intro:
      "Заповніть коротку форму нижче — ми сформуємо структурований текст, який можна скопіювати в один клік, відкрити як GitHub Issue або надіслати поштою.",
    topicLabel: "Тема звернення",
    topics: [
      { value: "question", label: "Питання про сервіс" },
      { value: "bug", label: "Технічна проблема / баг" },
      { value: "idea", label: "Пропозиція або нове джерело вакансій" },
      { value: "privacy", label: "Запит щодо персональних даних" },
    ],
    pageLabel: "Розділ або сторінка (необов’язково)",
    pagePlaceholder: "Наприклад: /applications, /hr-agent, /english-learning",
    messageLabel: "Опис звернення",
    messagePlaceholder:
      "Опишіть кроки, очікуваний і фактичний результат або суть запитання. Не додавайте паролів, кодів входу чи приватного резюме.",
    validationError: "Додайте короткий опис звернення (щонайменше 10 символів).",
    copyBtn: "Скопіювати текст звернення",
    copiedBtn: "Скопійовано!",
    githubBtn: "Відкрити GitHub Issue",
    emailBtn: "Надіслати на email",
    clearBtn: "Очистити",
    note: "Підготовлений текст залишається лише у вашому браузері, доки ви самі не надішлете його через обраний канал. Не додавайте паролі чи конфіденційні документи.",
  },
  en: {
    heading: "Prepare a message",
    intro:
      "Fill in the fields below to generate a clean, structured message you can copy in one click, open as a GitHub Issue, or send by email.",
    topicLabel: "Topic",
    topics: [
      { value: "question", label: "Product question" },
      { value: "bug", label: "Technical issue / bug report" },
      { value: "idea", label: "Feature suggestion or new job source" },
      { value: "privacy", label: "Personal data request" },
    ],
    pageLabel: "Section or page path (optional)",
    pagePlaceholder: "e.g. /applications, /hr-agent, /english-learning",
    messageLabel: "Details",
    messagePlaceholder:
      "Describe your steps, expected vs. actual result, or question. Never include passwords, one-time codes, or private resumes.",
    validationError: "Please enter a brief description (at least 10 characters).",
    copyBtn: "Copy formatted message",
    copiedBtn: "Copied!",
    githubBtn: "Open GitHub Issue",
    emailBtn: "Send via email",
    clearBtn: "Clear",
    note: "Your draft stays in your browser until you send it through your chosen channel. Never include passwords or confidential documents.",
  },
} as const;

export function PublicContactForm({ locale }: { locale: Locale }) {
  const t = labels[locale];
  const [topic, setTopic] = useState<string>(t.topics[0].value);
  const [pagePath, setPagePath] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedTopicLabel =
    t.topics.find((item) => item.value === topic)?.label ?? t.topics[0].label;

  function buildFormattedText() {
    const lines = [
      `[${selectedTopicLabel}]`,
      ...(pagePath.trim() ? [`Page: ${pagePath.trim()}`] : []),
      "",
      message.trim(),
    ];
    return lines.join("\n");
  }

  function validate(): boolean {
    if (message.trim().length < 10) {
      setError(t.validationError);
      return false;
    }
    setError(null);
    return true;
  }

  async function handleCopy() {
    if (!validate()) return;
    try {
      await navigator.clipboard.writeText(buildFormattedText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  function handleGithubIssue() {
    if (!validate()) return;
    const title = encodeURIComponent(
      `[JobSearch] ${selectedTopicLabel}${pagePath.trim() ? ` (${pagePath.trim()})` : ""}`
    );
    const body = encodeURIComponent(buildFormattedText());
    window.open(`${GITHUB_ISSUES_URL}?title=${title}&body=${body}`, "_blank", "noopener,noreferrer");
  }

  function handleEmail() {
    if (!CONTACT_EMAIL || !validate()) return;
    const subject = encodeURIComponent(`[JobSearch] ${selectedTopicLabel}`);
    const body = encodeURIComponent(buildFormattedText());
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  }

  return (
    <section className="contact-form-section" id="contact-form">
      <h2 tabIndex={-1}>{t.heading}</h2>
      <p className="form-intro">{t.intro}</p>
      <form
        className="preview-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void handleCopy();
        }}
      >
        <div className="form-grid">
          <div className="field">
            <label htmlFor={`contact-topic-${locale}`}>{t.topicLabel}</label>
            <select
              id={`contact-topic-${locale}`}
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
            >
              {t.topics.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`contact-page-${locale}`}>{t.pageLabel}</label>
            <input
              id={`contact-page-${locale}`}
              type="text"
              maxLength={120}
              value={pagePath}
              placeholder={t.pagePlaceholder}
              onChange={(event) => setPagePath(event.target.value)}
            />
          </div>
          <div className="field field-wide">
            <label htmlFor={`contact-message-${locale}`}>{t.messageLabel}</label>
            <textarea
              id={`contact-message-${locale}`}
              rows={5}
              maxLength={1200}
              value={message}
              placeholder={t.messagePlaceholder}
              aria-invalid={Boolean(error)}
              onChange={(event) => {
                setMessage(event.target.value);
                if (error && event.target.value.trim().length >= 10) setError(null);
              }}
            />
            <div className="form-hints">
              <p className="field-help">{t.note}</p>
              <span aria-hidden="true" className="count">
                {message.length} / 1200
              </span>
            </div>
            {error ? (
              <p className="field-error" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn">
            {copied ? <CheckIcon size={17} aria-hidden /> : <CopyIcon size={17} aria-hidden />}
            {copied ? t.copiedBtn : t.copyBtn}
          </button>
          <button type="button" className="reset-btn" onClick={handleGithubIssue}>
            <ExternalLinkIcon size={16} aria-hidden />
            {t.githubBtn}
          </button>
          {CONTACT_EMAIL ? (
            <button type="button" className="reset-btn" onClick={handleEmail}>
              <MailIcon size={16} aria-hidden />
              {t.emailBtn}
            </button>
          ) : null}
          {message || pagePath ? (
            <button
              type="button"
              className="reset-btn"
              onClick={() => {
                setMessage("");
                setPagePath("");
                setError(null);
                setCopied(false);
              }}
            >
              {t.clearBtn}
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
