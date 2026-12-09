# GreenStep Employee Sustainability Challenge — Product Requirements Document (PRD)

**Document Filename:** `docs/prd.md` (PDF export: `docs/prd.pdf`)  
**Descriptive Title:** GreenStep Employee Sustainability Challenge: Product Requirements Document  
**Document Type:** Product Documentation — Product Requirements Document (PRD)  
**Authors:** Uyen Thy Duong, Eyoel Woldehawariat, Ebin Thomas, Anna Mary Southern  
**Class & Section:** CISC480-D02 — Senior Capstone  
**Submission Date:** December 9, 2026

---

## Table of Contents

1. [Product Overview & Stakeholders](#1-product-overview--stakeholders)
2. [Core Functional Scope (Fall 2026 Release)](#2-core-functional-scope-fall-2026-release)
3. [Detailed Use Cases](#3-detailed-use-cases)
   - [Use Case 1: Participant Logs a Challenge-Scoped Sustainability Action](#use-case-1-participant-logs-a-challenge-scoped-sustainability-action)
   - [Use Case 2: Prospective Employee Joins via Evergreen or Challenge Invite Link](#use-case-2-prospective-employee-joins-via-evergreen-or-challenge-invite-link)
   - [Use Case 3: Administrator Edits Global & Challenge Actions Under One-Way Isolation](#use-case-3-administrator-edits-global--challenge-actions-under-one-way-isolation)
   - [Use Case 4: Administrator Reviews Team Requests & Exports Compliance CSV](#use-case-4-administrator-reviews-team-requests--exports-compliance-csv)
4. [User Stories & Acceptance Criteria Traceability](#4-user-stories--acceptance-criteria-traceability)
5. [Non-Functional Requirements & Constraints](#5-non-functional-requirements--constraints)
6. [References (IEEE Format)](#6-references-ieee-format)

---

## 1. Product Overview & Stakeholders

**GreenStep Employee** is a mobile-first, team-based sustainability challenge platform developed for **Minnesota GreenStep Cities** and the **Minnesota Pollution Control Agency (MPCA)**. It replaces manual spreadsheets with an engaging digital experience for workplace sustainability sprints while giving municipal coordinators and MPCA directors centralized governance, participant onboarding, and audit-ready reporting.

| Persona / Role | Database Role (`UserRole`) | Primary Responsibilities |
|---|---|---|
| **Municipal Employee (Participant)** | `GENERAL_USER` | Joins via `/join` or challenge code, completes 7-step onboarding, logs actions across 5 MPCA categories, builds streaks/badges, joins or requests teams, and monitors dense-ranked leaderboards. |
| **Municipality / Department Admin** | `ADMIN` | Creates/clones/edits/archives/reopens challenges, manages departments & team requests, configures one-way action catalogs & templates, invites users in batch, deactivates participants per challenge, and exports CSV reports. |
| **MPCA Program Director (SuperAdmin)** | `SUPERADMIN` | Holds all `ADMIN` permissions plus exclusive authority to promote/demote roles, configure `SUPERADMIN_EMAILS`, and execute permanent structural deletions across challenges, departments, teams, users, templates, and catalog actions. |

*Table 1: Verified stakeholder personas and RBAC roles (`prisma/schema.prisma`, `lib/authz.ts`).*

---

## 2. Core Functional Scope (Fall 2026 Release)

The Fall 2026 production codebase implements 27 App Router pages, 10 Server Action modules, and 14 REST API endpoints covering:

1. **Authentication, Evergreen Invites & Onboarding:** Public `/` landing, Clerk v7 authentication (`/sign-in`, `/sign-up`), public `/join` and `/join?code=&dept=` invitation flows (`app/actions/join.ts`), optional domain allow-listing (`JOIN_ALLOWED_EMAIL_DOMAINS`), automatic Clerk-to-Neon email linking (`app/(dashboard)/dashboard/page.tsx`), and 7-step onboarding (`/onboarding`).
2. **Challenge Lifecycle & Grace Period Governance:** Central Time (`America/Chicago`) DST-aware start/end evaluation (`lib/challenge-lifecycle.ts`, `lib/challenge-logging.ts`), 14-day post-challenge logging grace period, automatic hiding of completed/archived/past-grace challenges from participant switchers, and admin challenge edit/reopen/clone workflows (`/admin/challenges*`).
3. **One-Way Action Catalog & Templates:** Master `ActionCatalog` (`isGlobal: true`), challenge-scoped `ChallengeAction` overrides (`pointsOverride`, `titleOverride`), transactional `pinInheritedValues` snapshot protection (`app/actions/admin-actions.ts`), and reusable `ChallengeTemplate` presets (`/admin/templates*`).
4. **Action Logging, Streaks & Gamification:** Live catalog discovery (`/log-action`, `/api/actions/catalog`), story (+10 pts) and photo (+15 pts) bonus logging (`POST /api/actions`), 10-second `Serializable` duplicate guard, daily streaks, 5 progression levels, 18 badges, and Recharts performance trends (`/api/stats`).
5. **Teams, Departments & Governance:** One-team-per-challenge enforcement (`/api/team/join`, `/api/team/leave`), participant team requests (`/api/team/request`) with transactional admin approval/rejection (`lib/team-requests.ts`), department member controls (`/admin/groups/[id]`), per-challenge participant deactivation (`UserChallenge.deactivatedAt`), and `ActivityLog` audit records.
6. **Compliance Analytics & CSV Exports:** Master telemetry KPIs (`app/actions/admin-dashboard.ts`), cross-challenge filtered reports (`/admin/reports`), and UTF-8 BOM, RFC-4180, OWASP formula-safe CSV exports (`/api/export/csv`).

---

## 3. Detailed Use Cases

### Use Case 1: Participant Logs a Challenge-Scoped Sustainability Action

- **Primary Actor:** Municipal Employee (`GENERAL_USER`)
- **Goal:** Record a completed sustainability action inside an active or grace-period challenge and earn verified points and streak progression.
- **Preconditions:**
  - Employee is authenticated via Clerk and has `onboarded = true`.
  - Employee is enrolled (`UserChallenge`) in the target challenge and `deactivatedAt` is `null`.
  - Target challenge is not `ARCHIVED` and current time in `America/Chicago` is before `loggingClosesAt(endDate)` (14 days after `endDate`).
- **Trigger:** Employee selects **+ Log Action** from `/dashboard` or clicks a specific action on `/log-action`.
- **Main Success Scenario:**
  1. Browser reads `activeChallengeId` from `localStorage` and calls `GET /api/actions/catalog?challengeId=<id>`.
  2. Server returns `ChallengeAction` records resolving `titleOverride || actionCatalog.title` and `pointsOverride ?? actionCatalog.points`.
  3. Employee filters by category, searches by keyword, and navigates to `/log-action/[actionType]`.
  4. Employee optionally enters a reflection note (+10 pts bonus) and/or attaches an image under 10 MB (+15 pts bonus).
  5. Employee clicks **Log This Action**; `submitLockRef` guards against rapid multi-clicks while sending `POST /api/actions`.
  6. Server verifies Clerk session, challenge membership (`HTTP 403` if unjoined), active challenge participation (`isDeactivatedInChallenge`), and lifecycle grace window (`loggingBlockedReason`).
  7. Server executes a `Serializable` Prisma transaction checking the 10-second duplicate window (`DUPLICATE_SUBMISSION_WINDOW_MS = 10_000`) and creates the `Action` row.
  8. Server computes streak continuity (`streak + 1` if yesterday, unchanged if today, reset to `1` otherwise) and updates `User.streak` and `User.lastActionDate`.
  9. Client renders the celebration overlay and redirects to `/dashboard` with updated totals and leaderboard rankings.
- **Alternative / Exception Flows:**
  - *Duplicate click within 10s:* Server returns `HTTP 409` (`"This action was already logged a moment ago."`).
  - *Past grace period or archived challenge:* Server returns `HTTP 403` with `loggingBlockedReason`.
  - *Deactivated in challenge:* Server returns `HTTP 403` with `DEACTIVATED_IN_CHALLENGE_MESSAGE`.
- **Postconditions:** New `Action` persisted in Neon PostgreSQL; `User.streak` and `lastActionDate` updated; leaderboards and KPI cards reflect the new entry.

### Use Case 2: Prospective Employee Joins via Evergreen or Challenge Invite Link

- **Primary Actor:** Prospective Municipal Employee (Unauthenticated Visitor)
- **Goal:** Request an account pre-linked to their municipal department and an active/upcoming challenge without waiting for manual admin data entry.
- **Preconditions:**
  - Admin has shared either the evergreen `/join` URL (`CopyJoinLinkButton`) or a challenge invite link `/join?code=<CODE>&dept=<DEPT_ID>` (`InviteLinkCard` or participant Share button).
  - If `JOIN_ALLOWED_EMAIL_DOMAINS` is configured, visitor's email domain matches an allowed domain.
- **Trigger:** Visitor opens `/join?code=WR-S26` in a browser.
- **Main Success Scenario:**
  1. `app/(auth)/join/page.tsx` checks `auth()`; if already signed in, redirects directly to `/dashboard?code=WR-S26`, which auto-opens the Join Challenge modal pre-filled with `WR-S26`.
  2. For unauthenticated visitors, server queries `Department` options and validates the challenge via `isJoinable(challenge)`.
  3. Visitor enters work email and confirms/selects their department, then submits `JoinForm` (`requestJoinInvitation` in `app/actions/join.ts`).
  4. Server validates single email format (`parseEmailList`), checks `isAllowedDomain`, validates `departmentId`, and calls `inviteParticipant()` in `lib/invitations.ts`.
  5. Server dispatches a Clerk invitation (`client.invitations.createInvitation` with `redirectUrl` pointing to `/sign-up`) and creates/updates a pending `User` (`status: INVITED`, `clerkId: null`, `departmentId`) plus a `UserChallenge` row if `challengeId` is valid.
  6. Visitor clicks the email link, completes Clerk sign-up, and lands on `/dashboard/page.tsx`.
  7. Dashboard server component matches the email, links `clerkId`, flips `status` to `ACTIVE`, enrolls the user in `"global"`, and redirects to `/onboarding`.
  8. `/onboarding` locks the pre-assigned department picker and saves `onboarded = true`.
- **Alternative / Exception Flows:**
  - *Invalid or expired challenge code:* Page displays an amber notice (`"This challenge invite has ended or isn't valid. You can still join GreenStep below."`) and proceeds with general registration.
  - *Disallowed email domain:* `requestJoinInvitation` returns `"Please use your work email address."`.
  - *Existing Clerk member:* Returns `status: "already_member"` with a direct Sign In link preserving `?code=`.
- **Postconditions:** Pending invitee transitions cleanly to an `ACTIVE`, `onboarded` participant assigned to their department and invited challenge.

### Use Case 3: Administrator Edits Global & Challenge Actions Under One-Way Isolation

- **Primary Actor:** Administrator (`ADMIN`) or SuperAdmin (`SUPERADMIN`)
- **Goal:** Update base actions in `/admin/actions` or customize challenge-specific actions in `/admin/challenges/[id]/actions` without corrupting historical or concurrent challenges.
- **Preconditions:** Actor passes `requireAdmin()` (`lib/authz.ts`).
- **Trigger:** Admin opens `/admin/actions` to update a global action's default points, or opens `/admin/challenges/[id]/actions` to tailor points/titles for a specific sprint.
- **Main Success Scenario (Global Edit):**
  1. Admin edits a global `ActionCatalog` item (e.g., raising *Bike/Walk Commute* from `20` to `30` points) via `updateGlobalAction`.
  2. Inside `db.$transaction`, `pinInheritedValues()` locates every `ChallengeAction` linked to that catalog ID whose `pointsOverride` is `null` (or `titleOverride` is `null`/empty) and writes the *previous* catalog value (`20`) onto those links before updating `ActionCatalog` to `30`.
  3. Existing challenges retain `20` points; future challenges importing from the Global Catalog receive `30` points.
- **Main Success Scenario (Challenge-Local Edit):**
  1. Admin edits an action inside `/admin/challenges/[id]/actions` (`updateChallengeAction`).
  2. Server writes `pointsOverride` and `titleOverride` exclusively onto the scoped `ChallengeAction` row while leaving the global `ActionCatalog` record untouched.
- **Alternative / Exception Flows:**
  - *Permanent removal:* Clicking delete on a global catalog item (`deleteGlobalAction`) or detaching an action (`removeActionFromChallenge`) invokes `requireSuperAdmin()` and returns a forbidden error if attempted by a regular `ADMIN`.
  - *Demoted session:* If an admin was demoted mid-session, `requireAdmin()` triggers a Next.js redirect preserved by `unstable_rethrow(err)` to `/admin/unauthorized`.
- **Postconditions:** Catalog and challenge-override integrity preserved across all concurrent and archived challenges.

### Use Case 4: Administrator Reviews Team Requests & Exports Compliance CSV

- **Primary Actor:** Administrator (`ADMIN` or `SUPERADMIN`)
- **Goal:** Approve or reject participant team creation requests and generate an Excel-safe participation report for MPCA compliance.
- **Preconditions:** Actor is authenticated as `ADMIN` or `SUPERADMIN`; pending `TeamRequest` rows exist in Neon PostgreSQL.
- **Trigger:** Admin navigates to `/admin/groups` or `/admin/reports`.
- **Main Success Scenario:**
  1. On `/admin/groups`, `getPendingTeamRequests()` loads all `PENDING` requests with requester and challenge metadata.
  2. Admin clicks **Approve**, invoking `reviewTeamRequest({ requestId, action: "APPROVE" })` (`app/actions/admin-groups.ts` -> `lib/team-requests.ts`).
  3. Server derives reviewer identity from the Clerk session (never trusting client input) and executes a `db.$transaction` creating the `Team`, adding the requester as `TeamMember`, logging `"Team Request Approved"` in `ActivityLog`, and updating `TeamRequest.status` to `APPROVED`.
  4. Admin navigates to `/admin/reports`, filters by Challenge, Category, and Date Range (`getLiveData` omitting `imageUrl`), inspects the Recharts category bar chart, and clicks **Export**.
  5. Browser requests `GET /api/export/csv?type=participation&...`.
  6. Server verifies admin authorization, queries matching `Action` rows (with `omit: { imageUrl: true }`), escapes cells via `escapeCsvCell` (neutralizing `=`, `+`, `-`, `@`, `\t`, `\r` and full-width formula triggers), prepends UTF-8 BOM `\uFEFF`, joins records with `\r\n`, and returns an attachment download.
- **Alternative / Exception Flows:**
  - *Duplicate team or requester already on team:* `reviewTeamRequest` aborts cleanly and surfaces `"A team with that name already exists in this challenge"` or `"Requester already belongs to a team in this challenge"`.
  - *Unauthorized CSV fetch:* Returns `HTTP 401` or `403`.
- **Postconditions:** Approved team immediately appears in `/api/team/list` and `/dashboard`; downloaded CSV opens cleanly in Microsoft Excel with zero formula execution risk.

---

## 4. User Stories & Acceptance Criteria Traceability

| ID | Persona | User Story | Acceptance Criteria & Verified Implementation |
|---|---|---|---|
| **US-01** | Participant | As a new municipal employee, I want to request access via a shareable `/join` or challenge invite link so I am automatically placed in my department and challenge. | 1. `/join` accepts `email` + `departmentId` (`app/actions/join.ts`).<br>2. Optional `?code=&dept=` pre-fills valid joinable challenges and departments (`lib/challenge-invite.ts`).<br>3. `JOIN_ALLOWED_EMAIL_DOMAINS` restricts domains when configured.<br>4. First sign-in links `clerkId` and locks department in `/onboarding`. |
| **US-02** | Participant | As a participant, I want my challenge switcher to show only active or grace-period challenges I joined so I don't log into expired sprints by mistake. | 1. `getUserChallenges()` filters via `isVisibleToParticipant()` (`lib/challenge-logging.ts`).<br>2. `COMPLETED`, `ARCHIVED`, and past-grace (`>14` days after `endDate` in `America/Chicago`) challenges are omitted.<br>3. `POST /api/actions` enforces `HTTP 403` for unjoined or blocked challenges. |
| **US-03** | Participant | As a participant, I want to add a reflection note (+10 pts) or photo (+15 pts) without accidental duplicate submissions when double-clicking. | 1. `/log-action/[actionType]` updates live preview total (`base + 10 + 15`).<br>2. `submitLockRef` blocks multi-click bursts on the client.<br>3. `POST /api/actions` enforces a 10-second `Serializable` duplicate check returning `HTTP 409`. *(Open gap: `DEF-PART-01` server-side point calculation.)* |
| **US-04** | Participant | As a competitor, I want tied teams and individuals to share the same rank on leaderboards and see my team's rank on my dashboard. | 1. `GET /api/leaderboard` applies 1-based dense ranking (`addDenseRanks`, `addDenseRanksToTeams`) with alphabetical tie-breaking.<br>2. `groupByRank()` in `helpers.ts` groups tied rows under one rank label.<br>3. `teamMemberships` scopes current team to `activeChallengeId`. |
| **US-05** | Admin | As an administrator, I want to create challenges from templates or clone past challenges and reopen annual challenges when needed. | 1. `/admin/challenges/new` supports Template Quick-Start and "Clone Past Challenge" (copying `titleOverride` and `pointsOverride`).<br>2. `/admin/challenges/[id]/edit` validates `endDate > startDate` and `checkStatusAgainstDates` in `America/Chicago`.<br>3. Reopening a closed challenge logs `"Challenge Reopened"` in `ActivityLog`. |
| **US-06** | Admin | As an administrator, I want to deactivate a participant in a single challenge without erasing their team's historical score or blocking their other challenges. | 1. `ParticipantStatusButton` toggles `UserChallenge.deactivatedAt` (`setChallengeParticipantActive`).<br>2. `isDeactivatedInChallenge()` blocks `POST /api/actions`, `DELETE /api/challenge/leave`, `POST /api/team/join`, `DELETE /api/team/leave`, and `createTeamRequest` (`HTTP 403`).<br>3. Historical `Action` points remain intact on leaderboards. |
| **US-07** | Admin | As an administrator, I want to edit departments, manage department members, and export filtered participation CSVs safely for Excel. | 1. `/admin/groups/[id]` supports `updateDepartment` and `setDepartmentMember` with `ActivityLog` audit entries.<br>2. `/admin/reports` filters by challenge, category, and date range.<br>3. `GET /api/export/csv` emits UTF-8 BOM, CRLF RFC-4180 CSV with OWASP formula neutralization. |
| **US-08** | SuperAdmin | As an MPCA SuperAdmin, I want permanent deletions and role demotions restricted to verified SuperAdmins so local admins cannot accidentally wipe statewide records. | 1. `requireSuperAdmin()` guards `deleteChallenge`, `deleteDepartment`, `deleteTeam`, `deleteUserPermanent`, `deleteGlobalAction`, `deleteAdminTemplate`, `removeActionFromChallenge`, and role demotions.<br>2. `isSuperAdminUser()` checks verified Clerk emails only against `SUPERADMIN_EMAILS`.<br>3. Demoted sessions redirect cleanly via `unstable_rethrow` to `/admin/unauthorized`. |

*Table 2: User stories and acceptance criteria traced to verified Fall 2026 routes and modules.*

---

## 5. Non-Functional Requirements & Constraints

- **Security & Privacy:** All non-public routes require valid Clerk sessions (`middleware.ts`); administrative Server Actions and `/api/export/csv` enforce `requireAdmin()` / `requireSuperAdmin()`; `SUPERADMIN_EMAILS` validates verified email addresses only; photo uploads are visible only to the participant and DB administrators (never rendered on public community feeds).
- **Performance & Scalability:** Admin telemetry (`admin-dashboard.ts`), challenge details (`admin-challenges.ts`), user details (`admin-users.ts`), and reports (`admin-reports.ts`, `/api/export/csv`) omit `Action.imageUrl` via Prisma `omit` projections; `React.cache(fetchCurrentUser)` deduplicates Clerk network calls per request; batch invitations cap at `MAX_INVITES_PER_BATCH = 200` with concurrency of `5` to respect Clerk rate limits.
- **Timezone Determinism:** All challenge date comparisons, end cutoffs (`challengeEndsAt`), and 14-day grace cutoffs (`loggingClosesAt`) compute midnight in `APP_TIME_ZONE = "America/Chicago"` accounting for Daylight Saving Time transitions (`lib/challenge-logging.ts`).
- **Accessibility & Responsive Design:** Mobile-first participant interface (`375 px`–`414 px` verified zero horizontal overflow in QA Issue #80), `min-h-11` / `min-h-12` touch targets (`>= 44 px`), `focus-visible` keyboard outlines, and `prefers-reduced-motion` support (`useCountUp.ts`).

---

## 6. References (IEEE Format)

[1] Vercel Inc., *Next.js 15 App Router Documentation*, 2025. [Online]. Available: https://nextjs.org/docs

[2] Clerk Inc., *Clerk Next.js SDK & Invitations API Reference*, 2025. [Online]. Available: https://clerk.com/docs

[3] Prisma Data Inc., *Prisma ORM Documentation: Transactions & Field Omission*, 2025. [Online]. Available: https://www.prisma.io/docs

[4] OWASP Foundation, *CSV Injection (Formula Injection) Prevention Cheat Sheet*, 2024. [Online]. Available: https://owasp.org/www-community/attacks/CSV_Injection

[5] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.1*, Jun. 2018. [Online]. Available: https://www.w3.org/TR/WCAG21/
