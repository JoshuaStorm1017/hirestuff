# HireStuff — SPEC.md

## 0. Snapshot

- **Slug / directory:** `2026-07-15-hirestuff`
- **Replaces (paid product):** Greenhouse, Lever, and Ashby-style hosted Applicant
  Tracking Systems (ATS).
- **One-line positioning:** *Self-hosted applicant tracking system and hiring
  pipeline — unlimited jobs/candidates, no per-seat ATS tax.*
- **Anti-lock-in headline:** *Your requisitions, your candidates, your interview
  notes, your offer letters — in one SQLite file you own forever. Export
  everything to open CSV/JSON/ICS any time. No seat limits, no per-job fees, no
  vendor holding your hiring pipeline hostage.*
- **License:** MIT.
- **Fleet:** Claude-owned, under `/Users/joshstorm/Projects/claude-clone-builds/`.
  Does not duplicate any Codex-fleet or prior Claude-fleet product (checked
  against both `RUN_LOG.md` files and existing directory names — no ATS/hiring
  clone exists in either fleet as of this run).

---

## 1. Paid product being replaced & exact pain

Greenhouse, Lever, Ashby, and similar hiring platforms charge **per-seat and/or
per-open-requisition** pricing that scales brutally for any company actually
hiring:

- Greenhouse: custom quotes that in practice run **$6,000–$25,000+/year**
  minimum, priced per employee count band, with add-ons (Greenhouse
  Onboarding, DEI&I, Interview Kits automation) gated behind higher tiers.
- Lever: historically ~$4,000–$6,000+/year minimum for small teams, scaling
  with headcount, with "Lever Analytics" and advanced automation walled off
  in higher plans.
- Ashby: seat-based pricing that gets expensive fast once you add recruiters,
  hiring managers, and interviewers as named seats.
- Common pain points reported by hiring teams:
  - **Interviewer/hiring-manager seats count against the bill** even though
    those people just leave feedback a few times a month.
  - **Candidate data lock-in** — exporting your full historical candidate
    database, resumes, and interview feedback out of the platform is
    difficult or requires a support ticket / paid export tier.
  - **Per-open-role pricing** punishes companies during high-volume hiring
    pushes (the exact time they need the tool most).
  - **Career-site / job-board publishing** is often a paid add-on rather than
    a basic feature.
  - **Interview scorecards and hiring-committee workflows** are frequently
    reserved for higher-priced tiers.
  - Small companies, startups, and non-profits are priced out entirely and
    fall back to spreadsheets + email, losing structured interview feedback
    and candidate history.

**HireStuff's answer:** the entire ATS — job postings, candidate pipeline
(kanban stages), interview scheduling + scorecards, hiring-team collaboration,
offer letters, and a public careers page — running self-hosted, unlimited
seats, unlimited jobs, unlimited candidates, one-time setup, data in a single
portable SQLite file.

---

## 2. Exact user workflows

### 2.1 Recruiter / hiring admin
1. Create a **job requisition** (title, department, location, employment
   type, seniority, salary range, headcount, hiring manager, status:
   draft/open/on-hold/closed/filled).
2. Define a **pipeline template** for the job (ordered stages: Applied →
   Screen → Phone Interview → Onsite → Offer → Hired, or a custom stage set
   per job/department).
3. Publish the job to the **public careers page** (toggle visibility;
   auto-generated shareable URL per job).
4. Receive/enter **applications** — either via the public apply form
   (candidate submits name, email, phone, resume upload, cover letter,
   answers to custom screening questions, LinkedIn/portfolio URL) or manual
   entry by a recruiter (sourced candidate, referral).
5. Review candidates in a **kanban board per job** — drag candidates between
   stages, bulk-move, bulk-reject with reason + templated rejection email
   text (queued, not auto-sent — no external SMTP dependency required).
6. **Rate/tag** candidates (star rating, custom tags: "strong yes", "referral",
   "needs follow-up").
7. **Schedule interviews** — pick candidate + stage, add interview panel
   (internal team members), interview type (phone/video/onsite/take-home),
   date/time/duration, generate an `.ics` calendar file for each interviewer
   and the candidate (no external calendar API required).
8. **Collect interview scorecards** — each panelist submits a structured
   scorecard (overall recommendation: strong yes/yes/no/strong no + per
   competency ratings defined by a scorecard template + free-text notes)
   tied to that interview.
9. View a **candidate profile**: full timeline (application → stage
   changes → interviews → scorecards → notes → offer), resume viewer,
   attached documents, activity/audit log.
10. Move a candidate to **Offer** — create an offer record (base salary,
    bonus, equity, start date, offer letter body from a template with merge
    fields), track status (draft/sent/accepted/declined/rescinded).
11. Mark **Hired** — closes the requisition slot, decrements open headcount;
    optionally auto-reject remaining active candidates in that pipeline with
    one click (with confirmation).
