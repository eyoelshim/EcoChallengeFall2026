# GreenStep Employee Sustainability Challenge — QA Activities Report & Defect Catalog

**Document Filename:** `docs/qa/qa_activities_report.md` (PDF export: `docs/qa/qa_activities_report.pdf`)  
**Descriptive Title:** GreenStep Employee Sustainability Challenge: Quality Assurance Activities Report & Consolidated Defect Catalog  
**Document Type:** Product Documentation — QA Activities Document  
**Authors:** Uyen Thy Duong, Eyoel Woldehawariat, Ebin Thomas, Anna Mary Southern  
**Class & Section:** CISC480-D02 — Senior Capstone  
**Submission Date:** December 9, 2026

---

## Table of Contents

1. [Quality Assurance Plan & Scope](#1-quality-assurance-plan--scope)
2. [Build, Lint & Verification Summary](#2-build-lint--verification-summary)
3. [Consolidated Test Cases (Expected vs. Actual Results)](#3-consolidated-test-cases-expected-vs-actual-results)
   - [3.1 Participant Console Test Matrix (Issue #80 Audit)](#31-participant-console-test-matrix-issue-80-audit)
   - [3.2 Admin Console, Security & Lifecycle Test Matrix (PRs #64–#102)](#32-admin-console-security--lifecycle-test-matrix-prs-64102)
4. [Consolidated Open Defect Catalog](#4-consolidated-open-defect-catalog)
   - [4.1 Standardized Severity Scale](#41-standardized-severity-scale)
   - [4.2 Open Defects Register (`DEF-PART-01`–`20` & `DEF-ADM-01`)](#42-open-defects-register-def-part-0120--def-adm-01)
5. [Resolved Defects & Hardening Fixes (Fall 2026 Sprints 2–4)](#5-resolved-defects--hardening-fixes-fall-2026-sprints-24)
6. [Recommended Next-Sprint QA Priorities](#6-recommended-next-sprint-qa-priorities)

---

## 1. Quality Assurance Plan & Scope

This QA Activities Report consolidates all Fall 2026 verification efforts across both the **Participant Console** (incorporating the full manual and code-review audit in `docs/qa/participant_console_qa_audit.md`) and the **Administrative Management Console** (covering Sprint 3–4 issues `#53`–`#60`, `#75`–`#82`, and PRs `#64`–`#104`).

### Test Environment

- **Application Build:** Next.js `15.5.27` (`npm run lint` and `npm run build` verified on `main` at `3170b19` and documentation branch `docs/technical_documenting`).
- **Database:** Neon Serverless PostgreSQL development branch seeded via `prisma/seed.ts`.
- **Authentication:** Clerk Auth v7 (`@clerk/nextjs ^7.9.11`) evaluated across isolated normal + Incognito Chrome sessions representing `GENERAL_USER`, `ADMIN`, and `SUPERADMIN` accounts.
- **Viewports:** Desktop (`1512 px` and `1280x720`) and mobile responsive frames (`375 px` and `414 px`).
- **Method:** Manual end-to-end browser execution, direct `POST`/`GET`/`DELETE` API verification, static analysis (`next lint`, `next build` TypeScript check), and peer code review. Automated load testing and third-party Clerk mail delivery SLAs were out of scope.

---

## 2. Build, Lint & Verification Summary

Executed on December 9, 2026 against the frozen runtime codebase:

| Verification Check | Command | Observed Outcome | Scope Covered |
|---|---|---|---|
| **ESLint Static Analysis** | `npm run lint` | **Passed** (0 warnings, 0 errors) | All 97 TypeScript/TSX files across `app/`, `components/`, `lib/` |
| **Production Build & Typecheck** | `npm run build` | **Passed** (compiled in 7.1s; 28/28 static/dynamic pages) | All 27 App Router pages + `/_not-found` + 14 REST API endpoints + Edge `middleware.ts` (92.2 kB) |
| **Participant Console Audit (#80)** | Manual + API + Code Review (`7f8ea06`) | **13 Passed**, **20 Open Defects** logged | Join codes, lifecycle grace period, action logging, streaks, dense leaderboards, teams, mobile 375/414 px |
| **Sprint 4 Admin Acceptance Suite** | PRs `#96`–`#102` Integration Checks | **Verified in code & acceptance plan** (`1` legacy mock edit page `DEF-ADM-01` flagged) | RBAC/verified emails, `unstable_rethrow`, one-way catalog, DST lifecycles, `/join` invites, Excel-safe CSV |

*Table 1: Fall 2026 verification and QA summary.*

---

## 3. Consolidated Test Cases (Expected vs. Actual Results)

### 3.1 Participant Console Test Matrix (Issue #80 Audit)

All participant test cases below were executed against `localhost:3000` with live Neon PostgreSQL (`docs/qa/participant_console_qa_audit.md`, November 29, 2026) or verified via direct code inspection:

| Test ID | Feature / Scenario | Expected Result | Actual Observed Result | Status |
|---|---|---|---|---|
| **TC-P01** | Invalid join code (`joinChallenge`) | Error `"Invalid challenge code"` displayed | Displayed `"Invalid challenge code"` | **Pass** |
| **TC-P02** | Join completed (`EM-S24`) or archived (`Y1549Q`) code | Error `"This challenge has ended"` displayed | Displayed `"This challenge has ended"` | **Pass** |
| **TC-P03** | Lowercase valid join code (`zkyn25`) | Normalizes to uppercase and enrolls user | Enrolled user in challenge | **Pass** |
| **TC-P04** | Challenge switcher lifecycle visibility | Hides `COMPLETED`, `ARCHIVED`, and past-grace; retains 11-day grace challenge | Active/11-day grace shown; closed/past-grace hidden | **Pass** |
| **TC-P05** | `POST /api/actions` lifecycle & enrollment gate | Returns `403` for past-grace, archived, or unjoined; `200` within 14-day grace | Returned `403` / `200` as expected | **Pass** |
| **TC-P06** | Story note bonus calculation | `+50` base + `+10` note = `+60` saved | `+60` saved to DB | **Pass** |
| **TC-P07** | Triple-click & 10s duplicate submission guard | Client sends 1 POST; server rejects repeats within 10s (`409`) | Exactly 1 POST sent; server 10s guard verified | **Pass** |
| **TC-P08** | Daily streak update & same-day idempotency | First action sets streak to 1; second same-day preserves streak | Became `1`; same-day branch confirmed via code review | **Pass** |
| **TC-P09** | Leave challenge success path | Switches to All Activity, removes from switcher, hides Teams tab | Switched to All Activity & hid Teams tab (`DEF-PART-08` feed lag logged) | **Pass** |
| **TC-P10** | Dense ranking on team & streak leaderboards | Tied scores share rank (`5, 5, 5`) without skipping | Shared rank `5, 5, 5` grouped cleanly | **Pass** |
| **TC-P11** | Team join, leave & Leave Team modal | Joins team, confirms leave, removes membership | Worked as expected | **Pass** |
| **TC-P12** | Participant team creation request | Displays `"Pending request"` badge in My Team Requests | Badge and row rendered as expected | **Pass** |
| **TC-P13** | Mobile responsive layout (`375 px` & `414 px`) | Zero horizontal overflow across dashboard, charts, leaderboard, log-action | Zero horizontal overflow observed | **Pass** |
| **TC-P14** | Server-side point & action-list validation | Server resolves points from DB and rejects unconfigured actions (`403`) | Server trusts client `points` & accepts unconfigured actions | **Fail** (`DEF-PART-01`, `02`) |
| **TC-P15** | Empty-challenge catalog & scoped Popular/Recent tabs | Empty state when 0 actions configured; tabs scoped to `challengeId` | Falls back to master catalog; Popular/Recent unscoped | **Fail** (`DEF-PART-03`, `04`) |
| **TC-P16** | Onboarding single-run & name persistence | Redirects onboarded users; validates & saves profile name | Re-opens for onboarded users; name unused in API | **Fail** (`DEF-PART-09`, `10`) |

*Table 2: Participant Console functional test cases with expected vs. actual outcomes.*

### 3.2 Admin Console, Security & Lifecycle Test Matrix (PRs #64–#102)

| Test ID | Feature / PR Reference | Preconditions & Steps | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| **TC-A01** | Verified-email `SUPERADMIN_EMAILS` check (PR #99) | User adds unverified email matching `SUPERADMIN_EMAILS` in Clerk | Unverified email ignored; user denied `/admin` access (`lib/authz.ts`) | Only `verification.status === "verified"` accepted | **Pass** (Code Verified) |
| **TC-A02** | Demoted admin mid-session redirect (PR #99) | Demote active admin, then click action in open `/admin/actions` or `/admin/reports` tab | `unstable_rethrow(err)` propagates redirect cleanly to `/admin/unauthorized` | Clean redirect without `"NEXT_REDIRECT"` error banner | **Pass** (Code Verified) |
| **TC-A03** | SuperAdmin vs. Admin role boundaries (PR #67) | Regular `ADMIN` opens `/admin/challenges/[id]` and `/admin/actions` | RoleBanner shows *Admin mode*; delete buttons hidden; `requireSuperAdmin()` throws on direct call | Enforced on UI (`getViewerIsSuperAdmin`) and all delete Server Actions | **Pass** (Code Verified) |
| **TC-A04** | One-Way Global Catalog & override pinning (PR #65, #96) | Edit Global Action points from 20 -> 30; inspect existing challenge without override | `pinInheritedValues` pins `pointsOverride = 20` on existing links; global catalog updates to 30 | Existing challenge retains 20 pts; catalog updates to 30 pts | **Pass** (Code Verified) |
| **TC-A05** | Central Time lifecycle & challenge cloning (PR #70, #100) | Clone challenge with custom `pointsOverride`; edit/reopen challenge dates in `America/Chicago` | Cloned overrides preserved; `todayISODate` & `checkStatusAgainstDates` enforce MN calendar day | Preserved overrides & CST/CDT validation verified | **Pass** (Code Verified) |
| **TC-A06** | Per-challenge deactivation (PR #72) | Deactivate participant in Challenge A; attempt `POST /api/actions` and `DELETE /api/challenge/leave` | Blocked with `403 DEACTIVATED_IN_CHALLENGE_MESSAGE`; Challenge B and historical points intact | Blocked with `403`; historical scores preserved | **Pass** (Code Verified) |
| **TC-A07** | Evergreen `/join` & challenge invite links (PR #68, #102) | Open `/join?code=<CODE>&dept=<ID>` signed out vs. signed in | Signed-out creates `INVITED` user + Clerk email; signed-in opens `/dashboard?code=` modal | Both flows implemented in `join/page.tsx` & `DashboardClient.tsx` | **Pass** (Code Verified) |
| **TC-A08** | Department editing, member controls & team approval (PR #101) | Edit department name, add/remove member, approve pending `TeamRequest` | Transactional updates write `ActivityLog` with session reviewer ID | Verified in `admin-groups.ts` and `lib/team-requests.ts` | **Pass** (Code Verified) |
| **TC-A09** | Excel-safe RFC-4180 CSV export (PR #96) | Export filtered report containing leading `=CMD()` note & UTF-8 user name | Prepends `\uFEFF`, quotes strings, prefixes formula triggers with `'`, uses `\r\n` | Verified in `app/api/export/csv/route.ts` | **Pass** (Code Verified) |
| **TC-A10** | Admin edit user profile (`/admin/users/[id]/edit`) | Open Edit User form from `/admin/users/[id]` | Loads live Neon user & persists changes via Prisma | Still imports `mock-data.ts` (`getMockUser` / `updateMockUser`) | **Fail** (`DEF-ADM-01`) |

*Table 3: Administrative Console, security, and lifecycle verification matrix.*

---

## 4. Consolidated Open Defect Catalog

### 4.1 Standardized Severity Scale

| Severity | Definition | Target Resolution Window |
|---|---|---|
| **Critical** | Data integrity, point spoofing, or authorization bypass risk. | **Immediate (P0)** — before live municipal pilot |
| **Major** | Core workflow fails its acceptance criteria or blocks expected user behavior. | **High Priority (P0/P1)** — Sprint 1 of next cohort |
| **Minor** | Incorrect/confusing behavior with an available workaround or technical debt affecting scalability. | **Medium Priority (P1/P2)** — Sprints 1–2 |
| **Cosmetic** | Visual polish, contrast target, or copy consistency issue with no functional block. | **Low Priority (P2)** — UI polish backlog |

*Table 4: Standardized defect severity definitions.*

### 4.2 Open Defects Register (`DEF-PART-01`–`20` & `DEF-ADM-01`)

| Defect ID | Severity | Component / Route | Summary & Observed Impact | Recommended Fix |
|---|---|---|---|---|
| **DEF-PART-01** | **Critical** | `POST /api/actions` (`app/api/actions/route.ts`) | Server trusts client-supplied `points` and any non-empty `imageUrl` string (`+15` bonus). | Resolve base points on the server from `ChallengeAction.pointsOverride ?? ActionCatalog.points` and validate uploaded photo URLs. |
| **DEF-PART-02** | **Major** | `POST /api/actions` | Accepts actions not configured in the target challenge's `ChallengeAction` list (`200` instead of `403`). | Reject `actionType` values missing from the target challenge's configured `ChallengeAction` set (for non-global challenges). |
| **DEF-PART-03** | **Major** | `GET /api/actions/catalog` (`app/api/actions/catalog/route.ts`) | Falls back to all global `ActionCatalog` actions when a specific challenge has 0 configured actions. | Return an empty `actions: []` list when a specific `challengeId` is selected and has no linked `ChallengeAction` rows. |
| **DEF-PART-04** | **Major** | `/log-action`, `GET /api/actions?filter=popular\|recent` | Popular and Recent tabs query across all challenges and default unmatched items to `+15` pts. | Pass `challengeId` into `popular` and `recent` queries and resolve real challenge override points. |
| **DEF-PART-05** | **Major** | `handleJoinChallenge` (`DashboardClient.tsx`) | Joining a challenge closes the modal silently without feedback or switching to the joined challenge. | Consume `joinChallenge` result, switch `activeChallengeId` to the joined challenge, and show confirmation. |
| **DEF-PART-06** | **Major** | `handleLeaveChallenge` (`DashboardClient.tsx`) | Error on failed leave displays in a top-page banner after closing the modal rather than inside the modal. | Keep modal open on error and render inline validation message above action buttons. |
| **DEF-PART-09** | **Major** | `/onboarding`, `POST /api/onboarding` | Onboarded users can revisit `/onboarding` repeatedly to award themselves arbitrary client-supplied points. | Redirect `onboarded: true` users away from `/onboarding`; reject repeat `POST /api/onboarding` calls; compute points server-side. |
| **DEF-PART-07** | **Minor** | `DashboardClient.tsx` (`leaveChallengeError`) | Stale `"You are not a member of this challenge."` banner persists after rejoining the challenge. | Clear `leaveChallengeError` on modal open, challenge switch, and successful join. |
| **DEF-PART-08** | **Minor** | `handleLeaveChallenge` (`DashboardClient.tsx`) | Community Feed briefly renders empty (`"No one has logged actions yet."`) after leaving until refresh. | Fetch global feed explicitly with `GLOBAL_CHALLENGE_ID` after state transition. |
| **DEF-PART-10** | **Minor** | `app/(dashboard)/onboarding/page.tsx` | Profile Name field is unvalidated, not pre-filled, and never sent to `POST /api/onboarding`. | Pre-fill from Clerk/DB user, validate non-empty name, and persist in `POST /api/onboarding`. |
| **DEF-PART-11** | **Minor** | `/log-action` & `/log-action/[actionType]` | Shows green active pill for past-grace challenges in `localStorage`; ignores `?challengeId=` query param. | Read `?challengeId=` param, show locked state banner + close date when `loggingBlockedReason` is non-null. |
| **DEF-PART-12** | **Minor** | `DashboardClient.tsx`, `app/api/team/*` | `Challenge.isTeamBased` flag is ignored; Teams tab and team APIs remain active when `isTeamBased = false`. | Hide Teams tab when `!challenge.isTeamBased` and enforce `isTeamBased` check in `/api/team/*`. |
| **DEF-PART-13** | **Minor** | Teams tab (`DashboardClient.tsx`) | Team request form remains active while already on a team, and error persists after leaving team. | Disable/hide request form when `currentTeamId != null` and clear `requestError` on team leave. |
| **DEF-PART-14** | **Minor** | `POST /api/actions` streak block | Uses `setHours(0,0,0,0)` (server UTC host time) instead of `APP_TIME_ZONE` (`America/Chicago`). | Reuse `lib/challenge-logging.ts` Central Time calendar-day helper for streak calculation. |
| **DEF-PART-15** | **Minor** | `/log-action/[actionType]`, `Action.imageUrl` | Stores up to 10 MB images as ~13 MB base64 strings directly in PostgreSQL (`Issue #61`). | Migrate uploads to presigned Vercel Blob / AWS S3 URLs with server-side MIME/size validation. |
| **DEF-PART-19** | **Minor** | Admin Challenges & Reports | Expired challenges (e.g., past `endDate`) remain marked `ACTIVE` in DB until manually edited. | Add scheduled cron sync or derive effective display status from `endDate`. |
| **DEF-ADM-01** | **Minor** | `app/admin/users/[id]/edit/page.tsx` | Legacy Edit User Profile page still calls `getMockUser` / `updateMockUser` from `app/admin/users/mock-data.ts`. | Replace with live Prisma `getAdminUserDetail` + new `updateAdminUserProfile` Server Action and remove `mock-data.ts`. |
| **DEF-PART-16** | **Cosmetic** | `app/admin/challenges/page.tsx`, `[id]/page.tsx` | Challenge code (`text-slate-500` on white) achieves ~4.8:1 contrast (passes AA, below 7:1 AAA goal). | Darken code text token to `text-slate-700`. |
| **DEF-PART-17** | **Cosmetic** | Join Challenge modal (`DashboardClient.tsx`) | Typed code text is low contrast and input lacks `autoFocus` on modal open. | Use `text-slate-900` and focus the input when `showChallengeModal` opens. |
| **DEF-PART-18** | **Cosmetic** | Badges (`DashboardClient.tsx`) | `"Rising Star"` badge appears earned on an empty challenge when user has `0` points / `0` actions. | Require `pts > 0` in `rising_star` badge predicate (`c.inTop10 && c.pts > 0`). |
| **DEF-PART-20** | **Cosmetic** | Mobile bottom navigation (`/log-action` vs `/dashboard`) | `/log-action` labels tabs `"Ranks"`/`"Stats"` (both route to Home) vs. `"Board"`/`"Activity"` on `/dashboard`. | Unify shared mobile nav component labels and support `?tab=` deep linking; darken rank `#4+` numbers. |

*Table 5: Consolidated open defect catalog (`21` total: `1` Critical, `6` Major, `10` Minor, `4` Cosmetic).*

---

## 5. Resolved Defects & Hardening Fixes (Fall 2026 Sprints 2–4)

The following high-severity issues were identified, fixed, and merged into `main` during Fall 2026 Sprints 2–4:

| Issue / PR | Resolved Defect / Security Gap | Implemented Resolution |
|---|---|---|
| **PR #64 (`#53`)** | `/log-action` served hardcoded `lib/actions-data.ts` arrays instead of database actions | Added `GET /api/actions/catalog` querying `ChallengeAction` + `ActionCatalog`. |
| **PR #65 / #96 (`#55`)** | Editing global catalog actions risked altering active/historical challenge points | Added `ChallengeAction` overrides + transactional `pinInheritedValues` one-way pinning. |
| **PR #67 (`#60`)** | No privilege separation between regular `ADMIN` and `SUPERADMIN`; nested `/admin/admin` route | Restricted structural deletions and role changes via `requireSuperAdmin()`; moved console to `/admin` with `next.config.ts` redirects. |
| **PR #68 (`#58`)** | User invite page used mock state; no self-service public invite link | Built `/join`, `app/actions/join.ts`, `lib/invitations.ts`, and `InviteUsersForm` (`<=200` batch invites). |
| **PR #70 / #71 / #100 (`#54`, `#57`, `#76`)** | Challenges could not be edited/reopened; UTC midnight caused early MN cutoffs; no grace-period lock | Built `/admin/challenges/[id]/edit`, `America/Chicago` DST math (`challenge-logging.ts`), 14-day grace period, and switcher hiding. |
| **PR #72** | Account-level deactivation erased historical participation or blocked all challenges | Implemented per-challenge `UserChallenge.deactivatedAt` (`lib/participation.ts`). |
| **PR #73** | Multi-MB base64 `imageUrl` rows slowed admin queries; repeated Clerk `currentUser()` calls | Applied Prisma `omit: { imageUrl: true }` projections and `React.cache(fetchCurrentUser)`. |
| **PR #96** | CSV exports vulnerable to Excel formula injection (`CWE-1236`) and broken UTF-8 characters | Hardened `app/api/export/csv/route.ts` with `\uFEFF`, `\r\n`, and `FORMULA_TRIGGER_PATTERN`. |
| **PR #97** | Removing `export default` broke Next.js App Router builds | Restored `export default` across all route entry files and codified framework exemption in `code_guidelines.md`. |
| **PR #98 (`#82`)** | Hardcoded default challenges appeared in participant dashboard switcher | Removed hardcoded defaults so switcher renders live Neon enrollments only. |
| **PR #99** | Unverified Clerk emails could match `SUPERADMIN_EMAILS`; demoted admins saw raw `NEXT_REDIRECT` | Restricted `userEmails()` to `verification.status === "verified"` and added `unstable_rethrow` across admin pages. |
| **PR #101 (`#77`)** | Department edits/members missing; unjoined challenges accepted `POST /api/actions`; fresh `npm install` lacked Prisma Client | Added `DepartmentControls.tsx`, unjoined `403` gate in `POST /api/actions`, `ActivityLog` for team reviews, and `postinstall: prisma generate`. |
| **PR #102 (`#79`)** | No challenge-specific invite link sharing from admin or participant dashboard | Added `InviteLinkCard`, `/join?code=&dept=` pre-fill, `/dashboard?code=` auto-open, and participant Share button. |

*Table 6: Fall 2026 resolved defects and architectural hardening history (`PRs #64–#102`).*

---

## 6. Recommended Next-Sprint QA Priorities

1. **Add Automated Regression Suite:** Introduce **Vitest** unit tests for `lib/challenge-logging.ts` (DST boundary cases), `lib/authz.ts` (unverified email rejection), and `escapeCsvCell` (OWASP formula payloads), plus **Playwright** E2E smoke tests covering `/join`, `/log-action`, and `/admin`.
2. **Verify Untested Scenarios from Issue #80:** Execute live tests for (a) brand-new user end-to-end `/join` -> email -> `/sign-up` -> `/onboarding`, (b) 1–10 MB photo upload latency before and after Issue #61 blob migration, (c) throttled-network double-submit behavior, and (d) deactivated participant error UI inside the Leave Challenge modal.
3. **Close Remaining Open Defects (`DEF-PART-01`–`20`, `DEF-ADM-01`):** Prioritize `DEF-PART-01`, `02`, `03`, `04`, `09` (server-side integrity) before any public municipal rollout.
