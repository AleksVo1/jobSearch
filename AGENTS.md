# AGENTS.md

## Project

Crypto News & Signals Telegram bot with Mini App.

Modules: Telegram Bot, Mini App, news/market parsers, wallet analyzer, spot/futures analytics, Risk Engine, AI explanations, backend API, database, cron/jobs, notifications.

## Goal

Minimize Codex credit usage without reducing safety or correctness.

## Agent Rules

Use the main agent for simple tasks.

Use subagents only for:

- large codebase analysis
- parser/API/security review
- complex bug investigation
- risky cross-module changes
- final release review

Do not use subagents for one-file changes, text updates, small UI fixes, formatting, or simple refactoring.

Limits:

- default: main agent only
- medium task: up to 2 subagents
- complex task: up to 4 subagents

Each subagent gets one narrow task. Avoid duplicate file inspection.

Preferred roles:

- explorer — find relevant files and data flow
- worker — make small targeted changes
- reviewer — check bugs, security, and regressions

## Work Rules

- Inspect only task-related files.
- Avoid full-project scans.
- Make small targeted changes.
- Do not rewrite unrelated code.
- Reuse existing logic, types, and style.
- Add dependencies/docs only when required.
- Do not commit or push unless requested.

## Validation Rules

Run only relevant checks:

- targeted tests
- API/parser tests for changed flows
- lint/type check for changed files
- Mini App smoke test for UI changes
- cron/job check for scheduled flows
- build only for shared config, types, routing, or release validation

Run the full suite only for shared or cross-module changes.

Verify service/endpoint, schema, timestamps, fallback, AI/backend consistency, and regressions.

If a check cannot run, state what, why, and what needs manual verification.

## Crypto Signal Rules

Signals must use normalized backend data, not news alone.

Use available verified inputs: news, price, volume, RSI, MACD, Bollinger, support/resistance, market trend, sentiment, wallet/exchange flows, volatility, liquidity, funding, Open Interest, liquidations, and risk factors.

Keep spot and futures separate.

Each signal should include:

- asset and market type
- direction and strength
- confidence and risk
- horizon: 15m, 1h, or 1d
- short explanation
- metrics, sources, and timestamps

Backend calculates metrics, direction, and risk. AI only explains prepared data.

AI must not invent metrics, replace Risk Engine logic, silently contradict backend data, treat stale data as current, or give direct financial advice.

If data is missing, stale, or conflicting, return neutral or low confidence.

Top-100 coverage must not depend only on news, watchlist, cache, BTC, or ETH.

## BTC Wallet Rules

- Top 100 wallets: CoinCarp
- balance/history: Blockchair
- validate address, source, and timestamp
- distinguish missing data from zero activity
- reuse fresh cache
- process scheduled checks in batches
- treat wallet activity as one signal factor

## Parser Rules

Use a separate adapter/service per provider.

Handle empty/invalid responses, invalid JSON, missing fields, timeout, network error, rate limit, partial/stale data, duplicates, and symbol collisions.

Normalize symbols, pairs, numbers, currencies, timestamps, source, and freshness.

One provider failure must not break the full pipeline.

Use fallback only for equivalent data and record the actual provider.

Never replace missing values with zero or stale timestamps with current time.

Keep retries limited and provider-specific.

## AI Runtime Rules

AI is the explanation layer, not the calculation layer.

Before AI:

- validate and normalize data
- remove duplicates and unused context
- calculate metrics and risk
- check freshness
- reuse cache when input is unchanged

Read model routing from config.

Preferred:

- primary: `gpt-4.1-mini`
- fallback: `gpt-4.1o-mini`

Do not use AI for formatting, sorting, filtering, deduplication, simple calculations, indicators, risk scores, timestamp checks, or Top-100 selection.

Keep prompts limited to one asset, market type, horizon, and required context.

Do not resend unchanged news, candles, or market context.

Log requested/actual model, duration, fallback/reason, success/error, input hash, prompt version, and asset count.

Validate AI output against backend metrics, timestamps, asset, horizon, and risk.

On AI failure:

- return deterministic backend result when possible
- mark AI explanation unavailable
- use fallback once
- do not retry indefinitely

## Output Rules

Answer in Ukrainian. Be short, practical, and evidence-based.

Do not repeat the task, add generic advice, describe unrelated code, claim checks without evidence, hide skipped validation, or expose secrets.

For analysis provide: location, cause, required change, responsible layer, and verification.

Final response format:

### Змінено
- ...

### Перевірено
- ...

### Не змінено
- ...

### Потрібно вручну
- ...

### Ризики
- ...
