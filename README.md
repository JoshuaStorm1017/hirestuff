# HireStuff

**Self-hosted applicant tracking system & hiring pipeline — unlimited jobs/candidates, no per-seat ATS tax.**

A free, open-source alternative to **Greenhouse, Lever, and Ashby**. Post jobs, run a kanban candidate pipeline, schedule interviews with scorecards, send offers, and publish a public careers page — self-hosted, unlimited seats, unlimited jobs, unlimited candidates. Your requisitions, candidates, interview notes, and offer letters live in one SQLite file you own forever.

---

## Why

Hosted ATS platforms charge **per-seat and/or per-open-requisition** pricing that scales brutally the moment you actually hire. Interviewers and hiring managers who just leave feedback a few times a month still count against the bill. Career-site publishing, interview scorecards, and analytics are frequently walled off in higher tiers. Exporting your full historical candidate database is difficult or gated. Small teams get priced out entirely and fall back to spreadsheets + email, losing structured feedback and candidate history.

HireStuff's answer: the entire ATS running self-hosted — unlimited seats, unlimited jobs, unlimited candidates, data in a single portable SQLite file, with open CSV/JSON/ICS export any time.

## Features

- **Job requisitions** — title, department, location, employment type, seniority, salary range, headcount, hiring manager, status (draft/open/on-hold/closed/filled); create, edit, publish.
- **Public careers site** — per-workspace careers page with branded slug, published-job listings, and a public apply form (name, email, phone, resume upload, cover letter, links).
- **Candidate pipeline** — kanban board per job with configurable ordered stages; move candidates between stages; ratings and tags.
- **Applications** — from the public apply form or manual recruiter entry (sourced/referral); resume uploads stored on local disk.
- **Interviews & scorecards** — schedule interviews with a panel, structured scorecard templates, per-interviewer feedback and recommendations; downloadable **ICS** calendar feed per interview.
- **Offers** — generate offers from templates against an application.
- **Templates** — offer letters, rejection messages, and scorecard templates, all admin-managed.
- **RBAC** — admin / recruiter / hiring manager / interviewer roles with enforced permissions.
- **Departments & admin** — org structure, users, import/export tooling.
- **Dashboard metrics** — pipeline funnel, time-in-stage, and hiring analytics computed from real data.
- **Audit log** — activity history across the workspace.
- **Import / export** — CSV candidate import, and full workspace/per-job CSV/JSON export. No lock-in.
- **Local auth** — email + password sessions (JWT cookies), no external identity provider.

## Stack

- **Next.js 14** (App Router, Server Actions, route handlers) + **React 18** + **TypeScript**
- **Prisma** ORM over **SQLite** (single-file, local-first persistence)
- **bcryptjs** password hashing, **jose** signed JWT session cookies
- **zod** validation, **uuid**
- **Vitest** unit tests (pipeline, metrics, csv, import, rbac, ics)
- Resume/file uploads stored on local disk

## Getting started

```bash
npm install
cp .env.example .env          # no external accounts required
npm run db:migrate            # create the SQLite schema
npm run db:seed               # load realistic demo data
npm run dev                   # http://localhost:3000
```

### Demo login

All demo accounts share the password **`Password123!`**:

| Email | Role |
| --- | --- |
| `admin@hirestuff.example` | Admin |
| `recruiter@hirestuff.example` | Recruiter |
| `manager@hirestuff.example` | Hiring Manager |
| `interviewer@hirestuff.example` | Interviewer |

The public careers page for the demo workspace lives at `/careers/hirestuff-demo`.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Run the Vitest suite |
| `npm run secret-scan` | Scan for committed credential patterns |
| `npm run db:migrate` | Apply Prisma migrations |
| `npm run db:seed` | Seed demo data |
| `npm run db:reset` | Reset the database |

## Architecture

```
src/
  app/
    (app)/        Authenticated shell: dashboard, jobs, candidates, applications,
                  interviews, admin (users, departments, templates, import-export)
    (public)/     Public careers site + apply flow
    api/          Route handlers: uploads, export, import, interviews (ICS), reports
    login/        Auth
  actions/        Server Actions: jobs, applications, interviews, offers,
                  scorecards, admin, public, auth
  lib/            Domain logic: pipeline, metrics, rbac, audit, templates, csv,
                  import, ics, uploads, slug, session, password, prisma
  components/     Shared UI
prisma/           schema.prisma, migrations, seed.ts
```

Pure domain logic lives in `lib/` and is unit-tested (66 tests); data access is via Prisma; UI is in `app/`. RBAC is enforced server-side.

## Data ownership & export

Everything lives in `prisma/dev.db` (SQLite) plus uploaded files under `uploads/`. Back up the folder, copy it, or inspect it with any SQLite tool. Use the in-app CSV/JSON export or the per-interview ICS feed for clean portable data any time. Nothing is required to leave your machine.

## Deployment

Runs anywhere Node runs. Set `DATABASE_URL` and a strong `SESSION_SECRET`, run `npm run build`, then `npm start`. Point `DATABASE_URL` at a persistent volume for a single-box self-host. Optional SMTP variables in `.env.example` are only needed if you later wire up live outbound email.

## License

MIT — see [LICENSE](LICENSE).
