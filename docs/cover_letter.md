# Cover Letter — GreenStep Employee Sustainability Challenge

**Document Filename:** `docs/cover_letter.md` (`docs/cover_letter.pdf`) | **Class & Section:** CISC480-D02 — Senior Capstone  
**Document Type:** Formal Handoff Cover Letter | **Submission Date:** December 9, 2026  
**Authors:** Uyen Thy Duong, Eyoel Woldehawariat, Ebin Thomas, Anna Mary Southern

---

December 9, 2026

To **Kristin Mroz-Risse** (Local Government Sustainability Program Coordinator, Minnesota Pollution Control Agency / Minnesota GreenStep Cities) and **Future CISC480 Student Teams and Technical Implementers**:

We are pleased to deliver the Fall 2026 **GreenStep Employee Sustainability Challenge** platform, engineered by Team 02 in **CISC480-D02 Senior Capstone** at the University of St. Thomas under the mentorship of **Dr. Priscilla Jimenez Pazmino**.

### Project Summary & Impact

Municipal sustainability coordinators routinely face "spreadsheet fatigue" when administering workplace competitions such as Earth Month or Commute Week: manual grid entry offers no real-time motivation, participation drops mid-sprint, and aggregating multi-department outcomes requires hours of manual cleanup. GreenStep replaces those spreadsheets with a unified, zero-budget web platform serving three roles:

- **Municipal Employees (`GENERAL_USER`):** Join via evergreen `/join` links, challenge invite URLs (`/join?code=...&dept=...`), or six-character join codes; complete 7-step onboarding; log actions across five MPCA categories (*Transportation*, *Water*, *Energy*, *Waste & Recycling*, *Food*) with story (+10 pts) and photo (+15 pts) bonuses; build daily streaks and 18 milestone badges; and compete on dense-ranked team and individual leaderboards.
- **Municipality / Department Coordinators (`ADMIN`):** Launch challenges from templates or cloned events, tailor local action points without mutating the shared catalog, review participant team requests, manage departments and batch email invitations (up to 200 per batch), deactivate challenge participants without erasing team totals, and export filtered CSV reports.
- **MPCA Program Directors (`SUPERADMIN`):** Govern statewide security boundaries, holding exclusive authority over role changes, verified `SUPERADMIN_EMAILS` overrides, and irreversible structural deletions.

Building on the Spring 2026 CISC480 prototype and earlier CISC489 HCI research, our Fall 2026 team unified the participant and admin platforms into one Next.js 15, Prisma v6, Neon PostgreSQL, and Clerk v7 codebase running at **$0/month** on free serverless tiers. Crucially, Sprints 1–4 implemented the decisions from your November 5, 2026 consultation: Central Time (`America/Chicago`) lifecycles with a 14-day logging grace period, one-way Global Action Catalog isolation (`pinInheritedValues`), per-challenge deactivation, evergreen onboarding, live telemetry, and OWASP-hardened RFC-4180 CSV exports.

### Constraints, Limitations, and Next Steps

In the interest of full transparency for ongoing maintenance, key constraints and remaining work include:

- **Zero-Budget & Honor-System Model:** The system runs on Vercel, Clerk, and Neon free tiers and awards points immediately on submission without an administrative photo-moderation queue.
- **Open Defects & Technical Debt (`docs/qa/qa_activities_report.md`):** Our November 29 Participant Console QA Audit (`#80`) and final repository review identified 20 participant findings plus 1 legacy admin route gap:
  1. *Server-Side Point & Action Validation (`DEF-PART-01`, `02`, `09`):* `POST /api/actions` and `POST /api/onboarding` still trust client-supplied points and unconfigured action types, and `/onboarding` can be revisited by onboarded users.
  2. *Challenge-Scoped Discovery (`DEF-PART-03`, `04`, `12`):* `GET /api/actions/catalog` falls back to the master catalog on empty challenges, *Popular*/*Recent* tabs are unscoped, and `Challenge.isTeamBased` is not yet enforced.
  3. *Cloud Photo Storage (`DEF-PART-15` / Issue #61):* Photos are stored as base64 data URLs in `Action.imageUrl` (omitted from admin/report reads via Prisma `omit`, but requiring migration to Vercel Blob or AWS S3 plus a per-challenge photo toggle).
  4. *Legacy Mock Route & Monolithic Client (`DEF-ADM-01`, `DEF-PART-05`–`08`):* `app/admin/users/[id]/edit/page.tsx` still reads `mock-data.ts`, `DashboardClient.tsx` (`2,165` lines) should be modularized, streak math (`DEF-PART-14`) should use `APP_TIME_ZONE`, and expired challenge statuses (`DEF-PART-19`) need automated transitions.

### Implementation & Continuity Guidance

We strongly advise the next student team to **retain and harden the existing Next.js 15 modular monolith** rather than splitting repositories. With `npm run lint` and `npm run build` passing across all 27 App Router pages and 14 API endpoints, next semester's team can onboard immediately by prioritizing: (1) server-side point/action validation and `isTeamBased` enforcement (`P0`), (2) Issue #61 Vercel Blob/S3 photo migration and `/admin/users/[id]/edit` live DB wiring (`P1`), and (3) `DashboardClient.tsx` modularization, status-sync cron, and Vitest/Playwright regression suites (`P2`). Full architecture views, API contracts, and Vercel/Neon/Clerk transfer steps appear in `docs/technical_design_doc.md`.

### Expression of Gratitude

Thank you, **Kristin Mroz-Risse**, and the **Minnesota GreenStep Cities / MPCA** team for your partnership, thoughtful feedback across sprint demos, and strategic clarity during our November 5 stakeholder review. We also thank **Dr. Priscilla Jimenez Pazmino** for her guidance throughout CISC480 and acknowledge the prior CISC489 and Spring 2026 CISC480 cohorts whose foundation enabled this semester's delivery.

Sincerely,

**Uyen Thy Duong, Eyoel Woldehawariat, Ebin Thomas, and Anna Mary Southern**  
*Team 02 — CISC480-D02 Senior Capstone (Fall 2026), University of St. Thomas*
