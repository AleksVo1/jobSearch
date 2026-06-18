import { existsSync } from "node:fs";

import { JoobleApiError, type JoobleSearchParams, type JoobleSearchResponse } from "@/server/connectors/jooble/client";

interface JsonLdNode {
  [key: string]: unknown;
}

const LOCAL_CHROME_CANDIDATES = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium-browser",
  "/usr/bin/chromium",
].filter((value): value is string => Boolean(value));

function buildSearchUrl(params: JoobleSearchParams) {
  const url = new URL("https://ua.jooble.org/SearchResult");
  url.searchParams.set("ukw", params.keywords);
  url.searchParams.set("rgns", params.location);

  if ((params.page ?? 1) > 1) {
    url.searchParams.set("p", String(params.page));
  }

  return url.toString();
}

function resolveLocalChromeExecutable() {
  return LOCAL_CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
}

async function resolveChromeExecutable() {
  if (process.env.VERCEL) {
    const chromium = await import("@sparticuz/chromium");
    return chromium.default.executablePath();
  }

  const executablePath = resolveLocalChromeExecutable();

  if (!executablePath) {
    throw new JoobleApiError(
      "Chrome executable was not found for Jooble browser parser",
      "jooble_browser_unavailable"
    );
  }

  return executablePath;
}

async function resolveLaunchArgs() {
  if (process.env.VERCEL) {
    const chromium = await import("@sparticuz/chromium");
    return chromium.default.args;
  }

  return [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-blink-features=AutomationControlled",
    "--window-size=1440,900",
  ];
}

function isCloudflareChallenge(title: string, bodyText: string) {
  const haystack = `${title}\n${bodyText}`.toLowerCase();

  return (
    haystack.includes("just a moment") ||
    haystack.includes("security verification") ||
    haystack.includes("enable javascript and cookies to continue") ||
    haystack.includes("performance and security by cloudflare")
  );
}

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function stripHtml(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function toSalaryText(baseSalary: JsonLdNode | undefined) {
  if (!baseSalary || typeof baseSalary !== "object") {
    return undefined;
  }

  const currency = normalizeText(baseSalary.currency);
  const value = baseSalary.value;
  if (!value || typeof value !== "object") {
    return currency || undefined;
  }

  const minValue = Number((value as JsonLdNode).minValue);
  const maxValue = Number((value as JsonLdNode).maxValue);

  if (Number.isFinite(minValue) && Number.isFinite(maxValue)) {
    return `${minValue}-${maxValue} ${currency}`.trim();
  }

  if (Number.isFinite(minValue)) {
    return `${minValue} ${currency}`.trim();
  }

  return currency || undefined;
}

function toLocation(jobLocation: unknown) {
  const entries = Array.isArray(jobLocation) ? jobLocation : [jobLocation];
  const parts = entries
    .flatMap((entry) => {
      if (!entry || typeof entry !== "object") {
        return [];
      }

      const address = (entry as JsonLdNode).address;
      if (!address || typeof address !== "object") {
        return [];
      }

      const city = normalizeText((address as JsonLdNode).addressLocality);
      const region = normalizeText((address as JsonLdNode).addressRegion);
      const country = normalizeText((address as JsonLdNode).addressCountry);

      return [[city, region, country].filter(Boolean).join(", ")];
    })
    .filter(Boolean);

  return parts[0];
}

function extractJobPosting(node: JsonLdNode) {
  const title = normalizeText(node.title);
  const link = normalizeText(node.url);
  const identifier = node.identifier;
  const externalId =
    typeof identifier === "object" && identifier
      ? normalizeText((identifier as JsonLdNode).value) ||
        normalizeText((identifier as JsonLdNode).name)
      : normalizeText(identifier);

  return {
    id: externalId || link || title,
    title,
    company: normalizeText(
      typeof node.hiringOrganization === "object" && node.hiringOrganization
        ? (node.hiringOrganization as JsonLdNode).name
        : undefined
    ),
    snippet: stripHtml(normalizeText(node.description)),
    location: toLocation(node.jobLocation),
    salary: toSalaryText(
      typeof node.baseSalary === "object" && node.baseSalary
        ? (node.baseSalary as JsonLdNode)
        : undefined
    ),
    updated: normalizeText(node.datePosted) || normalizeText(node.validThrough),
    link,
    source: link,
  };
}

function collectJobPostings(node: unknown): JsonLdNode[] {
  if (!node || typeof node !== "object") {
    return [];
  }

  if (Array.isArray(node)) {
    return node.flatMap((entry) => collectJobPostings(entry));
  }

  const typedNode = node as JsonLdNode;
  const nodeType = normalizeText(typedNode["@type"]);
  if (nodeType === "JobPosting") {
    return [typedNode];
  }

  if (nodeType === "ItemList" && Array.isArray(typedNode.itemListElement)) {
    return typedNode.itemListElement.flatMap((entry) => {
      if (!entry || typeof entry !== "object") {
        return [];
      }

      const item = (entry as JsonLdNode).item;
      return collectJobPostings(item ?? entry);
    });
  }

  return Object.values(typedNode).flatMap((value) => collectJobPostings(value));
}

export async function searchJoobleVacanciesByBrowser(
  params: JoobleSearchParams
): Promise<JoobleSearchResponse> {
  const { launch } = await import("puppeteer-core");
  const executablePath = await resolveChromeExecutable();
  const args = await resolveLaunchArgs();
  const browser = await launch({
    executablePath,
    headless: true,
    args,
    defaultViewport: {
      width: 1440,
      height: 900,
    },
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36"
    );
    await page.setExtraHTTPHeaders({
      "accept-language": "en-US,en;q=0.9,uk;q=0.8",
    });
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, "webdriver", {
        get: () => false,
      });
    });

    await page.goto(buildSearchUrl(params), {
      waitUntil: "networkidle2",
      timeout: 90_000,
    });
    await page.waitForFunction(() => document.readyState === "complete", {
      timeout: 15_000,
    });

    const challengeState = await page.evaluate(() => ({
      title: document.title,
      bodyText: document.body?.innerText?.slice(0, 4000) ?? "",
    }));

    if (isCloudflareChallenge(challengeState.title, challengeState.bodyText)) {
      throw new JoobleApiError(
        "Jooble browser parser was blocked by Cloudflare",
        "jooble_cloudflare_blocked",
        403,
        {
          title: challengeState.title,
          details: challengeState.bodyText.slice(0, 1500),
          url: page.url(),
        }
      );
    }

    const jobs = await page.evaluate(() => {
      const parseJson = (text: string) => {
        try {
          return JSON.parse(text) as unknown;
        } catch {
          return null;
        }
      };

      const scripts = Array.from(
        document.querySelectorAll('script[type="application/ld+json"]')
      )
        .map((node) => node.textContent ?? "")
        .map((text) => parseJson(text))
        .filter(Boolean);

      return scripts;
    });

    const postings = collectJobPostings(jobs).map(extractJobPosting);

    return {
      totalCount: postings.length,
      jobs: postings.slice(0, params.resultOnPage ?? 20),
    };
  } catch (error) {
    if (error instanceof JoobleApiError) {
      throw error;
    }

    throw new JoobleApiError(
      error instanceof Error ? error.message : "Unknown Jooble browser parser error",
      "jooble_browser_error"
    );
  } finally {
    await browser.close();
  }
}
