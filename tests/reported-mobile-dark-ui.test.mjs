import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const file = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
const sources = file('app/settings/page.tsx') + file('app/settings/source-card.tsx');
const vacancy = file('app/vacancies/[id]/page.tsx');
const description = file('components/vacancies/vacancy-description-card.tsx');
const header = file('components/layout/app-header.tsx');
const account = file('components/layout/header-account-actions.tsx');
const palette = file('app/globals.css');

test('Sources in Settings keeps paired colors, history, focus and expandable summaries', () => {
  assert.doesNotMatch(sources, /(?:bg|text|border)-(?:white|slate-|emerald-|amber-)|WebkitTextFillColor/);
  for (const pair of ['bg-card text-card-foreground','bg-muted text-foreground','bg-success text-success-foreground','bg-warning px-3 py-2 text-warning-foreground']) assert.ok(sources.includes(pair), pair);
  assert.match(sources, /<summary className="[^"]*focus-visible:ring-ring/);
  assert.match(sources, /href="\/parser-runs"[^>]+buttonVariants\(/);
});

test('Vacancy title/back/action and translation states use semantic colors without changing the route or behavior', () => {
  assert.doesNotMatch(vacancy + description, /(?:bg|text|border)-(?:white|slate-|emerald-|red-|sky-)/);
  assert.match(vacancy, /href=\{listReturn.href\}[^>]+text-muted-foreground[^>]+hover:text-foreground[^>]+focus-visible:outline-ring/);
  assert.match(vacancy, /<Card>[\s\S]+?<CardTitle[^>]+wrap-anywhere/);
  assert.match(vacancy, /bg-success text-success-foreground"><JobText uk="Нова" en="New"/);
  assert.match(vacancy, /grid min-w-0 gap-2 sm:grid-cols-2 lg:flex/);
  assert.match(description, /bg-info[^"]+text-info-foreground/);
  assert.match(description, /bg-destructive\/10[^"]+text-card-foreground/);
});

test('Mobile title is full width beneath the preserved sticky control row', () => {
  assert.match(header, /sticky top-0 z-20 h-14/);
  assert.match(header, /<p className="hidden[^"]+truncate md:block[^"]*">\{t\(titleKey\)\}<\/p>/);
  assert.match(header, /<\/header>\s*<p className="[^"]+wrap-anywhere md:hidden">\{t\(titleKey\)\}<\/p>/);
  for (const id of ['SidebarTrigger','href="/"','href="/notifications"','LanguageSwitcher workspace','HeaderAccountActions','href="#main-content"']) assert.ok(header.includes(id), id);
  for (const id of ['href="/account"','signOutAction','href="/auth"','t("nav.signIn")']) assert.ok(account.includes(id), id);
  assert.match(header, /text-foreground[^>]+><BellIcon aria-hidden/);
});

test('Confirmed accent token pair contrast is at least 4.5:1 in both palettes', () => {
  const luminance = color => color.slice(1).match(/../g).map(n => parseInt(n, 16) / 255)
    .map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
    .reduce((sum,n,i) => sum + n * [.2126,.7152,.0722][i],0);
  for (const token of ['success','info','warning']) {
    const pairs = [...palette.matchAll(new RegExp('--' + token + ': (#[a-f0-9]{6});\\s*--' + token + '-foreground: (#[a-f0-9]{6});','gi'))];
    assert.equal(pairs.length,2);
    for (const [,a,b] of pairs) {
      const [low, high] = [luminance(a),luminance(b)].sort((x,y)=>x-y);
      assert.ok((high + .05) / (low + .05) >= 4.5, token);
    }
  }
});
