import type { ChallengeStatus } from "@prisma/client";
import { APP_TIME_ZONE, GLOBAL_CHALLENGE_ID } from "@/lib/constants";

// Challenge lifecycle rules for participants (issue #54, stakeholder decision Nov 5 2026):
// - Participants can log actions for 14 days after a challenge's end date.
// - Archived challenges accept no new actions.
// - Completed/archived challenges are hidden from the participant's challenge switcher.

export const GRACE_PERIOD_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

type LifecycleChallenge = {
  id: string;
  status: ChallengeStatus;
  endDate: Date | null;
};

// APP_TIME_ZONE's offset from UTC at this moment, in ms (changes with daylight saving)
function timeZoneOffsetMs(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  const wallClockAsUTC = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
  return wallClockAsUTC - Math.floor(date.getTime() / 1000) * 1000;
}

// Midnight in APP_TIME_ZONE, `days` after a stored date. Offset is checked twice in case daylight saving changes in between.
function midnightInAppZone(date: Date, days: number): Date {
  const wallClock = date.getTime() + days * DAY_MS;
  const firstGuess = wallClock - timeZoneOffsetMs(new Date(wallClock));
  return new Date(wallClock - timeZoneOffsetMs(new Date(firstGuess)));
}

// Runs until midnight (app timezone) after the last day. endDate is stored as UTC midnight of that date.
export function challengeEndsAt(endDate: Date): Date {
  return midnightInAppZone(endDate, 1);
}

// Logging stays open for the whole last day plus 14 more full days
export function loggingClosesAt(endDate: Date): Date {
  return midnightInAppZone(endDate, 1 + GRACE_PERIOD_DAYS);
}

// Returns why logging is blocked for this challenge, or null if participants can log to it.
// The global challenge has no dates and is always open.
export function loggingBlockedReason(challenge: LifecycleChallenge, now = new Date()): string | null {
  if (challenge.id === GLOBAL_CHALLENGE_ID) return null;
  if (challenge.status === "ARCHIVED") return "This challenge has been archived.";
  if (challenge.endDate && now >= loggingClosesAt(challenge.endDate)) {
    return "The 2-week grace period for logging actions to this challenge has ended.";
  }
  return null;
}

// Whether a challenge appears in the participant's challenge switcher: only Active/Upcoming ones
// that still accept actions. Statuses aren't updated automatically as dates pass, so the date check
// keeps finished challenges that are still marked Active from lingering in the switcher.
export function isVisibleToParticipant(challenge: LifecycleChallenge, now = new Date()): boolean {
  if (challenge.id === GLOBAL_CHALLENGE_ID) return true;
  if (challenge.status !== "ACTIVE" && challenge.status !== "UPCOMING") return false;
  return loggingBlockedReason(challenge, now) === null;
}

// Whether new participants can still join: not Completed/Archived, and not past the whole last day
export function isJoinable(challenge: LifecycleChallenge, now = new Date()): boolean {
  if (challenge.id === GLOBAL_CHALLENGE_ID) return false;
  if (challenge.status === "COMPLETED" || challenge.status === "ARCHIVED") return false;
  return !challenge.endDate || now < challengeEndsAt(challenge.endDate);
}
