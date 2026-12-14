# Public landing locale and canonical URL

Today the landing page has one public URL. It renders an English document for a
fresh request and lets visitors switch its interface to Ukrainian in the
browser. The absolute canonical is the production home URL, including when the
page is opened with tracking parameters. The English metadata matches the
initial HTML. No hreflang is published for a client-only language state.

## Adding separately indexable language versions

- Keep / as the English landing and add a directly accessible /uk only when it
  serves a complete Ukrainian document without JavaScript, cookies or redirects
  based on the visitor.
- Render the language, title, description, headings and demo copy on the server.
  Use / and /uk as the respective self-canonical URLs.
- Publish reciprocal en/uk alternates on both pages; use x-default for the
  chosen default. Ukrainian is uk for hreflang. Only link URLs that actually
  return 200 and are meant to be indexed.
- Use real links in the landing language switcher, add both production pages
  to the sitemap, and keep workspace/auth URLs and Preview deployments out of
  the index. Check both HTML responses and their metadata without JavaScript.

## Local release check

Run the browser test against an isolated production build (`next build`, then
`next start`), with `LANDING_TEST_ORIGIN` set to its loopback URL and
`LANDING_CHROMIUM_PATH` to a local Chromium executable. Run
`node --test tests/landing-localization.test.mjs`. It checks the HTML before
JavaScript, the language switch and reload, and the unchanged canonical.
