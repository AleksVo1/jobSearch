import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const defaultCheckout = fileURLToPath(new URL("../", import.meta.url));
const checkout = resolve(process.env.COPY_RACE_FIXTURE_CHECKOUT || defaultCheckout);
const load = createRequire(join(checkout, "package.json"));
const esbuild = load("esbuild");
const postcss = load("postcss");
const tailwind = load("@tailwindcss/postcss");
const route = "/vacancies/f00d0000-0000-4000-8000-000000000001";
const vacancyId = route.split("/").at(-1);

const appSource = `
  import { LanguageProvider } from "@/components/providers/language-provider";
  import { CoverLetterBlock } from "@/components/vacancies/cover-letter-block";
  function Fixture() {
    return <LanguageProvider>
      <main className="mx-auto flex min-h-svh w-full max-w-xl items-start p-4" data-native-i18n>
        <section className="w-full" aria-label="Synthetic cover letter fixture">
          <CoverLetterBlock vacancyId="${vacancyId}" initialLetter={null} />
        </section>
      </main>
    </LanguageProvider>;
  }
`;

const config = {
  absWorkingDir: checkout, bundle: true, write: false, jsx: "automatic", tsconfig: join(checkout, "tsconfig.json"),
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
};
const globals = join(checkout, "src/app/globals.css");
const [serverBundle, browserBundle, css] = await Promise.all([
  esbuild.build({
    ...config, platform: "node", format: "cjs", packages: "external",
    stdin: { contents: appSource + 'import { renderToString } from "react-dom/server"; module.exports = renderToString(<Fixture />);', resolveDir: checkout, loader: "tsx" },
  }),
  esbuild.build({
    ...config, platform: "browser", format: "iife",
    stdin: { contents: appSource + 'import { hydrateRoot } from "react-dom/client"; hydrateRoot(document.querySelector("#root"), <Fixture />);', resolveDir: checkout, loader: "tsx" },
  }),
  postcss([tailwind({ base: checkout, optimize: false })]).process(readFileSync(globals, "utf8"), { from: globals }),
]);

const rendered = { exports: {} };
new Function("module", "exports", "require", serverBundle.outputFiles[0].text)(rendered, rendered.exports, load);
assert.equal(typeof rendered.exports, "string");

const markup = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script>try { if(localStorage.getItem("job-search-theme")==="dark") document.documentElement.classList.add("dark"); } catch {}</script>
<title>Local copy-state fixture</title><link rel="stylesheet" href="/cover-copy-fixture.css"></head>
<body><div id="root">${rendered.exports}</div><script defer src="/cover-copy-fixture.js"></script></body></html>`;

const contents = new Map([
  [route, ["text/html; charset=utf-8", markup]],
  ["/cover-copy-fixture.css", ["text/css; charset=utf-8", css.css]],
  ["/cover-copy-fixture.js", ["text/javascript; charset=utf-8", browserBundle.outputFiles[0].text]],
]);
const fixture = createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
  const entry = request.method === "GET" ? contents.get(path) : undefined;
  if (!entry) {
    response.writeHead(404, { "Content-Type": "text/plain", "Cache-Control": "no-store" }).end("Synthetic fixture only");
    return;
  }
  response.writeHead(200, { "Content-Type": entry[0], "Cache-Control": "no-store" }).end(entry[1]);
});
fixture.listen(0, "127.0.0.1", () => {
  console.log(`VACANCY_ANALYSIS_FIXTURE_READY http://127.0.0.1:${fixture.address().port}${route}`);
});
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => fixture.close());
