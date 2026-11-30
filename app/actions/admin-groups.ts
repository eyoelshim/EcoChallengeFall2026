"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { requireAdmin, requireSuperAdmin } from "@/lib/authz";
import { reviewTeamRequest as reviewTeamRequestRecord } from "@/lib/team-requests";

export interface DepartmentListItem {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  activeChallenge: string | null;
  membersCount: number;
  challengesCount: number;
  totalPoints: number;
  _count: {
    users: number;
    challenges: number;
  };
}

export interface DepartmentMemberItem {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  streak: number;
  actionsLogged: number;
}

export interface DepartmentDetailItem {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  activeChallenge: string | null;
  membersCount: number;
  challengesCount: number;
  totalPoints: number;
  challenges: Array<{ id: string; name: string; status: string }>;
  users: DepartmentMemberItem[];
  _count: {
    users: number;
    challenges: number;
  };
}

export interface TeamRequestItem {
  id: string;
  name: string;
  message: string | null;
  status: string;
  createdAt: Date | string;
  challengeId: string;
  challenge: {
    id: string;
    name: string;
  };
  requestedBy: {
    id: string;
    name: string | null;
    email: string | null;
  };
}

type CreateDepartmentInput = {
  name: string;
  description?: string | null;
};

type ReviewTeamRequestInput = {
  requestId: string;
  action: "APPROVE" | "REJECT";
};

/**
 * Fetch all departments with user and challenge counts, active challenge name,
 * and aggregated points earned by members.
 */
export async function getAdminDepartments(): Promise<DepartmentListItem[]> {
  await requireAdmin();

  try {
    const departments = await db.department.findMany({
      include: {
        users: { select: { id: true } },
        challenges: {
          where: { status: "ACTIVE" },
          select: { id: true, name: true },
          take: 1,
        },
        _count: {
          select: { users: true, challenges: true },
        },
      },
      orderBy: { name: "asc" },
    });

    // Calculate total points for all users grouped by user ID
    const pointSums = await db.action.groupBy({
      by: ["userId"],
      _sum: { points: true },
    });
    const pointsByUser = new Map(pointSums.map((p) => [p.userId, p._sum.points ?? 0]));

    return departments.map((dept) => {
      const totalPoints = dept.users.reduce(
        (sum, u) => sum + (pointsByUser.get(u.id) ?? 0),
        0
      );
      return {
        id: dept.id,
        name: dept.name,
        description: dept.description,
        createdAt: dept.createdAt,
        activeChallenge: dept.challenges[0]?.name ?? null,
        membersCount: dept._count.users,
        challengesCount: dept._count.challenges,
        totalPoints,
        _count: dept._count,
      };
    });
  } catch (error) {
    console.error("Error in getAdminDepartments:", error);
    return [];
  }
}

/**
 * Fetch single department detail with full roster, direct profile links, and live metrics.
 */
export async function getAdminDepartment(id: string): Promise<DepartmentDetailItem | null> {
  await requireAdmin();

  try {
    const department = await db.department.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            streak: true,
            _count: { select: { actions: true } },
          },
          orderBy: { name: "asc" },
        },
        challenges: {
          select: { id: true, name: true, status: true },
          orderBy: { startDate: "desc" },
        },
        _count: {
          select: { users: true, challenges: true },
        },
      },
    });

    if (!department) return null;

    const userIds = department.users.map((u) => u.id);
    const pointSum =
      userIds.length > 0
        ? await db.action.aggregate({
            where: { userId: { in: userIds } },
            _sum: { points: true },
          })
        : { _sum: { points: 0 } };

    const activeChallenge =
      department.challenges.find((c) => c.status === "ACTIVE")?.name ?? null;

    return {
      id: department.id,
      name: department.name,
      description: department.description,
      createdAt: department.createdAt,
      activeChallenge,
      membersCount: department._count.users,
      challengesCount: department._count.challenges,
      totalPoints: pointSum._sum.points ?? 0,
      challenges: department.challenges,
      users: department.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        streak: u.streak,
        actionsLogged: u._count.actions,
      })),
      _count: department._count,
    };
  } catch (error) {
    console.error("Error in getAdminDepartment:", error);
    return null;
  }
}

