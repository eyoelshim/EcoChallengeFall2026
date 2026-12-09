# GreenStep Employee Sustainability Challenge — Technical Design Document (TDD)

**Document Filename:** `docs/technical_design_doc.md` (PDF export: `docs/technical_design_doc.pdf`)  
**Descriptive Title:** GreenStep Employee Sustainability Challenge: Software Architecture & Technical Design Document  
**Document Type:** Product Documentation — Technical Design Document  
**Authors:** Uyen Thy Duong, Eyoel Woldehawariat, Ebin Thomas, Anna Mary Southern  
**Class & Section:** CISC480-D02 — Senior Capstone  
**Submission Date:** December 9, 2026

---

## Table of Contents

1. [Architecture Overview & Design Goals](#1-architecture-overview--design-goals)
2. [Multiple Architectural Views](#2-multiple-architectural-views)
   - [2.1 Logical 3-Tier Layered Architecture](#21-logical-3-tier-layered-architecture)
   - [2.2 System Landscape View](#22-system-landscape-view)
   - [2.3 C4 Model Views (Levels 1–3)](#23-c4-model-views-levels-13)
   - [2.4 Deployment & Infrastructure View](#24-deployment--infrastructure-view)
3. [Data Design & Unified Relational Schema](#3-data-design--unified-relational-schema)
4. [Sequence & Data Flow Design](#4-sequence--data-flow-design)
5. [Core Algorithms & Domain Logic](#5-core-algorithms--domain-logic)
6. [API & Server Action Contract Reference](#6-api--server-action-contract-reference)
   - [6.1 REST API Endpoints (`app/api/`)](#61-rest-api-endpoints-appapi)
   - [6.2 Next.js Server Actions (`app/actions/`)](#62-nextjs-server-actions-appactions)
7. [Deployment, Ownership Transfer & Operations Runbook](#7-deployment-ownership-transfer--operations-runbook)
8. [References (IEEE Format)](#8-references-ieee-format)

---

## 1. Architecture Overview & Design Goals

GreenStep Employee is structured as a **3-tier layered modular monolith** implemented in **Next.js 15 App Router** (`^15.2.3`) with **React 19**, **TypeScript 5**, **Clerk Auth v7**, and **Prisma ORM v6** over **Neon Serverless PostgreSQL**. The architecture satisfies four primary engineering constraints established with Minnesota GreenStep Cities / MPCA:

1. **Zero Ongoing Cost:** Runs completely within Vercel, Clerk, and Neon free serverless tiers.
2. **Unified Governance & Schema:** Consolidates participant tracking and admin management into one TypeScript codebase (`97` `.ts`/`.tsx` files across `app/`, `components/`, and `lib/`).
3. **Strong Server-Side Boundaries:** Enforces Edge route protection (`middleware.ts`), request-cached RBAC (`lib/authz.ts`), and transactional database invariants (`db.$transaction`).
4. **Regional Timezone & Payload Hygiene:** Normalizes challenge dates to `America/Chicago` with DST compensation and omits multi-megabyte `Action.imageUrl` base64 payloads on list/export queries.

> **Diagram Note (CISC480 §4.1):** All diagrams in this document are maintained as version-controlled Mermaid sources (`docs/diagrams/figure1..12.mmd`) synchronized with the live codebase and rendered into `docs/diagrams/rendered/*.png`. Corresponding Lucidchart whiteboard originals for Figures 1–6 are archived in the team's CISC480 project folder (`architecture design/`).

---

## 2. Multiple Architectural Views

### 2.1 Logical 3-Tier Layered Architecture

**Figure 1** depicts the separation of concerns across the Presentation Tier (React 19 Client and Server Components), Application/Logic Tier (Edge Middleware, RBAC Guards, 10 Server Action modules, 14 REST Route Handlers, and `lib/*` domain services), and Data Access Tier (`lib/db.ts` Prisma singleton and PostgreSQL schema).

![3-Tier Layered Client-Server Architecture](diagrams/rendered/figure1_architecture_pattern.png)  
*Figure 1: Logical 3-tier layered client-server architecture pattern (`docs/diagrams/figure1_architecture_pattern.mmd`).*

### 2.2 System Landscape View

**Figure 2** shows the broader MPCA / Minnesota GreenStep ecosystem, highlighting how external SaaS dependencies (Clerk Auth, Neon PostgreSQL, Vercel) integrate with the three user personas.

![System Landscape View](diagrams/rendered/figure2_system_landscape.png)  
*Figure 2: System landscape diagram illustrating MPCA stakeholders, GreenStep web platform, and external cloud providers (`docs/diagrams/figure2_system_landscape.mmd`).*

### 2.3 C4 Model Views (Levels 1–3)

- **C4 Level 1 — System Context (Figure 3):** Defines trust and protocol boundaries between Participants, Municipality Admins, MPCA SuperAdmins, Clerk Auth, and Neon PostgreSQL.
- **C4 Level 2 — Container Diagram (Figure 4):** Separates the browser-executed React 19 Client Container from the Vercel-hosted Next.js 15 Server Container and external managed containers.
- **C4 Level 3 — Component Diagram (Figure 5):** Decomposes the Next.js Serverless Container into `middleware.ts`, `lib/authz.ts`, RSC pages, Server Actions (`app/actions/*`), API Route Handlers (`app/api/*`), Domain Services (`lib/*`), and `lib/db.ts`.

![C4 Level 1 System Context](diagrams/rendered/figure3_c4_level1_system_context.png)  
*Figure 3: C4 Level 1 System Context diagram (`docs/diagrams/figure3_c4_level1_system_context.mmd`).*

![C4 Level 2 Container Diagram](diagrams/rendered/figure4_c4_level2_container.png)  
*Figure 4: C4 Level 2 Container diagram (`docs/diagrams/figure4_c4_level2_container.mmd`).*

![C4 Level 3 Component Diagram](diagrams/rendered/figure5_c4_level3_component.png)  
*Figure 5: C4 Level 3 Component diagram of the Next.js 15 Serverless Backend (`docs/diagrams/figure5_c4_level3_component.mmd`).*

### 2.4 Deployment & Infrastructure View

**Figure 6** details the runtime deployment topology across client browsers, Vercel Edge/Serverless runtimes, Clerk SaaS, Neon PostgreSQL (TLS port 5432), and the planned Issue #61 Cloud Object Storage target.

![Deployment View](diagrams/rendered/figure7_deployment_view.png)  
*Figure 6: Deployment and runtime infrastructure topology (`docs/diagrams/figure7_deployment_view.mmd`).*

---

## 3. Data Design & Unified Relational Schema

The database schema in `prisma/schema.prisma` defines **11 domain models** (`User`, `Department`, `Challenge`, `UserChallenge`, `Team`, `TeamMember`, `Action`, `TeamRequest`, `ActionCatalog`, `ChallengeAction`, `ChallengeTemplate`, `ActivityLog` — 12 tables total) and **5 enums** (`ActionCategory`, `UserRole`, `UserStatus`, `ChallengeStatus`, `TeamRequestStatus`).

![Unified Database Entity-Relationship Diagram](diagrams/rendered/figure6_database_er_diagram.png)  
*Figure 7: Unified Neon PostgreSQL Entity-Relationship diagram matching `prisma/schema.prisma` (`docs/diagrams/figure6_database_er_diagram.mmd`).*

### Key Schema Design Decisions

- **Deferred Invitation Linking (`User.clerkId` nullable, `UserStatus.INVITED`):** Admin batch invites and `/join` submissions pre-create `User` rows with `clerkId: null` and `status: INVITED`. When the invitee signs up and reaches `/dashboard`, `app/(dashboard)/dashboard/page.tsx` links `clerkId` by email and promotes `status` to `ACTIVE`.
- **Per-Challenge Deactivation (`UserChallenge.deactivatedAt`):** Storing `deactivatedAt` on the join table rather than disabling `User.status` preserves historical team scores, keeps sign-in intact, and isolates deactivation to a single challenge.
- **One-Way Action Overrides (`ChallengeAction`):** Unique composite key `@@unique([challengeId, actionCatalogId])` with nullable `pointsOverride` and `titleOverride` allows local customization without mutating `ActionCatalog`.
- **Audit Survival (`ActivityLog.userId` `onDelete: SetNull`):** SuperAdmin permanent deletion of a user sets `ActivityLog.userId` to `null` rather than cascading, preserving historical governance trails.

---

## 4. Sequence & Data Flow Design

**Figures 8, 9, and 10** trace the three highest-risk runtime workflows in the system: (1) participant action logging with grace-period and duplicate protection, (2) one-way Global Action Catalog override pinning, and (3) evergreen `/join` onboarding.

![Data Flow and Sequence for Action Logging](diagrams/rendered/figure8_dataflow_log_action.png)  
*Figure 8: Sequence and data flow for `POST /api/actions` covering enrollment, deactivation, Central Time grace period, and `Serializable` duplicate guards (`docs/diagrams/figure8_dataflow_log_action.mmd`).*

![One-Way Catalog Sequence Diagram](diagrams/rendered/figure9_seq_oneway_catalog.png)  
*Figure 9: Sequence diagram for One-Way Global Action Catalog updates via `pinInheritedValues` and local `ChallengeAction` overrides (`docs/diagrams/figure9_seq_oneway_catalog.mmd`).*

![Evergreen Join Onboarding Sequence Diagram](diagrams/rendered/figure10_seq_evergreen_join.png)  
*Figure 10: Sequence diagram for evergreen `/join?code=&dept=` invitation dispatch and first-login email linking (`docs/diagrams/figure10_seq_evergreen_join.mmd`).*

---

## 5. Core Algorithms & Domain Logic

### 5.1 DST-Aware Central Time Boundary & 14-Day Grace Period (`lib/challenge-logging.ts`)

Challenge `startDate` and `endDate` values are stored in Neon as UTC midnight (`YYYY-MM-DDT00:00:00.000Z`). Naive UTC comparisons would end a Minnesota challenge at 6:00 PM CST (or 7:00 PM CDT). `midnightInAppZone(date, days)` computes exact UTC instants for midnight in `APP_TIME_ZONE = "America/Chicago"` using a two-pass offset probe (`timeZoneOffsetMs`) to handle spring-forward/fall-back DST transitions:

```text
FUNCTION midnightInAppZone(date, days):
    wallClock = date.getTime() + days * 86_400_000
    firstGuess = wallClock - timeZoneOffsetMs(new Date(wallClock))
    RETURN new Date(wallClock - timeZoneOffsetMs(new Date(firstGuess)))

FUNCTION challengeEndsAt(endDate):
    RETURN midnightInAppZone(endDate, 1)

FUNCTION loggingClosesAt(endDate):
    RETURN midnightInAppZone(endDate, 1 + 14)   // 14-day grace period

FUNCTION loggingBlockedReason(challenge, now):
    IF challenge.id == "global": RETURN null
    IF challenge.status == ARCHIVED: RETURN "This challenge has been archived."
    IF challenge.endDate != null AND now >= loggingClosesAt(challenge.endDate):
        RETURN "The 2-week grace period for logging actions to this challenge has ended."
    RETURN null
```

### 5.2 One-Way Catalog `pinInheritedValues` Transaction (`app/actions/admin-actions.ts`)

Before updating `ActionCatalog.points` or `ActionCatalog.title`, `updateGlobalAction()` and `contributeActionToGlobalCatalog()` run inside `db.$transaction` to materialize ("pin") the old catalog values onto any `ChallengeAction` row whose override is still `null` (or empty string for title):

```text
FUNCTION pinInheritedValues(tx, catalogItem, nextValues):
    IF nextValues.points != undefined AND nextValues.points != catalogItem.points:
        tx.challengeAction.updateMany(
            WHERE actionCatalogId == catalogItem.id AND pointsOverride IS NULL,
            SET pointsOverride = catalogItem.points
        )
    IF nextValues.title != undefined AND nextValues.title != catalogItem.title:
        tx.challengeAction.updateMany(
            WHERE actionCatalogId == catalogItem.id AND (titleOverride IS NULL OR titleOverride == ""),
            SET titleOverride = catalogItem.title
        )
```

### 5.3 Dense Leaderboard Ranking (`app/api/leaderboard/route.ts`)

Team and individual leaderboards sort descending by score (`totalPoints` or metric `value`) with case-insensitive `localeCompare(..., { sensitivity: "base" })` tie-breaking, then assign 1-based dense ranks (ties share `currentRank`, next distinct score increments by `1`):

```text
FUNCTION addDenseRanks(sortedItems):
    previousValue = null
    currentRank = 0
    FOR item IN sortedItems:
        IF previousValue == null OR item.value != previousValue:
            currentRank = currentRank + 1
            previousValue = item.value
        EMIT { rank: currentRank, ...item }
```

### 5.4 OWASP-Safe RFC-4180 CSV Escaping (`app/api/export/csv/route.ts`)

`escapeCsvCell(value)` prevents CSV formula injection (`CWE-1236`) in Microsoft Excel and Google Sheets while preserving bare numeric cells and UTF-8 encoding:

```text
PATTERN = /^(?:[\t\r]|\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20])/

FUNCTION escapeCsvCell(value):
    IF value == null OR value == undefined: RETURN ""
    IF typeof value != "string": RETURN String(value)
    safeText = MATCHES(value, PATTERN) ? "'" + value : value
    RETURN '"' + safeText.replaceAll('"', '""') + '"'

// Output stream: "\uFEFF" + header + rows.map(r => r + "\r\n").join("")
```

### 5.5 Serializable 10-Second Duplicate Guard (`app/api/actions/route.ts`)

`POST /api/actions` wraps a duplicate lookup (`createdAt >= now - 10_000` matching user, challenge, category, actionType, points, note, imageUrl) and `tx.action.create` inside `Prisma.TransactionIsolationLevel.Serializable`. Both explicit `DUPLICATE_ACTION_SUBMISSION` errors and Prisma serialization conflict codes (`P2034`) map cleanly to `HTTP 409`.

---

## 6. API & Server Action Contract Reference

### 6.1 REST API Endpoints (`app/api/`)

| Endpoint | Methods | Auth / Guard | Query / Body Parameters & Behavior |
|---|---|---|---|
| `/api/actions` | `GET`, `POST` | Clerk `auth()` | `GET`: `filter` (`popular`, `global`, `recent`, or personal), `challengeId`, `category`, `limit` (1–50). `POST`: logs action, enforces enrollment (403), deactivation (403), grace period (403), 10s dedupe (409), updates streak. |
| `/api/actions/catalog` | `GET` | Clerk `auth()` | `challengeId`, `actionType`. Returns `ChallengeAction` items with overrides; falls back to `ActionCatalog (isGlobal: true)` if none configured. |
| `/api/challenge/leave` | `DELETE` | Clerk `auth()` | Body `{ challengeId }`. Blocks `"global"` (400) and deactivated participants (403); deletes `TeamMember` and `UserChallenge` in `$transaction`. |
| `/api/export/csv` | `GET` | `requireAdmin` (401/403) | `challengeId`, `category`, `startDate`, `endDate`. Omits `imageUrl`; returns RFC-4180 UTF-8 BOM CSV attachment. |
| `/api/leaderboard` | `GET` | Public DB read | `type` (`streak`, `diverse`, `rising`, `champs`, or default team), `challengeId`, `category`. Returns 1-based dense-ranked JSON. |
| `/api/me` | `GET` | Clerk `auth()` | `challengeId`, `category`. Returns `{ streak, lastActionDate, teamId, globalPoints, globalActionCount }`. |
| `/api/onboarding` | `GET`, `POST` | Clerk `auth()` | `GET`: departments + `assignedDepartmentId`. `POST`: saves past actions + sets `onboarded: true` (preserves pre-assigned dept). |
| `/api/stats` | `GET` | Clerk `auth()` | `range` (`week`, `month`, `alltime`), `challengeId`, `category`. Returns `{ label, you, average }[]`. |
| `/api/team/create` | `POST` | `isCurrentUserAdmin` (403) | Body `{ name, challengeId }`. Creates team, auto-joins creator, writes `ActivityLog`. |
| `/api/team/join` | `POST` | Clerk `auth()` | Body `{ teamId }`. Verifies challenge membership, 1-team-per-challenge limit, and `!isDeactivatedInChallenge` (403). |
| `/api/team/leave` | `DELETE` | Clerk `auth()` | Body `{ teamId }`. Blocks deactivated participants (403); deletes `TeamMember`. |
| `/api/team/list` | `GET` | Public DB read | `challengeId`. Returns teams and member summaries for the challenge. |
| `/api/team/request` | `GET`, `POST` | Clerk `auth()` | `GET`: `challengeId`, `scope=all` (admin). `POST`: `{ challengeId, name, message }` via `createTeamRequest`. |
| `/api/team/request/[requestId]` | `PATCH` | `isCurrentUserAdmin` (403) | Body `{ status: "APPROVED" | "REJECTED" }`. Executes transactional review + `ActivityLog`. |

*Table 1: Complete REST API contract inventory (`14` route handlers).*

### 6.2 Next.js Server Actions (`app/actions/`)

| Module | Exported Server Actions | Guard & Primary Side Effects |
|---|---|---|
| `admin-actions.ts` | `getGlobalActions`, `createGlobalAction`, `updateGlobalAction`, `deleteGlobalAction`, `getChallengeDetailForActions`, `getChallengeActions`, `addActionToChallenge`, `updateChallengeAction`, `contributeActionToGlobalCatalog`, `removeActionFromChallenge` | `requireAdmin()` for reads/edits + one-way `pinInheritedValues` transaction; `requireSuperAdmin()` for `deleteGlobalAction` & `removeActionFromChallenge`. |
| `admin-challenges.ts` | `getAdminChallenges`, `getAdminChallengeById`, `getAdminChallengeForEdit`, `getDepartmentOptions`, `getChallengeFormOptions`, `createAdminChallenge`, `updateChallengeStatus`, `updateAdminChallenge`, `deleteChallenge`, `setChallengeParticipantActive` | `requireAdmin()` / `requireAdminActor()` + Zod validation + `America/Chicago` checks + `ActivityLog`; `requireSuperAdmin()` for `deleteChallenge`. |
| `admin-dashboard.ts` | `getAdminDashboardTelemetry` | `requireAdmin()`; 10 parallel Prisma queries omitting `imageUrl`. |
| `admin-groups.ts` | `getAdminDepartments`, `getAdminDepartment`, `getPendingTeamRequests`, `reviewTeamRequest`, `createDepartment`, `updateDepartment`, `getDepartmentCandidates`, `setDepartmentMember`, `deleteDepartment`, `deleteTeam` | `requireAdmin()` + `ActivityLog`; `requireSuperAdmin()` for `deleteDepartment` & `deleteTeam`. |
| `admin-reports.ts` | `getReportChallenges`, `getLiveData` | `requireAdmin()`; `groupBy` + `findMany` omitting `imageUrl`. |
| `admin-session.ts` | `getViewerIsSuperAdmin` | Returns `isCurrentUserSuperAdmin()` boolean for client UI visibility only. |
| `admin-templates.ts` | `getAdminTemplates`, `getAdminTemplateById`, `createAdminTemplate`, `updateAdminTemplate`, `deleteAdminTemplate` | `requireAdmin()`; `requireSuperAdmin()` for `deleteAdminTemplate`. |
| `admin-users.ts` | `getAdminUsers`, `getAdminUserDetail`, `updateUserRole`, `deleteUserPermanent`, `createAdminUserInvitations`, `getDepartmentOptions` | Clerk `updateUserMetadata` first; `requireSuperAdmin()` for demotions, SuperAdmin grants, and `deleteUserPermanent`. |
| `challenge.ts` | `createChallenge`, `joinChallenge`, `getUserChallenges` | `joinChallenge` checks `isJoinable`; `getUserChallenges` filters via `isVisibleToParticipant`. |
| `join.ts` | `requestJoinInvitation` | Public action; enforces `JOIN_ALLOWED_EMAIL_DOMAINS`, invites single email via Clerk, pre-creates `INVITED` user + `UserChallenge`. |

*Table 2: Complete Server Action contract inventory (`10` modules).*

---

## 7. Deployment, Ownership Transfer & Operations Runbook

### 7.1 Provisioning & Transfer Checklist for Next Semester's Team

1. **GitHub & Vercel Setup:**
   - Fork or grant collaborator access to the repository and import into a Vercel project owned by the team or MPCA organization.
   - Ensure the build command uses `npm run build` (`postinstall` automatically runs `prisma generate`).
2. **Neon PostgreSQL Provisioning:**
   - Create a Neon project (free tier, PostgreSQL 16+) and copy the pooled TLS `DATABASE_URL`.
   - Push the schema and run the idempotent seed script:
     ```bash
     npx prisma db push
     npm run db:seed
     ```
3. **Clerk Auth Configuration:**
   - Create a Clerk application, enable Email + desired OAuth providers, and configure sign-in/sign-up redirect URLs (`/sign-in`, `/sign-up`, `/dashboard`).
   - Add `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` to Vercel Environment Variables (Preview & Production) and `.env.local`.
4. **SuperAdmin & Domain Allow-List Configuration:**
   - Set `SUPERADMIN_EMAILS` in Vercel to comma-separated verified email addresses of MPCA directors and team leads (e.g., `kristin.mroz@mpca.mn.gov`).
   - Optionally set `JOIN_ALLOWED_EMAIL_DOMAINS` (e.g., `state.mn.us,stpaul.gov`) when restricting `/join` self-service invitations to municipal domains.
5. **Existing User Role Sync:**
   - Run `node scripts/sync-clerk-roles.js` (dry run) and `node scripts/sync-clerk-roles.js --apply` whenever reconciling Clerk `publicMetadata.role` with Neon `User.role`.

### 7.2 Redirect & Compatibility Rules (`next.config.ts` & `middleware.ts`)

- `middleware.ts` leaves `/`, `/sign-in(.*)`, `/sign-up(.*)`, and `/join` public; all other routes invoke `await auth.protect()`.
- `next.config.ts` permanently redirects `/admin/admin/:path*` -> `/admin/:path*` (preserving legacy bookmarks) and temporarily redirects `/superadmin/:path*` -> `/admin/:path*`.

---

## 8. References (IEEE Format)

[1] Vercel Inc., *Next.js 15 App Router & Server Actions Documentation*, 2025. [Online]. Available: https://nextjs.org/docs

[2] Prisma Data Inc., *Prisma ORM Documentation: Schema, Transactions & Omit API*, 2025. [Online]. Available: https://www.prisma.io/docs

[3] Clerk Inc., *Clerk Auth Next.js SDK & Backend Invitations API*, 2025. [Online]. Available: https://clerk.com/docs

[4] Neon Inc., *Neon Serverless PostgreSQL Architecture*, 2025. [Online]. Available: https://neon.tech/docs

[5] OWASP Foundation, *CSV Injection Prevention Cheat Sheet*, 2024. [Online]. Available: https://owasp.org/www-community/attacks/CSV_Injection

[6] Y. Shafranovich, *Common Format and MIME Type for Comma-Separated Values (CSV) Files*, IETF RFC 4180, Oct. 2005.
