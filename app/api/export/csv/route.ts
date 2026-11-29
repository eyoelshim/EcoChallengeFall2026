import { auth } from "@clerk/nextjs/server";
import { ActionCategory, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { isCurrentUserAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";

/**
 * Characters that start a formula in Excel or Sheets, full-width forms
 * included, checked after any leading whitespace.
 */
const FORMULA_TRIGGER_PATTERN =
  /^(?:[\t\r]|\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20])/;

/**
 * Turns one value into an RFC 4180 CSV cell for the MPCA export.
 * Text is always quoted, so a locale that splits on ';' or tabs cannot
 * break it into extra cells, and text that could run as a formula gets
 * a leading quote (OWASP CSV injection guidance). Numbers stay bare.
 *
 * @param value - Raw cell value; null and undefined become empty
 * @returns Cell text ready to join with commas
 */
function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") return String(value);
  const safeText = FORMULA_TRIGGER_PATTERN.test(value)
    ? `'${value}`
    : value;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await isCurrentUserAdmin())) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const challengeId = searchParams.get("challengeId") ?? undefined;
    const category = searchParams.get("category") ?? undefined;
    const startDate = searchParams.get("startDate") ?? undefined;
    const endDate = searchParams.get("endDate") ?? undefined;

    const filters: Prisma.ActionWhereInput = {};

    if (challengeId && challengeId !== "All") {
      filters.challengeId = challengeId;
    }

    if (
      category &&
      category !== "All" &&
      Object.values(ActionCategory).includes(category as ActionCategory)
    ) {
      filters.category = category as ActionCategory;
    }

    if (startDate || endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (startDate) {
        dateFilter.gte = new Date(`${startDate}T00:00:00.000Z`);
      }
      if (endDate) {
        dateFilter.lte = new Date(`${endDate}T23:59:59.999Z`);
      }
      filters.date = dateFilter;
    }

    const actions = await db.action.findMany({
      where: filters,
      orderBy: { date: "desc" },
      // imageUrl holds inline base64 photos (MBs per row) and is never exported
      omit: { imageUrl: true },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            departmentName: true,
            department: {
              select: { name: true },
            },
          },
        },
        challenge: {
          select: {
            name: true,
          },
        },
      },
    });

    const header = "Date,User Name,Email,Department,Challenge,Category,Action,Points,Notes\r\n";
    const rows = actions.map((a) => {
      const department = a.user.department?.name || a.user.departmentName || "";
      return [
        escapeCsvCell(a.date ? new Date(a.date).toISOString() : new Date(a.createdAt).toISOString()),
        escapeCsvCell(a.user.name),
        escapeCsvCell(a.user.email),
        escapeCsvCell(department),
        escapeCsvCell(a.challenge?.name ?? ""),
        escapeCsvCell(a.category),
        escapeCsvCell(a.actionType),
        escapeCsvCell(a.points),
        escapeCsvCell(a.note ?? ""),
      ].join(",");
    });

    // BOM lets Excel read UTF-8 names correctly; RFC 4180 ends each
    // record, including the last, with CRLF
    const csvBody = rows.map((row) => `${row}\r\n`).join("");
    const csv = `\uFEFF${header}${csvBody}`;

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="mpca-participation-report-${timestamp}.csv"`,
      },
    });
  } catch (error) {
    console.error("Failed to export CSV:", error);
    return NextResponse.json({ error: "Failed to export data" }, { status: 500 });
  }
}
