# Resume Builder ATS Implementation Plan

## Source of truth

- Product requirements: `/Users/admin/Desktop/Resume Builder Implementation Plan.pdf`
- Working project folder: `/Users/admin/Documents/Codex/Job search/`
- Credit-saving rule used here: main agent only, narrow file scope, no broad refactors

## Current repo state

The project already has the base pieces for resume upload and ATS analysis:

- `src/app/resume/page.tsx` shows the current uploaded-resume flow
- `src/server/services/resume-service.ts` stores uploaded resumes
- `src/server/services/ats-check-service.ts` calculates ATS score from extracted resume text
- `src/server/services/openai-service.ts` already has structured OpenAI calls for ATS improvements
- `src/server/services/pdf-resume-extraction.ts` and related services already cover PDF text extraction

What is missing for the PDF plan:

- no `/resume-builder` route
- no structured builder data model
- no builder-specific database tables
- no PDF preview/export pipeline for builder data
- no import-to-builder flow from old PDF
- no builder-specific ATS check based on structured data
- no builder AI actions for summary/experience/skills

## Product scope for MVP

Implement only the MVP from the PDF:

1. `/resume-builder` page
2. Create resume from scratch
3. Edit core sections
4. Upload old PDF
5. Autofill builder from old PDF
6. Review imported data before apply
7. ATS Classic PDF template
8. PDF preview
9. PDF export
10. ATS Check
11. AI Improve Summary
12. AI Improve Experience
13. AI Suggest QA Skills
14. Save Draft
15. Download PDF

Do not include in MVP:

- DOCX export
- OCR for scanned PDFs
- multiple visual templates
- drag-and-drop layout editor
- icons, photos, graphics, progress bars
- public share links
- collaborative editing
- vacancy tailoring flow

## ATS constraints

All generated resumes must stay ATS-safe:

- single-column layout only
- no tables
- no text boxes
- no icons or photos
- no charts or skill bars
- standard section headings
- standard fonts
- text-based PDF only
- no critical info in headers/footers

## Recommended implementation order

Each numbered item below is a separate task boundary and should end with its own commit and push.

### Task 1. Builder domain model and route skeleton

Deliver:

- add `/resume-builder`
- add sidebar/menu entry
- create builder page shell with:
  - top bar
  - left edit panel
  - right preview panel
- create initial TypeScript builder types and empty state

Files likely involved:

- `src/app/resume-builder/page.tsx`
- `src/components/layout/app-sidebar.tsx`
- `src/components/resume-builder/*`
- `src/features/resume-builder/*`

Acceptance:

- route opens
- desktop shows editor + preview layout
- mobile shows edit/preview tabs or equivalent section switching

### Task 2. Builder schemas and database tables

Deliver:

- add tables:
  - `resume_builder_documents`
  - `resume_builder_versions`
  - `resume_builder_imports`
  - `resume_builder_exports`
- define `ResumeBuilderData` schema with Zod
- add service layer for create/get/update/save draft

Files likely involved:

- `src/lib/db/schema.ts`
- `drizzle/*`
- `src/features/resume-builder/schemas.ts`
- `src/server/services/resume-builder-service.ts`

Acceptance:

- builder draft can be created and loaded
- version row stores structured JSON safely

### Task 3. Manual editor for core sections

Deliver:

- forms for:
  - personal info
  - summary
  - skills
  - work experience
  - education
- add basic sections placeholders for:
  - languages
  - certifications
  - projects
- add validation for email, phone, URL, required name/job title/location
- autosave draft

Files likely involved:

- `src/components/resume-builder/*`
- `src/features/resume-builder/schemas.ts`
- `src/server/services/resume-builder-service.ts`

Acceptance:

- user can create and edit a full draft manually
- invalid contact fields are blocked or highlighted

### Task 4. ATS Classic PDF template, preview, and export primitives

Deliver:

- add `@react-pdf/renderer`
- implement one ATS-safe template: `ATS Classic`
- generate preview from structured data
- generate downloadable PDF from the same data source
- verify output is text-based and single-column

Files likely involved:

- `src/server/services/resume-builder-pdf-service.ts`
- `src/components/resume-builder/resume-pdf-preview.tsx`
- `src/features/resume-builder/templates/ats-classic.tsx`

Acceptance:

- preview and export match structurally
- exported PDF contains selectable text
- no tables/icons/images in output

### Task 5. Builder API endpoints

Deliver:

