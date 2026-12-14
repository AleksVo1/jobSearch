# Integrated external vacancies · development fixture

Base: `b59546ff8ab5eed1f75b6c2e95175936042d50e7`. This change owns only the vacancies view, localized external cards/dialog/filter, a typed fixture and tests. It does not connect adopters to the preview/details API, provider, database writer, source registry, cron, scopes, or application flow. The separate private Back contract revision was reviewed at `0fbd075667e00496930c7daf801ee36d55bbb115`; the browser checks replace its reader with a fixture, not the real endpoint.

## Opt-in and scope

The page accepts the synthetic fixture only in a Next **development** process with server-side `JOB_SEARCH_EXTERNAL_FEED_FIXTURE=synthetic`. Production ignores this switch. No setting is created or enabled. Local examples are invented, marked as fixture data, and have no automatic provider reads or writes. Source navigation is an ordinary link to the original validated native fixture value and happens only if a person explicitly follows it; the test runner does not follow links or permit such a connection. For a completely isolated preview use the browser test below rather than replacing the existing private workspace's config.

- With the flag off the original native UI, scope, lookup arguments, columns, counts and pagination remain intact; no external options or cards are injected. An old external filter URL falls back to the regular source selection when the fixture is off.
- With the flag on, each external result is an element of the actual vacancy list, not a separate preview pane. Deduplication is only within the external slice by provider + stable external ID, never text/title and never across the database.
- Preserve native page membership and indicators. Eligible external rows are added to the first visible slice only. Jobicy publication dates can interleave with native visible dates; Himalayas update dates are displayed as updates and never used as if they were publication dates. Undated external records follow dated rows. No global mixed pagination, revised counts, merged hidden state or exhaustive provider coverage is implied.
- The regular Source control offers Jobicy/Himalayas separately only under the fixture gate. For a selected external source, do not fetch native cards; native statistics/facets keep their original scope. Filter by synthetic source/search/work format and known query scope; an experience/relevance claim is not invented where the contract has none.
- Outage/backoff, bounded results and stale results are identified independently of a genuinely empty response. Existing native rows remain available on external failures. External hidden/closed or expired fixtures and explicit country exclusions do not enter the list; unconfirmed eligibility stays unconfirmed.
- The external card never receives internal compare, save, apply, hide or related-status actions. Source attribution is visible. Jobicy detail and native listing are separate controls; Himalayas native Apply and attribution can have different destinations. Links use the original validated URL, not an ATS redirect or a local application event.
- Details open through the same modal pattern as vacancy analysis, explicitly ask the fixture loader by its provider/opaque ID, and render full supported text provided by that fixture as headings, paragraphs and lists. No HTML rendering. Closed, expired, missing, unavailable and backoff are distinct. A terminal unavailable-at-source state removes the native action; an unavailable description does not invent text and offers the original link. An old response cannot replace a newer or dismissed dialog.
- Actual endpoint wiring and authorization, commercial content reuse/approval, provider closure, full upstream content retrieval, and production status are separate gates. Keep the development fixture off in a deployed environment.

## Reproduce locally

```sh
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/external-pilot-feed.test.mjs
BROWSER_EXECUTABLE_PATH=/path/to/chromium PILOT_FEED_EVIDENCE=./pilot-evidence \
  node scripts/test-external-pilot-feed-ui.mjs
```

The browser runner clones app files to disposable adjacent scratch, reuses existing dependencies without installation, and uses a loopback dev Next instance. It substitutes all five native vacancy service imports and controls fixture states in that temporary copy only. It intercepts and denies external and API requests. The 12 invented native cards prove first-page/native pagination membership; no actual account, DB rows, candidate, provider host or mutation is used.
