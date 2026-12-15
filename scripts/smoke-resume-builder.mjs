import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

const baseUrl = process.argv[2] ?? "http://localhost:3000";

function buildSampleData(firstName = "Oleksandr") {
  return {
    personalInfo: {
      firstName,
      lastName: "Tester",
      jobTitle: "Manual QA Engineer",
      email: "oleksandr.tester@example.com",
      phone: "+380501112233",
      location: "Kyiv, Ukraine",
      linkedin: "linkedin.com/in/oleksandrtester",
      github: "github.com/oleksandrtester",
      portfolio: "",
    },
    summary:
      "Manual QA Engineer with experience in web and API testing, test case design, regression testing, and defect reporting.",
    skills: {
      testing: [
        "Manual Testing",
        "Regression Testing",
        "API Testing",
        "Functional Testing",
      ],
      tools: ["Postman", "Jira", "TestRail"],
      databases: ["MySQL"],
      automation: [],
      mobile: ["Android Testing"],
      processes: ["Agile", "Scrum"],
      other: ["SDLC", "Bug Reporting"],
    },
    workExperience: [
      {
        id: "exp-1",
        company: "TestLab",
        position: "Manual QA Engineer",
        location: "Kyiv",
        startDate: "2023-01",
        endDate: "2024-12",
        isCurrent: false,
        bullets: [
          "Tested web applications and REST APIs.",
          "Created and executed test cases for regression and smoke testing.",
          "Reported and tracked defects in Jira.",
        ],
        technologies: ["Postman", "Jira"],
      },
    ],
    education: [
      {
        id: "edu-1",
        institution: "Kyiv Polytechnic Institute",
        degree: "Bachelor",
        fieldOfStudy: "Computer Science",
        startYear: "2018",
        endYear: "2022",
        location: "Kyiv",
      },
    ],
    languages: [
      {
        id: "lang-1",
        language: "English",
        level: "Intermediate",
      },
    ],
    certifications: [],
    projects: [],
  };
}

async function requestJson(path, init = {}) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload
        ? String(payload.error)
        : `Request failed: ${response.status}`;
    throw new Error(message);
  }

  return payload;
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function main() {
  const sample = buildSampleData();
  const created = await requestJson("/api/resume-builder", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      title: "Smoke ATS Resume",
      targetRole: "QA Engineer",
    }),
  });
  const documentId = created.document?.document?.id;

  assert(documentId, "Document id is missing after create.");

  const saved = await requestJson(`/api/resume-builder/${documentId}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      title: "Smoke ATS Resume",
      data: sample,
    }),
  });

  assert(
    saved.document?.activeVersion?.data?.personalInfo?.firstName === "Oleksandr",
    "Saved draft did not persist expected first name."
  );

  const ats = await requestJson(`/api/resume-builder/${documentId}/ats-check`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ data: sample }),
  });

  assert(
    typeof ats.atsCheck?.score === "number",
    "ATS check did not return a numeric score."
  );

  let ai = { status: "skipped", reason: "OPENAI_API_KEY is not configured in the app runtime." };

  try {
    const aiResult = await requestJson(
      `/api/resume-builder/${documentId}/ai/suggestions`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: sample }),
      }
    );

    assert(
      Boolean(aiResult.suggestions?.summary),
      "AI suggestions returned an empty summary."
    );

    ai = {
      status: "ok",
      skillsCount: Array.isArray(aiResult.suggestions?.skills)
        ? aiResult.suggestions.skills.length
        : 0,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    ai = message.includes("OPENAI_API_KEY")
      ? { status: "skipped", reason: "OPENAI_API_KEY is not configured in the app runtime." }
      : { status: "failed", reason: message };
  }

  const exported = await requestJson(`/api/resume-builder/${documentId}/export-pdf`, {
    method: "POST",
  });

  assert(exported.downloadUrl, "Export did not return a download URL.");

  // Only real, reviewed imports may be applied. Positive cases run in
  // scripts/test-external-source-stage1-local-pg.sh resume-import without AI.
  const rejected = await fetch(`${baseUrl}/api/resume-builder/imports/smoke-apply/apply`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ documentId, parsedJson: buildSampleData("Imported") }),
  });
  assert(rejected.status === 400, "An invalid import id must be rejected.");
  const current = await requestJson(`/api/resume-builder/${documentId}`);
  assert(
    current.document?.activeVersion?.data?.personalInfo?.firstName === "Oleksandr",
    "An invalid import must not modify the draft."
  );

  console.log(
    JSON.stringify(
      {
        baseUrl,
        documentId,
        atsScore: ats.atsCheck.score,
        atsStatus: ats.atsCheck.status,
        exportHasUrl: Boolean(exported.downloadUrl),
        ai,
        invalidImportRejected: "ok",
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
