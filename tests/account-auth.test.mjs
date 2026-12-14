import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

// Exercise actual TSX/handlers with deterministic, in-memory dependencies only.
const require = createRequire(import.meta.url);
function fixture(file, imports) {
  const source = readFileSync(new URL("../src/" + file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports, Request, URL, Error, process: { env: {} },
    require(name) {
      if (name in imports) return imports[name];
      assert(["react", "react/jsx-runtime", "react-dom", "lucide-react", "node:crypto"].includes(name), "Unexpected import: " + name);
      return require(name);
    },
  });
  return exports;
}

function components(language, hydrated = true) {
  const imports = {
    ...(hydrated && { react: { ...require("react"), useSyncExternalStore: (_, read) => read() } }),
    "next/link": ({ href, children }) => createElement("a", { href }, children),
    "next/image": () => null,
    "./account.module.css": {},
    "@/components/providers/language-provider": { useLanguage: () => ({ language }) },
    "@/components/providers/workspace-theme": { useWorkspaceTheme: () => "system" },
    "@/app/auth/actions": { signInAction() {}, signUpAction() {}, claimAnonymousDataAction() {}, signOutAction() {} },
  };
  imports["./auth-frame"] = fixture("components/auth/auth-frame.tsx", imports);
  return {
    ...fixture("components/auth/auth-page-content.tsx", imports),
    ...fixture("components/auth/claim-page-content.tsx", imports),
    ...fixture("components/auth/account-page-content.tsx", imports),
  };
}
const render = (component, props) => renderToStaticMarkup(createElement(component, props));
for (const language of ["uk", "en"]) {
  const uk = language === "uk";
  const { AuthPageContent, ClaimPageContent, AccountShortcuts, AccountPageContent } = components(language);
  test(language + ": credentials switch without simultaneous forms; errors, unavailable and confirmation", () => {
    for (const signup of [true, false]) {
      const body = render(AuthPageContent, { configured: true, signup });
      assert.equal(body.match(/<form\b/g)?.length, 1);
      assert.equal(body.match(/<h1>/g)?.length, 1);
      assert.equal(body.match(/name="password"/g)?.length, 1);
      assert(body.includes(signup ? "new-password" : "current-password"));
      assert(body.includes(signup ? 'href="/auth"' : 'href="/auth?mode=signup"'));
      assert.match(body, /minLength="8"/i);
      const off = render(AuthPageContent, { configured: false, signup });
      assert.match(off, /<fieldset disabled=""/);
      assert(off.includes(uk ? "тимчасово недоступні" : "temporarily unavailable"));
      const error = render(AuthPageContent, { configured: true, signup, error: "PRIVATE-DETAIL" });
      assert.match(error, /role="alert"/);
      assert(!error.includes("PRIVATE-DETAIL"));
    }
    const sent = render(AuthPageContent, { configured: true, checkEmail: true });
    assert(sent.includes(uk ? "Перевірте пошту" : "Check your email"));
    assert(!sent.includes("<form"));
    assert(render(AuthPageContent, { configured: true, error: "email-limit" }).includes(uk ? "ліміт листів" : "email limit"));
  });
  test(language + ": transfer requires consent, supports optional legacy code and skip", () => {
    const claim = render(ClaimPageContent, { email: "guest@example.invalid", error: "code" });
    assert.match(claim, /<input (?=[^>]*type="checkbox")(?=[^>]*required)(?=[^>]*name="confirm")(?=[^>]*value="yes")[^>]+>/);
    assert.match(claim, /<input (?=[^>]*name="legacyCode")(?![^>]*required)[^>]+>/);
    assert.match(claim, /href="\/dashboard"/);
    assert(claim.includes(uk ? "Перевірте код" : "Check the transfer code"));
  });
  test(language + ": shortcuts distinguish zero, absence and unavailable metrics", () => {
    const summary = { resumeAvailable: true, hasResume: true, hasUploads: true, atsScore: 0, applicationCount: 0, replyCount: 0, hasDraft: false };
    const shortcuts = fields => render(AccountShortcuts, { summary: { ...summary, ...fields } });
    assert(shortcuts({}).includes("0/100"));
    assert(shortcuts({}).includes(uk ? "Відгуків ще немає" : "No applications yet"));
    assert(shortcuts({ atsScore: null }).includes(uk ? "Оцінки ATS ще немає" : "No ATS score yet"));
    assert(shortcuts({ hasResume: false }).includes(uk ? "Активного резюме немає" : "No active resume"));
    const failed = shortcuts({ resumeAvailable: false, applicationCount: null, replyCount: null, hasDraft: null });
    assert.equal(failed.split(uk ? "Дані недоступні" : "Data unavailable").length, 4);
    assert(!failed.includes("0/100"));
    const profile = render(AccountPageContent, { email: "guest@example.invalid", createdAt: "unknown", emailConfirmed: false });
    assert(profile.includes(uk ? "Пошту не підтверджено" : "Email not verified"));
    assert.match(profile, /href="\/settings"/);
    assert.equal(profile.match(/<h1>/g)?.length, 1);
  });
}

test("streaming shortcuts start in the SSR language even after the outer provider changed", () => {
  const initial = render(components("uk", false).AccountShortcuts, {});
  assert(initial.includes("My resume"));
  assert(initial.includes("Loading…"));
  assert(initial.includes('aria-busy="true"'));
  assert(render(components("uk").AccountShortcuts, {}).includes("Завантажуємо…"));
});

test("auth and transfer actions preserve destinations and do not echo provider failures", async () => {
  const submitted = [];
  let userSession = null, providerError = null, transfers = 0;
  const auth = {
    signUp: async input => {
      submitted.push(input);
      return { data: { session: userSession }, error: providerError };
    },
    signInWithPassword: async () => ({ error: providerError }),
    signOut: async () => ({}),
  };
  const { signInAction, signUpAction, claimAnonymousDataAction, signOutAction } = fixture("app/auth/actions.ts", {
    "next/headers": { headers: async () => new Headers() },
    "next/navigation": { redirect: path => { throw new Error(path); } },
    "@/lib/security/api-guard": { guardApiRoute: async () => null },
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({ auth }) },
    "@/lib/auth/identity": { getCurrentIdentity: async () => ({ authenticated: true, ownerKey: "a", anonymousOwnerKey: "b" }) },
    "@/server/services/owner-data-claim-service": { claimOwnerData: async () => { transfers++; } },
  });
  const form = new FormData();
  form.set("email", "synthetic@example.invalid");
  form.set("password", "synthetic-only");
  const redirected = (action, path) => assert.rejects(action(form), err => err.message === path);
  await redirected(signInAction, "/dashboard");
  await redirected(signUpAction, "/auth?message=confirm-email");
  assert.equal(submitted[0].email, form.get("email"));
  userSession = {};
  await redirected(signUpAction, "/auth/claim");
  providerError = { message: "PRIVATE DETAIL", code: "unknown" };
  await redirected(signUpAction, "/auth?error=auth-failed&mode=signup");
  await redirected(signInAction, "/auth?error=auth-failed");
  await redirected(claimAnonymousDataAction, "/auth/claim?error=consent");
  assert.equal(transfers, 0);
  form.set("confirm", "yes");
  await redirected(claimAnonymousDataAction, "/dashboard?dataClaimed=1");
  assert.equal(transfers, 1);
  await redirected(signOutAction, "/auth");
});
