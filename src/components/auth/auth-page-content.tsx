"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, LockKeyholeIcon, MailCheckIcon, MailIcon } from "lucide-react";

import { signInAction, signUpAction } from "@/app/auth/actions";
import { AuthFrame, Notice, Submit, useAccountText } from "./auth-frame";
import styles from "./account.module.css";

function AuthError({ error, signup }: { error: string; signup: boolean }) {
  const t = useAccountText();
  switch (error) {
    case "rate-limit":
    case "Забагато спроб. Зачекайте хвилину та повторіть.":
      return <Notice warning>{t("Забагато спроб. Спробуйте ще раз за хвилину.", "Too many attempts. Try again in a minute.")}</Notice>;
    case "email-limit":
      return <Notice warning>{t("Вичерпано ліміт листів. Спробуйте ще раз приблизно за годину.", "The email limit has been reached. Try again in about an hour.")}</Notice>;
    case "confirmation":
    case "Не вдалося підтвердити email.":
      return <Notice>{t("Не вдалося підтвердити пошту. Перевірте посилання в листі.", "Couldn’t verify your email. Check the link in the email.")}</Notice>;
    case "unverified":
      return <Notice warning>{t("Підтвердьте електронну адресу за посиланням у листі.", "Verify your address using the link in the email.")}</Notice>;
    case "sign-in-required":
      return <Notice>{t("Спочатку увійдіть у профіль.", "Please sign in first.")}</Notice>;
    case "unavailable":
      return <Notice warning>{t("Вхід і реєстрація тимчасово недоступні.", "Sign-in and registration are temporarily unavailable.")}</Notice>;
    default:
      return <Notice>{signup
        ? t("Не вдалося створити акаунт. Спробуйте ще раз.", "Couldn’t create an account. Please try again.")
        : t("Не вдалося ввійти. Перевірте пошту й пароль.", "Couldn’t sign in. Check your email and password.")}</Notice>;
  }
}

function Credentials({ signup, configured }: { signup: boolean; configured: boolean }) {
  const t = useAccountText();
  const { pending } = useFormStatus();
  const [visible, setVisible] = useState(false);
  const [badEmail, markEmail] = useState(false);
  const [badPassword, markPassword] = useState(false);
  return (
    <>
      <fieldset disabled={!configured || pending} className={styles.fields}>
        <div>
          <label className={styles.label} htmlFor="auth-email">{t("Електронна пошта", "Email")}</label>
          <div className={styles.field}>
            <MailIcon aria-hidden="true" size={18} />
            <input
              id="auth-email" type="email" name="email" required autoComplete="email"
              autoCapitalize="none" spellCheck={false} placeholder="name@example.com"
              aria-invalid={badEmail} aria-describedby={badEmail ? "email-error" : undefined}
              onInvalid={() => markEmail(true)} onInput={() => markEmail(false)}
            />
          </div>
          {badEmail && <p className={styles.invalid} id="email-error">{t("Вкажіть повну адресу електронної пошти.", "Enter your full email address.")}</p>}
        </div>
        <div>
          <label className={styles.label} htmlFor="auth-password">{t("Пароль", "Password")}</label>
          <div className={styles.field}>
            <LockKeyholeIcon aria-hidden="true" size={18} />
            <input
              id="auth-password" type={visible && !pending ? "text" : "password"}
              name="password" minLength={8} required autoComplete={signup ? "new-password" : "current-password"}
              autoCapitalize="none" spellCheck={false} aria-invalid={badPassword}
              aria-describedby={signup || badPassword ? "password-hint" : undefined}
              onInvalid={() => markPassword(true)} onInput={() => markPassword(false)}
            />
            {configured && <button
              type="button" className={styles.eye} aria-controls="auth-password"
              aria-label={visible ? t("Сховати пароль", "Hide password") : t("Показати пароль", "Show password")}
              onClick={() => setVisible(value => !value)}
            >
              {visible && !pending ? <EyeOffIcon size={18} aria-hidden="true" /> : <EyeIcon size={18} aria-hidden="true" />}
            </button>}
          </div>
          {(signup || badPassword) && <p id="password-hint" className={badPassword ? styles.invalid : styles.hint}>{t("Щонайменше 8 символів.", "At least 8 characters.")}</p>}
        </div>
        <Submit
          label={signup ? t("Створити акаунт", "Create account") : t("Увійти", "Sign in")}
          working={signup ? t("Створюємо акаунт…", "Creating account…") : t("Входимо…", "Signing in…")}
        />
      </fieldset>
      <p className={styles.switchMode}>
        {signup ? t("Уже є акаунт?", "Already have an account?") : t("Ще немає акаунта?", "New to JobSearch?")}
        {!pending && <Link href={signup ? "/auth" : "/auth?mode=signup"} prefetch={false}>
          {signup ? t("Увійти", "Sign in") : t("Створити акаунт", "Create account")}
        </Link>}
      </p>
    </>
  );
}

export function AuthPageContent({ configured, error, signup, checkEmail }: {
  configured: boolean;
  signup: boolean;
  error?: string;
  checkEmail: boolean;
}) {
  const t = useAccountText();
  if (configured && checkEmail && !error) {
    return (
      <AuthFrame view="signup">
        <div className={styles.completion}>
          <span><MailCheckIcon aria-hidden="true" size={31} /></span>
          <h1>{t("Перевірте пошту", "Check your email")}</h1>
          <p className={styles.sub}>{t("Щоб завершити реєстрацію, відкрийте лист і підтвердьте свою електронну адресу.", "Open the email and confirm your address to finish signing up.")}</p>
          <Link href="/auth" className={styles.button}>
            <ArrowLeftIcon aria-hidden="true" size={17} />{t("Повернутися до входу", "Back to sign in")}
          </Link>
        </div>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame view={signup ? "signup" : "login"}>
      <h1>{signup ? t("Створіть акаунт", "Create an account") : t("З поверненням!", "Welcome back!")}</h1>
      <p className={styles.sub}>{signup
        ? t("Після реєстрації ви зможете перенести гостьові дані до свого профілю.", "After signing up, you can transfer your guest data to your profile.")
        : t("Увійдіть, щоб продовжити пошук роботи.", "Sign in to continue your job search.")}</p>
      {(!configured || error) && <AuthError error={configured && error ? error : "unavailable"} signup={signup} />}
      <form key={signup ? "signup" : "login"} action={signup ? signUpAction : signInAction}>
        <Credentials signup={signup} configured={configured} />
      </form>
    </AuthFrame>
  );
}