12. **Reporting dashboard**: time-to-fill per job/department, pipeline
    funnel conversion (applied → screen → onsite → offer → hire) with drop-off
    rates, source-of-hire breakdown (referral/job-board/careers-page/manual),
    interviewer load (# scorecards submitted per person per period), open reqs
    vs. filled reqs over time.
13. **Export/import**: export any job's full candidate pipeline, or the whole
    workspace, to CSV/JSON; import candidates from CSV (e.g., migrating off
    another ATS or a spreadsheet).
14. **Admin/settings**: manage team members and roles (Admin, Recruiter,
    Hiring Manager, Interviewer — permission-scoped), manage departments,
    manage scorecard templates, manage rejection-email templates, manage
    offer-letter templates, manage custom screening-question sets,
    workspace branding (name/logo for careers page).

### 2.2 Hiring manager / interviewer (lower-privileged role)
1. Log in, see **"My interviews"** (upcoming scheduled interviews assigned to
   them) and **"My requisitions"** (jobs where they are the hiring manager).
2. Open an assigned interview, view the candidate's resume/profile, submit
   their **scorecard** after the interview.
3. Hiring manager can view (not necessarily edit, per role permissions) the
   full pipeline for their own job's candidates and leave comments.

### 2.3 Candidate-facing (public, unauthenticated)
1. Visit the public **careers page** (workspace-branded), see list of open
   jobs, filter by department/location.
2. Click a job → view full description → **apply** via public form (resume
   upload, answers to custom screening questions, contact info) — no account
   required.
3. Receive a **confirmation state** on submit ("Application received").
   (No outbound email sending is required for V1 — see §5 Local/self-hosted
   behavior; rejection/offer "emails" are generated content viewable/copyable
   by the recruiter, not auto-delivered, unless SMTP is configured.)

---

## 3. Data model

Core entities (relational, enforced via foreign keys):

- **Workspace** — id, name, logo, careers-page slug, branding colors,
  created_at.
- **User** — id, name, email, password_hash, role (admin/recruiter/
  hiring_manager/interviewer), active flag, created_at.
- **Department** — id, name.
- **Job** — id, title, department_id, location, employment_type
  (full-time/part-time/contract/intern), seniority, salary_min, salary_max,
  headcount_open, headcount_filled, hiring_manager_id, status
  (draft/open/on_hold/closed/filled), description (rich text), is_public,
  public_slug, created_at, closed_at.
- **PipelineStage** — id, job_id (nullable if it's a reusable template),
  name, order_index, is_terminal_hired, is_terminal_rejected.
- **ScreeningQuestion** — id, job_id, question_text, question_type
  (text/yesno/multiple_choice), required.
- **Candidate** — id, name, email, phone, resume_file_path,
  cover_letter_text, linkedin_url, portfolio_url, source
  (careers_page/referral/sourced/import/manual), referred_by_user_id
  (nullable), created_at.
- **Application** — id, candidate_id, job_id, current_stage_id, status
  (active/rejected/withdrawn/hired), rating (1-5 nullable), tags (array),
  rejection_reason (nullable), applied_at, updated_at.
- **ScreeningAnswer** — id, application_id, question_id, answer_text.
- **StageHistory** — id, application_id, from_stage_id, to_stage_id,
  moved_by_user_id, moved_at, note.
- **Interview** — id, application_id, stage_id, type
  (phone/video/onsite/take_home), scheduled_at, duration_minutes, location_or_link,
  status (scheduled/completed/canceled), created_by_user_id.
- **InterviewPanelist** — id, interview_id, user_id.
- **ScorecardTemplate** — id, job_id (nullable = global default), name,
  competencies (JSON array of {name, description}).
- **Scorecard** — id, interview_id, panelist_user_id, template_id,
  recommendation (strong_yes/yes/no/strong_no), competency_ratings (JSON:
  {competency_name: 1-4}), notes (text), submitted_at.
- **Offer** — id, application_id, base_salary, bonus, equity, start_date,
  letter_body (rich text, templated), status
  (draft/sent/accepted/declined/rescinded), created_by_user_id, created_at,
  decided_at.
- **OfferTemplate** — id, name, body_template (with merge fields:
  {{candidate_name}}, {{job_title}}, {{base_salary}}, {{start_date}}, etc.).
- **RejectionTemplate** — id, name, body_template.
- **Note** — id, application_id, author_user_id, body, created_at (general
  free-text notes on a candidate, distinct from scorecards).
- **AuditLog** — id, actor_user_id, entity_type, entity_id, action,
  metadata (JSON), created_at — covers stage moves, offer status changes,
  rejections, template edits, user role changes, imports/exports.

---

## 4. Must-have screens

**Public (unauthenticated):**
1. Careers page (workspace-branded job list, filters).
2. Job detail + apply form.
3. Application-submitted confirmation.

**Authenticated app:**
4. Dashboard — open reqs, candidates in pipeline, upcoming interviews (mine),
   funnel/time-to-fill charts, source-of-hire chart.
5. Jobs list — search/filter (status, department, hiring manager)/sort,
   create/edit job, archive/close job.
6. Job detail — pipeline template editor, screening questions editor,
   candidate kanban board (drag between stages), public-page toggle + share
   link.
7. Candidate pipeline kanban (per job) — card per candidate showing rating,
   tags, next interview; drag-and-drop stage change with audit trail.
8. Candidate profile — full timeline, resume viewer/download, notes,
   scorecards, interviews, offer status, screening answers, rating/tags
   editor, reject/move actions.
9. Interview scheduler — create interview, assign panelists, generates
   downloadable `.ics` per participant.
10. Scorecard submission form (for interviewers) + read-only scorecard
    review view (for recruiters/hiring managers) aggregating all panelists'
    scores per interview.
11. Offer builder — select template, fill merge fields, preview generated
    letter, change status, download as text/PDF-ready HTML.
12. Reports/analytics — time-to-fill, funnel conversion with drop-off %,
    source-of-hire breakdown, interviewer load, exportable as CSV.
13. Candidates directory (cross-job search) — search/filter by name, tag,
    source, job, stage.
14. Admin settings — team/users + roles, departments, scorecard templates,
    offer templates, rejection templates, workspace branding, import/export.
15. Login / session screen (local auth, no external IdP required).
16. Empty/loading/error states for every list/board view; realistic seeded
    demo data (multiple jobs, ~30-50 seeded candidates across stages,
    interviews, scorecards, at least one full hired pipeline and one
    rejected pipeline) so the product demos meaningfully out of the box.

---

## 5. Local / self-hosted behavior

- **Persistence:** SQLite via Prisma (or Drizzle) as the repo-appropriate
  local store — single-file database, trivially backed up/moved.
- **No required paid SaaS credentials** to run core functionality. Resume
  file uploads store to local disk (`/uploads` or equivalent, git-ignored)
  by default; no required S3/cloud storage.
- **Auth:** local email/password session-based auth (e.g., hashed passwords,
  server-side sessions or signed cookie JWT) — no required external OAuth
  provider. Role-based access control enforced server-side (admin,
  recruiter, hiring_manager, interviewer) with route/action-level checks in
  addition to UI hiding.
- **Outbound email is optional, not required.** V1 does not require SMTP
  credentials to function: rejection emails, offer letters, and confirmation
  messages are generated as viewable/copyable/downloadable content
  (with a "mark as sent" manual status) rather than requiring live delivery.
  If Josh wants live send later, an optional SMTP config (env vars) can be
  wired in as a follow-up — must degrade gracefully (feature just shows
  "copy to clipboard" / "download .eml" when unconfigured) rather than
  breaking the app.
- **Calendaring:** interview `.ics` files generated locally and offered as
  downloads — no required Google/Outlook Calendar API integration.
- **Multi-tenancy:** single-workspace-per-deployment is sufficient for V1
  (this is a self-hosted product a company runs for itself, not a hosted
  multi-tenant SaaS) — do not build unnecessary multi-tenant complexity.
- **Import/export escape hatch:** full-workspace and per-job export to
  JSON/CSV (jobs, candidates, applications, interviews, scorecards, offers);
  CSV candidate import for migrating off another ATS or a spreadsheet.
- **Deployability:** must run with `npm install && npm run dev` locally with
  zero required external accounts; README documents optional Docker/single
  binary deployment notes if the chosen stack supports it easily.

---

## 6. Acceptance criteria

- [ ] All entities in §3 fully implemented with real relational persistence
      (SQLite), not in-memory-only state.
- [ ] Full CRUD + archive/close for Jobs, Candidates, Applications,
      Interviews, Scorecards, Offers, Users, Departments, and all template
      types (scorecard/offer/rejection).
- [ ] Kanban pipeline board supports drag-and-drop stage transitions with a
      recorded `StageHistory` entry and audit log entry for every move.
- [ ] Public careers page + apply form works end-to-end unauthenticated,
      creates a real `Candidate` + `Application` + `ScreeningAnswer` rows.
- [ ] Interview scheduling generates real, valid, downloadable `.ics` files
      per participant (parseable by standard calendar apps).
- [ ] Scorecard submission and aggregated scorecard review both function
      end-to-end with real competency data.
- [ ] Offer builder produces a real merge-field-substituted letter from a
      selected template and persists offer status transitions.
- [ ] Role-based access control is enforced server-side: an interviewer
      account cannot access admin-only settings or other jobs' full data by
      direct route access, verified by at least one test per role boundary.
- [ ] Reporting dashboard computes real metrics (time-to-fill, funnel
      conversion, source-of-hire, interviewer load) from actual seeded/live
      data, not hardcoded numbers.
- [ ] Search/filter/sort works on Jobs list, Candidates directory, and
      Candidate kanban.
- [ ] Realistic seeded demo data covers multiple jobs across different
      statuses/departments, candidates spread across every pipeline stage,
      at least one hired candidate with a completed offer, and at least one
      rejected candidate with a rejection reason.
- [ ] Export produces valid CSV/JSON that reflects live data; CSV candidate
      import successfully creates real records with validation errors
      surfaced for malformed rows.
- [ ] Empty, loading, and error states present on every list/board/detail
      view.
- [ ] No TODO, placeholder, mock-only, disabled-button, lorem-ipsum,
      fake-chart, fake-API, or stub markers remain unresolved at ship time
      (or are explicitly justified in the README as an intentional
      out-of-scope V2 item, e.g. live SMTP send).
- [ ] Responsive UI, real navigation, no dead buttons or unreachable routes.
- [ ] README covers setup, available scripts, architecture notes, full
      feature list, deployment notes, and explicitly lists what is
      self-hosted/local vs. optional (SMTP).
- [ ] MIT LICENSE file present.

---

## 7. Validation commands

Run in the app directory once scaffolded (adjust to actual `package.json`
scripts once chosen, but the set must cover at minimum):

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run secret-scan   # or equivalent grep-based check before publish
```

Additional manual/browser validation required before calling the build done:
- Start the dev server; walk the full workflow live:
  1. Create a job → publish to careers page → submit a public application
     as an unauthenticated "candidate" → confirm it lands in the kanban at
     the first stage.
  2. Move the candidate through stages via drag-and-drop; confirm
     `StageHistory` + audit log entries appear.
  3. Schedule an interview with a panelist; download and open/validate the
     generated `.ics`.
  4. Submit a scorecard as the interviewer role; confirm RBAC blocks that
     same user from an admin-only settings route.
  5. Move the candidate to Offer, generate an offer letter from a template,
     confirm merge fields render correctly, mark as sent/accepted.
  6. Mark candidate Hired; confirm job's `headcount_filled` updates and
     dashboard metrics reflect the hire.
  7. Run a full-workspace export; confirm the JSON/CSV contains the data
     just created.
  8. Import a small CSV of candidates into an existing job; confirm rows
     appear with correct validation handling for a deliberately malformed
     row.
- Search for `TODO`, `FIXME`, `placeholder`, `mock`, `stub`, `lorem ipsum`,
  `fake` markers across the source tree before publishing; resolve or
  justify any hits in the README.

---

## 8. GitHub publishing expectations

- **Repo owner:** `JoshuaStorm1017` (public GitHub identity for this fleet —
  standing exception to the global "always private" rule, per
  `BUILD-LOOP.md` and Josh's global CLAUDE.md).
- **Visibility:** **public** repo, name `hirestuff`.
- **License:** MIT (`LICENSE` file at repo root).
- **Pre-publish checks (mandatory, in order):**
  1. `gh api user --jq .login` must return exactly `JoshuaStorm1017`. If not,
     stop and report the blocker — do not publish.
  2. Set local git config for this project only:
     `git config --local user.name "JoshuaStorm1017"` and
     `git config --local user.email "JoshuaStorm1017@gmail.com"`.
  3. Run the no-secret scan (§7); confirm no `.env`, credential files,
     private keys, tokens, or real DB URLs are staged.
  4. `git init` (if needed) → commit → `gh repo create hirestuff --public
     --source=. --remote=origin` (or equivalent) → push.
- **Never** touch or push any repo outside this project directory. Never
  reuse or amend history from `codex-clone-builds` or any other existing
  project.
- If any pre-publish check fails, keep the local build complete/committed
  and report the exact blocker instead of forcing a publish.

---

## 9. Explicit non-goals for V1 (do not build these, avoid scope creep)

- Live outbound email/SMTP sending (generate content only; see §5).
- Native calendar API integrations (Google/Outlook) beyond `.ics` file
  generation.
- Resume parsing/AI screening/AI candidate scoring.
- Multi-tenant hosting for multiple separate companies in one deployment.
- Payroll/HRIS integration or background-check integrations.
- Native mobile apps (responsive web is sufficient).
- SSO/SAML (local auth is sufficient for a self-hosted single-company tool).

---

## 10. Recommended stack (subject to build-time judgment)

- Next.js (TypeScript) app router, Prisma + SQLite, server-side session
  auth, Tailwind or equivalent for UI — consistent with the fleet's stated
  stack preference and this product's CRUD/RBAC/reporting-heavy shape.
- Keep domain logic (pipeline transitions, RBAC checks, metric calculations)
  in a separate service/lib layer from route handlers and UI components per
  the "clean, expandable architecture" engineering requirement.