- implement:
  - `GET /api/resume-builder`
  - `POST /api/resume-builder`
  - `GET /api/resume-builder/:id`
  - `PUT /api/resume-builder/:id`
  - `DELETE /api/resume-builder/:id`
  - `POST /api/resume-builder/:id/duplicate`
  - `POST /api/resume-builder/:id/set-active`
  - `GET /api/resume-builder/:id/preview-pdf`
  - `POST /api/resume-builder/:id/export-pdf`

Acceptance:

- CRUD works against structured builder documents
- preview/export can be requested from API

### Task 6. Import old PDF into builder

Deliver:

- upload old PDF
- save original file
- extract text with existing PDF extraction services
- reject image-only/low-text PDFs for MVP
- parse extracted text into structured JSON via OpenAI Structured Output
- show review screen before applying parsed data
- apply reviewed data into builder version

Files likely involved:

- `src/server/services/resume-text-extractor-service.ts`
- `src/server/services/pdf-resume-extraction.ts`
- `src/server/services/openai-service.ts`
- `src/server/services/resume-builder-import-service.ts`
- `src/app/api/resume-builder/import*`

Acceptance:

- text-based PDF import fills builder fields
- scan/image-only PDF returns a clear user error
- imported data is never auto-applied without review

### Task 7. Builder ATS Check

Deliver:

- add builder-specific ATS evaluation based on structured builder data
- optionally validate exported PDF after generation
- reuse current ATS heuristics where possible, but do not depend only on raw extracted text

Checks required by PDF:

- required sections
- QA keywords
- contact info
- summary length
- work bullet quality
- date consistency
- exported PDF is text-based

Files likely involved:

- `src/server/services/resume-builder-ats-service.ts`
- `src/features/resume-builder/types.ts`
- `src/app/api/resume-builder/[id]/ats-check/*`

Acceptance:

- builder ATS score changes when user edits builder fields
- result includes strengths, issues, and suggested fixes

### Task 8. Builder AI helpers

Deliver:

- `POST /api/resume-builder/:id/ai/improve-summary`
- `POST /api/resume-builder/:id/ai/improve-experience`
- `POST /api/resume-builder/:id/ai/suggest-skills`
- show suggestions before apply
- user can apply or ignore each suggestion

Rules:

- AI may rewrite existing facts
- AI must not invent skills, dates, achievements, or experience
- prompts should stay QA-focused and structured

Acceptance:

- suggestions are reviewable before mutation
- applied suggestions create a new version or update draft deterministically

### Task 9. Export persistence and polish

Deliver:

- store export metadata in `resume_builder_exports`
- upload exported PDF to Blob storage
- avoid regenerating identical exports if data hash did not change
- use stable file naming

Acceptance:

- user gets a working download URL
- export history is recorded

### Task 10. Targeted verification

Run only targeted checks:

- lint
- typecheck
- changed service/unit coverage where practical
- manual smoke for:
  - create from scratch
  - autosave
  - import PDF
  - review before apply
  - preview
  - export
  - ATS check
  - AI suggestions

## Suggested file/module layout

Create a new vertical slice instead of mixing builder logic into current uploaded-resume files:

- `src/app/resume-builder/page.tsx`
- `src/app/api/resume-builder/**`
- `src/components/resume-builder/**`
- `src/features/resume-builder/types.ts`
- `src/features/resume-builder/schemas.ts`
- `src/server/services/resume-builder-service.ts`
- `src/server/services/resume-builder-import-service.ts`
- `src/server/services/resume-builder-pdf-service.ts`
- `src/server/services/resume-builder-ats-service.ts`

This keeps the existing `/resume` page intact for uploaded active resumes and avoids regressions in the current ATS flow.

## Reuse strategy

Prefer reuse from the current codebase:

- reuse PDF text extraction for import
- reuse OpenAI client and structured output pattern
- reuse ATS wording and issue formatting where it matches builder needs
- reuse existing UI primitives and layout shell

Do not reuse current `/resume` persistence model for builder drafts, because builder data is structured JSON and needs versioning.

## Risks

- `AGENTS.md` product description does not match this repo, so only its cost-control rules should be treated as valid
- current ATS logic is text-centric; builder ATS will need a parallel evaluator instead of a thin wrapper
- PDF preview/export architecture should be chosen early to avoid rework
- image-only PDF rejection must be explicit in UX because OCR is out of MVP scope

## Execution note

If we continue implementation, the safest next task is `Task 1`, then commit and push before moving to `Task 2`.
