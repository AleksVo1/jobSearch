"use client";

import Link from "next/link";
import { KeyRoundIcon } from "lucide-react";
import { useState } from "react";
import { useFormStatus } from "react-dom";

import { claimAnonymousDataAction } from "@/app/auth/actions";
import { AuthFrame, Notice, Submit, useAccountText } from "./auth-frame";
import styles from "./account.module.css";

function ClaimFields({ email, error }: { email: string | null; error?: string }) {
  const t = useAccountText();
  const { pending } = useFormStatus();
  const [legacy, setLegacy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [missingConsent, setMissingConsent] = useState(error === "consent");
  const [badCode, setBadCode] = useState(error === "code");
  return (
    <>
      <h1>{t("Перенести гостьові дані?", "Transfer guest data?")}</h1>
      <p className={styles.sub} aria-live="polite">
        {legacy
          ? t("Історичні дані буде перенесено до акаунта", "Historical data will be moved to")
          : t("Дані з цього браузера буде перенесено до акаунта", "Data from this browser will be moved to")}
        {" "}<strong className="text-foreground">{email || t("поточного користувача", "your current account")}</strong>.{" "}
        {t("Це можна зробити лише один раз.", "This is a one-time transfer.")}
      </p>
      {error && error !== "consent" && error !== "code" && <Notice>
        {error === "claimed"
          ? t("Ці гостьові дані вже перенесено до іншого профілю.", "This guest data has already been transferred to another profile.")
          : t("Не вдалося перенести дані. Спробуйте ще раз.", "Couldn’t transfer your data. Please try again.")}
      </Notice>}
      <fieldset disabled={pending} className={styles.fields}>
        <div>
          <label className={styles.consent}>
            <input type="checkbox" name="confirm" required value="yes" checked={confirmed}
              onInvalid={() => setMissingConsent(true)}
              aria-describedby={missingConsent ? "consent-error" : undefined}
              aria-invalid={missingConsent}
              onChange={event => {
                setConfirmed(event.target.checked);
                setMissingConsent(false);
              }}
            />
            <span>{t("Підтверджую перенесення цих даних до мого профілю.", "I confirm the transfer of this data to my profile.")}</span>
          </label>
          {missingConsent && <p id="consent-error" className={styles.invalid} role="alert">
            {t("Підтвердьте перенесення або пропустіть цей крок.", "Confirm the transfer or skip this step.")}
          </p>}
        </div>
        <div>
          <label className={styles.label} htmlFor="legacy-code">{t("Код для старих даних", "Legacy data code")}</label>
          <div className={styles.field}>
            <KeyRoundIcon size={18} aria-hidden="true" />
            <input id="legacy-code" type="password" autoComplete="off" name="legacyCode"
              placeholder={t("Необов’язково", "Optional")} aria-invalid={badCode}
              aria-describedby={badCode ? "code-error" : undefined}
              onChange={event => {
                const useLegacy = Boolean(event.target.value.trim());
                // A consent for this browser's data is not a consent for the legacy source.
                if (legacy !== useLegacy) {
                  setLegacy(useLegacy);
                  if (confirmed) setMissingConsent(true);
                  setConfirmed(false);
                }
                setBadCode(false);
              }}
            />
          </div>
          {badCode && <p id="code-error" className={styles.invalid} role="alert">{t("Перевірте код перенесення.", "Check the transfer code.")}</p>}
        </div>
        <Submit label={t("Перенести дані", "Transfer data")} working={t("Переносимо дані…", "Transferring…")} />
        {pending
          ? <button className={styles.button} type="button" disabled>{t("Пропустити", "Skip")}</button>
          : <Link href="/dashboard" className={styles.button} prefetch={false}>{t("Пропустити", "Skip")}</Link>}
      </fieldset>
    </>
  );
}

export function ClaimPageContent({ email, error }: { email: string | null; error?: string }) {
  return (
    <AuthFrame view="claim">
      <form action={claimAnonymousDataAction}>
        <ClaimFields email={email} error={error} />
      </form>
    </AuthFrame>
  );
}
