export const QA_KEYWORDS = [
  "manual testing", "functional testing", "regression testing", "smoke testing",
  "api testing", "postman", "swagger", "openapi", "sql", "jira", "testrail",
  "bug reports", "test cases", "checklists", "web testing", "mobile testing",
  "cross-browser testing", "charles proxy", "selenium", "playwright", "cypress",
  "appium", "git", "ci/cd",
] as const;

const ROLE_KEYWORD_UNIVERSES: Array<{ pattern: RegExp; keywords: readonly string[] }> = [
  {
    pattern: /\b(?:qa manager|test manager|qa director|head of qa|quality assurance manager|qa practice lead|qa lead)\b/i,
    keywords: [
      "test strategy", "test plan", "quality assurance", "release management", "risk management",
      "regression testing", "automation", "ci/cd", "jira", "testrail", "metrics", "kpi",
      "mentoring", "hiring", "agile", "scrum", "api testing", "playwright", "cypress",
      "sql", "stakeholder", "cross-functional", "git", "incident",
    ],
  },
  {
    pattern: /\b(?:front[-\s]?end|react developer|vue developer|angular developer|next\.js developer)\b/i,
    keywords: [
      "typescript", "javascript", "react", "next.js", "vue", "angular", "html", "css",
      "tailwind", "redux", "rest api", "graphql", "webpack", "vite", "jest", "playwright",
      "accessibility", "performance", "responsive", "git", "ci/cd", "ssr", "figma", "node.js",
    ],
  },
  {
    pattern: /\b(?:back[-\s]?end|node\.?js developer|python developer|java developer|\.net developer|golang developer|php developer|software engineer|full[-\s]?stack)\b/i,
    keywords: [
      "api", "rest", "graphql", "microservices", "sql", "postgresql", "mysql", "redis",
      "mongodb", "kafka", "rabbitmq", "docker", "kubernetes", "aws", "ci/cd", "git",
      "unit testing", "integration testing", "typescript", "node.js", "python", "java",
      "system design", "linux",
    ],
  },
  {
    pattern: /\b(?:devops|sre|site reliability|platform engineer|cloud engineer|sysadmin|cybersecurity|security engineer)\b/i,
    keywords: [
      "docker", "kubernetes", "terraform", "ansible", "aws", "gcp", "azure", "linux",
      "ci/cd", "github actions", "gitlab ci", "prometheus", "grafana", "helm", "nginx",
      "networking", "iam", "security", "bash", "python", "git", "monitoring", "incident", "sla",
    ],
  },
  {
    pattern: /\b(?:data scientist|machine learning|ml engineer|ai engineer|data engineer|data analyst|bi analyst|business analyst)\b/i,
    keywords: [
      "sql", "python", "etl", "data warehouse", "dbt", "airflow", "spark", "bigquery",
      "snowflake", "power bi", "tableau", "looker", "pandas", "machine learning", "statistics",
      "a/b testing", "dashboards", "kpi", "requirements", "user stories", "bpmn", "jira",
      "stakeholder", "git",
    ],
  },
  {
    pattern: /\b(?:product manager|product owner|project manager|delivery manager|scrum master|engineering manager)\b/i,
    keywords: [
      "roadmap", "backlog", "product strategy", "agile", "scrum", "kanban", "jira", "kpi",
      "okr", "a/b testing", "analytics", "user research", "stakeholder", "discovery",
      "delivery", "risk management", "release management", "cross-functional", "unit economics",
      "retention", "conversion", "prioritization", "sql", "figma",
    ],
  },
  {
    pattern: /\b(?:ui\/ux|ux\/ui|product designer|ui designer|ux designer|ux researcher)\b/i,
    keywords: [
      "figma", "design system", "wireframes", "prototyping", "user research", "usability testing",
      "user flow", "information architecture", "accessibility", "wcag", "responsive", "mobile design",
      "web design", "ui kit", "typography", "handoff", "product thinking", "a/b testing",
      "analytics", "cjm", "personas", "agile", "jira", "notion",
    ],
  },
];

export function resolveAtsKeywordUniverse(text: string): readonly string[] {
  const sample = text.slice(0, 1200);
  for (const entry of ROLE_KEYWORD_UNIVERSES) {
    if (entry.pattern.test(sample)) {
      return entry.keywords;
    }
  }
  return QA_KEYWORDS;
}

export function formatQaKeyword(keyword: string) {
  const known: Record<string, string> = {
    "api testing": "API Testing", api: "API", rest: "REST", graphql: "GraphQL",
    "ci/cd": "CI/CD", jira: "Jira", openapi: "OpenAPI", postman: "Postman",
    sql: "SQL", swagger: "Swagger", testrail: "TestRail", ssr: "SSR",
    kpi: "KPI", okr: "OKR", etl: "ETL", dbt: "dbt", aws: "AWS", gcp: "GCP",
    iam: "IAM", sla: "SLA", wcag: "WCAG", cjm: "CJM", bpmn: "BPMN",
    "power bi": "Power BI", "a/b testing": "A/B Testing", "next.js": "Next.js",
    "node.js": "Node.js", "ui kit": "UI Kit", html: "HTML", css: "CSS",
  };

  return known[keyword] ?? keyword.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const ACTION_VERBS = [
  "achieved", "analyzed", "automated", "built", "collaborated", "conducted", "configured",
  "created", "designed", "developed", "documented", "executed", "implemented", "improved",
  "increased", "led", "maintained", "managed", "optimized", "performed", "reduced", "reported",
  "resolved", "tested", "validated", "verified", "architected", "deployed", "launched", "mentored",
  "owned", "scaled", "shipped", "streamlined", "протестував", "розробив", "створив", "перевірив",
  "впровадив", "проаналізував", "автоматизував", "налагодив", "скоротив", "задокументував",
  "analysed", "assessed", "authored", "classified", "coordinated", "diagnosed", "discovered",
  "evaluated", "identified", "inspected", "investigated", "monitored", "prioritized", "prioritised",
  "reproduced", "retested", "reviewed", "tracked", "triaged", "wrote",
  "тестував", "тестувала", "протестувала", "розробила", "створила", "перевірила",
  "впровадила", "проаналізувала", "автоматизувала", "налагодила", "скоротила", "задокументувала",
  "виявив", "виявила", "дослідив", "дослідила", "відтворив", "відтворила", "проаналізовано",
  "протестовано", "перевірено", "створено", "розроблено", "задокументовано",
] as const;

const ACTION_VERB_EXPRESSION = new RegExp(`^(?:${ACTION_VERBS.join("|")})(?![\\p{L}\\p{N}_])`, "iu");

/** Removes list glyphs and PDF artefacts before looking at the first word. */
export function startsWithActionVerb(value: string) {
  const normalized = value
    .replace(/^[\s\u2022\u00a0•●▪◦\-–—*·\d.)]+/, "")
    .trim()
    .toLowerCase();

  return ACTION_VERB_EXPRESSION.test(normalized);
}

export function hasQuantifiedEvidence(value: string) {
  return /(?<![\p{L}\p{N}])\d+(?:[.,]\d+)?\s*%?(?![\p{L}\p{N}])/u.test(value);
}