/**
 * Fetch all pending team creation requests.
 */
export async function getPendingTeamRequests(): Promise<TeamRequestItem[]> {
  await requireAdmin();

  try {
    const requests = await db.teamRequest.findMany({
      where: { status: "PENDING" },
      include: {
        requestedBy: { select: { id: true, name: true, email: true } },
        challenge: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return requests.map((req) => ({
      id: req.id,
      name: req.name,
      message: req.message,
      status: req.status,
      createdAt: req.createdAt,
      challengeId: req.challengeId,
      challenge: req.challenge,
      requestedBy: req.requestedBy,
    }));
  } catch (error) {
    console.error("Error in getPendingTeamRequests:", error);
    return [];
  }
}

// Singular alias for backwards compatibility
export const getPendingTeamRequest = getPendingTeamRequests;

/**
 * Approve or reject a pending team request from the admin console.
 *
 * @returns An empty object on success, or `{ error }` with a client-safe message.
 *
 * Intent: The reviewer always comes from the signed-in session, never from the client, and
 * the shared lib/team-requests logic (also used by the PATCH API) writes the audit log.
 */
export async function reviewTeamRequest({
  requestId,
  action,
}: ReviewTeamRequestInput): Promise<MutationResult> {
  const admin = await requireAdmin();
  return toResult(async () => {
    await reviewTeamRequestRecord({
      requestId,
      reviewerClerkId: admin.id,
      status: action === "APPROVE" ? "APPROVED" : "REJECTED",
    });
    revalidatePath("/admin/groups");
  });
}

/**
 * Create a new Department record in PostgreSQL.
 *
 * @returns The new department, or `{ error }` with a client-safe message (thrown messages are hidden in production).
 */
export async function createDepartment(
  input: CreateDepartmentInput
): Promise<{ department?: { id: string; name: string; description: string | null }; error?: string }> {
  await requireAdmin();
  try {
    const actor = await findActor();

    const trimmedName = input.name.trim();
    if (!trimmedName) throw new Error("Department name is required.");

    const existing = await db.department.findUnique({ where: { name: trimmedName } });
    if (existing) throw new Error(`A department with the name "${trimmedName}" already exists.`);

    const department = await db.department.create({
      data: { name: trimmedName, description: input.description?.trim() || null },
    });

    await db.activityLog.create({
      data: {
        userId: actor?.id,
        action: "Department Created",
        details: `Created department "${department.name}" by ${actor?.name ?? "Admin"}`,
      },
    });

    revalidatePath("/admin/groups");
    return { department };
  } catch (err) {
    console.error(err);
    return { error: err instanceof Error ? err.message : "Something went wrong" };
  }
}

/**
 * Renames a department or changes its description.
 *
 * @returns An empty object on success, or `{ error }` with a client-safe message.
 */
export async function updateDepartment(id: string, input: CreateDepartmentInput): Promise<MutationResult> {
  await requireAdmin();
  return toResult(async () => {
    const actor = await findActor();
    const name = input.name.trim();
    if (!name) throw new Error("Department name is required.");

    const department = await db.department.findUnique({ where: { id } });
    if (!department) throw new Error("Department not found");
    const clash = await db.department.findFirst({ where: { name, NOT: { id } }, select: { id: true } });
    if (clash) throw new Error(`A department with the name "${name}" already exists.`);

    await db.$transaction([
      db.department.update({ where: { id }, data: { name, description: input.description?.trim() || null } }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Department Updated",
          details: `Updated department "${department.name}"${department.name !== name ? ` → "${name}"` : ""} by ${actor?.name ?? "Admin"}`,
        },
      }),
    ]);

    revalidatePath("/admin/groups");
    revalidatePath(`/admin/groups/${id}`);
  });
}

/**
 * Users who are not in this department, for the "Add member" picker.
 */
export async function getDepartmentCandidates(id: string) {
  await requireAdmin();
  return db.user.findMany({
    where: { OR: [{ departmentId: null }, { departmentId: { not: id } }] },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}

/**
 * Adds a user to a department (moving them out of any other one) or removes them from it.
 *
 * @param departmentId Department to add to or remove from.
 * @param userId Database id of the user.
 * @param member True to add, false to remove.
 * @returns An empty object on success, or `{ error }` with a client-safe message.
 */
export async function setDepartmentMember(
  departmentId: string,
  userId: string,
  member: boolean
): Promise<MutationResult> {
  await requireAdmin();
  return toResult(async () => {
    const actor = await findActor();
    const [department, user] = await Promise.all([
      db.department.findUnique({ where: { id: departmentId }, select: { name: true } }),
      db.user.findUnique({ where: { id: userId }, select: { name: true, email: true, departmentId: true } }),
    ]);
    if (!department) throw new Error("Department not found");
    if (!user) throw new Error("User not found");
    if ((user.departmentId === departmentId) === member) return;

    await db.$transaction([
      db.user.update({ where: { id: userId }, data: { departmentId: member ? departmentId : null } }),
      db.activityLog.create({
        data: {
          userId,
          action: member ? "Added to Department" : "Removed from Department",
          details: `${user.name ?? user.email} ${member ? "added to" : "removed from"} "${department.name}" by ${actor?.name ?? "Admin"}`,
        },
      }),
    ]);

    revalidatePath("/admin/groups");
    revalidatePath(`/admin/groups/${departmentId}`);
    revalidatePath(`/admin/users/${userId}`);
  });
}

type MutationResult = { error?: string };

// Next.js hides thrown error messages from the client in production, so deletions return them instead
async function toResult(fn: () => Promise<void>): Promise<MutationResult> {
  try {
    await fn();
    return {};
  } catch (err) {
    console.error(err);
    return { error: err instanceof Error ? err.message : "Something went wrong" };
  }
}

async function findActor() {
  const { userId: clerkUserId } = await auth();
  return clerkUserId ? db.user.findUnique({ where: { clerkId: clerkUserId } }) : null;
}

/**
 * Permanently deletes a department (campus group).
 *
 * @param id Department id to delete.
 * @returns An empty object on success, or `{ error }` with a client-safe message.
 *
 * Intent: SuperAdmin-only structural deletion. Members and challenges are detached
 * (departmentId set to null) rather than deleted, so no user accounts or points are lost.
 */
export async function deleteDepartment(id: string): Promise<MutationResult> {
  return toResult(async () => {
    await requireSuperAdmin();
    const actor = await findActor();

    const department = await db.department.findUnique({ where: { id } });
    if (!department) throw new Error("Department not found");

    await db.$transaction([
      db.user.updateMany({ where: { departmentId: id }, data: { departmentId: null } }),
      db.challenge.updateMany({ where: { departmentId: id }, data: { departmentId: null } }),
      db.department.delete({ where: { id } }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Department Deleted",
          details: `Deleted department "${department.name}" by ${actor?.name ?? "SuperAdmin"}`,
        },
      }),
    ]);

    revalidatePath("/admin/groups");
  });
}

/**
 * Permanently deletes a challenge team.
 *
 * @param id Team id to delete.
 * @returns An empty object on success, or `{ error }` with a client-safe message.
 *
 * Intent: SuperAdmin-only structural deletion. Only memberships are removed; points are
 * logged per user, so members keep everything they earned in the challenge.
 */
export async function deleteTeam(id: string): Promise<MutationResult> {
  return toResult(async () => {
    await requireSuperAdmin();
    const actor = await findActor();

    const team = await db.team.findUnique({ where: { id } });
    if (!team) throw new Error("Team not found");

    await db.$transaction([
      db.teamMember.deleteMany({ where: { teamId: id } }),
      db.team.delete({ where: { id } }),
      db.activityLog.create({
        data: {
          userId: actor?.id,
          action: "Team Deleted",
          details: `Deleted team "${team.name}" by ${actor?.name ?? "SuperAdmin"}`,
        },
      }),
    ]);

    if (team.challengeId) revalidatePath(`/admin/challenges/${team.challengeId}`);
  });
}
