# Participant Console QA Audit (Issue #80)

Known issues and defect catalog for the GreenStep participant console.
Covers sub-issues #81, #83, #84, #85, #86, #87, #88, #89 and #90.
This document records findings only. No application code was changed.

## 1. Executive QA Summary

| Item | Detail |
| :--- | :--- |
| Test date | November 29, 2026 |
| Build | `main` at `7f8ea06` (after PR #102) |
| Environment | `npm run dev` on `localhost:3000`, shared Neon dev database |
| Browser | Chrome (desktop 1512 px; mobile 375 px and 414 px frames) |
| Account | One participant account that also has SuperAdmin rights |
| Method | Manual browser testing, direct API calls, and code review |

**Results:** 13 scenarios passed, 20 defects logged
(1 Critical, 6 Major, 9 Minor, 4 Cosmetic). Some items are marked
"code review". Those were confirmed by reading the code and were not
executed, because running them would write bad data to the shared database.

### Scenarios that passed

1. Invalid code shows "Invalid challenge code".
2. Completed (`EM-S24`) and archived (`Y1549Q`) codes show
   "This challenge has ended".
3. A valid code typed in lowercase (`zkyn25`) joins the challenge.
4. The challenge switcher hides completed, archived and past-grace
   challenges. A challenge that ended 11 days ago still shows (grace period).
5. `POST /api/actions` returns 403 for a past-grace challenge, an archived
   challenge, and a challenge the user has not joined. It accepts a
   challenge inside the 14-day grace period.
6. The note bonus is applied (+50 base became +60 with a note).
7. Triple-clicking "Log This Action" sends exactly one POST. The server also
   rejects duplicates inside a 10-second window.
8. Streak stays the same on a second action on the same day (code review)
   and became 1 after the first action.
9. Leaving a challenge (success path) switches to All Activity, removes the
   challenge from the switcher and hides the Teams tab.
10. Dense ranking: tied entries share a rank (5, 5, 5) on team and streak
    leaderboards, and the UI groups ties under one rank label.
11. Joining a team, leaving a team, and the Leave Team confirmation work.
12. A submitted team request shows a "Pending request" badge and appears in
    "My Team Requests".
13. Dashboard, leaderboard, activity chart and log-action pages have no
    horizontal overflow at 375 px and 414 px.

### Not tested (needs follow-up)

- Brand-new employee through the evergreen `/join` link. This needs a new
  sign-up. A signed-in user who opens `/join` is sent to `/dashboard`.
- Photo uploads from 1 MB to 10 MB and the request latency they cause.
- Spam-clicking submit on a throttled (slow) network.
- The deactivated-participant error inside the Leave Challenge modal.
  This needs an account that an admin has deactivated in a challenge.

## 2. Defect Log

Severity scale: **Critical** (data integrity or security), **Major**
(feature does not meet its issue's acceptance criteria), **Minor**
(wrong or confusing behavior with a workaround), **Cosmetic** (visual only).

### DEF-PART-01: Server trusts client-supplied points (Critical)

- **Component:** `POST /api/actions` (`app/api/actions/route.ts`)
- **Issue:** #84, #87
- **Found by:** code review
- **Impact:** Any signed-in participant can award themselves any number of
  points. Any non-empty `imageUrl` string also earns the +15 photo bonus.
- **Steps:** Send `POST /api/actions` with
  `{"category":"WATER","actionType":"x","points":9999,"challengeId":"<joined id>"}`.
- **Expected:** Points come from `ChallengeAction.pointsOverride` or
  `ActionCatalog.points` on the server.
- **Actual:** `totalPoints = (points ?? 0) + noteBonus + imageBonus`
  uses the request body value.

### DEF-PART-02: Actions outside the challenge's list are accepted (Major)

- **Component:** `POST /api/actions`
- **Issue:** #84
- **Impact:** Participants can log, and earn points for, actions the admin
  never configured for the challenge.
- **Steps:**
  1. Select "New Test Challenge Eyu 11/11" (only "Sort Recycling
     Correctly" is configured).
  2. Open Log Action, then the Recent tab, then "Biked to work".
  3. Submit.
- **Expected:** 403, because the action is not in the challenge's list.
- **Actual:** 200. The action was saved at +60 and the participant became
  #1 on that challenge's admin leaderboard.

### DEF-PART-03: Catalog falls back to the master catalog (Major)

- **Component:** `GET /api/actions/catalog`
  (`app/api/actions/catalog/route.ts`)
- **Issue:** #84
- **Steps:** Join "Challenge Test for demo 4" (`ZKYN25`, no configured
  actions) and open Log Action.
- **Expected:** An empty state, because the challenge has no actions.
- **Actual:** Every master catalog action is listed and can be logged.

### DEF-PART-04: Popular and Recent tabs are not scoped to the challenge (Major)

- **Component:** `app/(dashboard)/log-action/page.tsx`,
  `GET /api/actions?filter=popular|recent`
- **Issue:** #84
- **Steps:** Select "New Test Challenge Eyu 11/11", open Log Action, then
  the Popular and Recent tabs.
- **Expected:** Only the challenge's configured action, with its real points.
- **Actual:**
  - Recent lists about 10 actions from every challenge, all labeled "+15".
    The detail page then shows the real value (for example +50).
  - Popular is empty, because the global top 10 does not include the
    challenge's only action.

### DEF-PART-05: Joining a challenge gives no feedback and no switch (Major)

- **Component:** `handleJoinChallenge` in
  `app/(dashboard)/dashboard/DashboardClient.tsx`
- **Issue:** #81
- **Steps:** While on "All Activity", click "+ Join Challenge", enter
  `ZKYN25`, then Join Now.
- **Expected:** The dashboard switches to the new challenge and a
  confirmation shows its name, dates and status.
- **Actual:** The modal closes with no message. The switcher stays on
  "All Activity". The return value of `joinChallenge` is ignored.

### DEF-PART-06: Leave error shows outside the modal (Major)

- **Component:** `handleLeaveChallenge` in `DashboardClient.tsx`
- **Issue:** #85
- **Steps:**
  1. Select a joined challenge and open "Leave Challenge".
  2. Leave the same challenge in another tab, or let the request fail.
  3. Click "Leave Challenge" in the modal.
- **Expected:** The error shows inside the modal above the buttons.
- **Actual:** The modal closes. "You are not a member of this challenge."
  shows in a banner at the top of the page. The challenge the user is no
  longer in stays selected in the switcher.

### DEF-PART-07: Old leave error stays after rejoining (Minor)

- **Component:** `DashboardClient.tsx` (`leaveChallengeError`)
- **Issue:** #85
- **Steps:** Reproduce DEF-PART-06, then rejoin the same challenge.
- **Expected:** The banner clears.
- **Actual:** "You are not a member of this challenge." stays on screen
  while the user is a member again.

### DEF-PART-08: Community Feed empty after leaving (Minor)

- **Component:** `handleLeaveChallenge` in `DashboardClient.tsx`
- **Issue:** #85
- **Steps:** Leave a challenge successfully.
- **Expected:** All Activity shows the global Community Feed.
- **Actual:** "No one has logged actions yet." until the page is refreshed.
  The feed is re-fetched before the active challenge state updates.

### DEF-PART-09: Onboarding can be repeated to add points (Major)

- **Component:** `/onboarding`, `POST /api/onboarding`
  (`app/api/onboarding/route.ts`)
- **Issue:** #86
- **Found by:** code review and browser (page opens for an onboarded user)
- **Impact:** An onboarded user can open `/onboarding` again and submit it
  again. Each run saves the selected "past actions" again. The points come
  from the request body, and the actions are tagged to the user's newest
  challenge without lifecycle or action-list checks.
- **Expected:** `/onboarding` redirects onboarded users. The API refuses a
  second run and sets points on the server.
- **Actual:** The wizard loads at Step 1 for an already onboarded user.

### DEF-PART-10: Onboarding name is not validated or saved (Minor)

- **Component:** `app/(dashboard)/onboarding/page.tsx`
- **Issue:** #86
- **Steps:** Open `/onboarding` and click Continue with an empty name and
  no department.
- **Expected:** A validation message, and the name is saved at the end.
- **Actual:** Step 2 opens. The name field is never sent to the API, so
  "profile name persistence" does not exist. The field is not pre-filled
  with the current name.

### DEF-PART-11: No locked state for a closed challenge (Minor)

- **Component:** `app/(dashboard)/log-action/page.tsx` and
  `log-action/[actionType]/page.tsx`
- **Issue:** #88
- **Steps:** Set `localStorage.activeChallengeId` to a past-grace challenge
  (for example "Earth Month 2026"), then open `/log-action`.
  Also try `/log-action?challengeId=<id>`.
- **Expected:** A clear locked state with the date logging closed.
- **Actual:** A green "Challenge: Earth Month 2026" pill and a full action
  list. The error ("The 2-week grace period ... has ended.") appears only
  after submitting. The `challengeId` query parameter is ignored; only
  `localStorage` is read. There is no grace-period countdown anywhere.

### DEF-PART-12: Team features ignore `isTeamBased` (Minor)

- **Component:** `DashboardClient.tsx`, `app/api/team/*`
- **Issue:** #89
- **Steps:** Select "A Challenge For Team Request Testing"
  (`isTeamBased = false`).
- **Expected:** No Teams tab, and team APIs refuse the request.
- **Actual:** The Teams tab shows. Team join and team requests work.
  `isTeamBased` is not read anywhere in the dashboard or team routes.

### DEF-PART-13: Team request form and stale error (Minor)

- **Component:** Teams tab in `DashboardClient.tsx`
- **Issue:** #89
- **Steps:** While on a team, submit a team request, then leave the team.
- **Expected:** The form is hidden or disabled while on a team, and the
  error clears after leaving.
- **Actual:** The form is usable while on a team. "You already belong to a
  team in this challenge" appears only after submitting, and stays after the
  user leaves the team.

### DEF-PART-14: Streak day uses server time zone (Minor)

- **Component:** `POST /api/actions` streak block
- **Issue:** #87
- **Found by:** code review
- **Impact:** `setHours(0, 0, 0, 0)` uses the server's local time, not
  `APP_TIME_ZONE`. On a UTC host, a new streak day starts at 6 PM Central.
  Two actions on the same Central day can count as two days, or a
  consecutive day can reset the streak.

### DEF-PART-15: Photos stored as base64 in the database (Minor)

- **Component:** `log-action/[actionType]/page.tsx`, `Action.imageUrl`
- **Issue:** #87
- **Found by:** code review
- **Impact:** Images up to 10 MB are read with `readAsDataURL` and sent in
  JSON (about 13 MB as text). The server does not check size or type before
  saving to the database. This makes requests slow and the database large.

### DEF-PART-16: Challenge code has low contrast (Cosmetic)

- **Component:** `app/admin/challenges/page.tsx` (line 138),
  `app/admin/challenges/[id]/page.tsx` (line 147)
- **Issue:** #83
- **Actual:** `text-slate-500` (rgb 100, 116, 139) on white, 14 px regular.
  About 4.8:1 contrast. Passes AA but fails the 7:1 AAA target in #83.

### DEF-PART-17: Join Challenge code field is hard to read (Cosmetic)

- **Component:** Join Challenge modal in `DashboardClient.tsx`
- **Actual:** Typed code text is very light gray. The input does not get
  focus when the modal opens.

### DEF-PART-18: "Rising Star" badge with 0 points (Cosmetic)

- **Component:** Badges in `DashboardClient.tsx`
- **Steps:** Join a new challenge with no participants and select it.
- **Actual:** "Rising Star, Top 10 this month" shows as earned with
  0 points and 0 actions.

### DEF-PART-19: Ended challenges still marked Active (Minor)

- **Component:** Challenge status (admin list)
- **Actual:** "Earth Month 2026" ended November 14 but shows "Active".
  Statuses do not update as dates pass. The participant switcher works
  around this with date checks, but admin views and reports do not.

### DEF-PART-20: Mobile navigation inconsistencies (Cosmetic)

- **Component:** Mobile bottom navigation
- **Issue:** #89
- **Actual:** The dashboard labels tabs "Board" and "Activity". The
  log-action page labels them "Ranks" and "Stats", and "Stats" opens the
  dashboard home tab. Rank numbers from #4 down are very light gray.

## 3. Test Data Left in the Dev Database

- One action, "Biked to work" (+60, note "QA test entry for issue 80
  audit"), by Uyen Thy in "New Test Challenge Eyu 11/11" (DEF-PART-02).
- One pending team request, "QA Audit Team", in "A Challenge For Team
  Request Testing".
- Challenge memberships created during testing were removed.

## 4. Architectural Recommendations for Future Sprints

1. **Compute points on the server.** Look up points from
   `ChallengeAction.pointsOverride ?? ActionCatalog.points` in
   `POST /api/actions` and `POST /api/onboarding`. Reject action types that
   are not in the challenge's list. Fixes DEF-PART-01, 02 and 09.
2. **Scope every action list to the active challenge.** Pass `challengeId`
   to the popular and recent queries, and remove the master catalog
   fallback when a challenge is selected. Fixes DEF-PART-03 and 04.
3. **Move photos to object storage.** Upload to presigned S3 or Vercel Blob
   URLs and save only the URL. Validate size and content type on the
   server. Fixes DEF-PART-15.
4. **Keep the submit guard.** The client already sends one request per
   click burst and the server has a 10-second duplicate window. Add a
   client-side idempotency key so a retry on a slow network cannot double
   submit.
5. **Split `DashboardClient.tsx`.** At about 2,165 lines it holds the
   join, leave, teams, leaderboard and chart logic. Separate components per
   tab, with one hook for the active challenge, would fix the stale state in
   DEF-PART-05 to 08 and 13.
6. **Use one time-zone helper.** Reuse `lib/challenge-logging.ts`
   (`APP_TIME_ZONE`) for streaks. Fixes DEF-PART-14.
7. **Update challenge statuses automatically.** Use a scheduled job or
   derive status from dates. Fixes DEF-PART-19.
