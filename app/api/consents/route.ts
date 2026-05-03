import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

type ConsentStats = {
  totalConsentsThisMonth: number;
  acceptanceRate: number;
  mostConsentedPage: string;
  withdrawalsThisMonth: number;
};

type ConsentItem = {
  id: string;
  timestamp: string;
  visitorId: string;
  pageUrl: string;
  consentGiven: boolean;
  consentTypes: {
    essential?: boolean;
    analytics?: boolean;
    marketing?: boolean;
  } | null;
  ipAddress?: string;
};

type ConsentsResponse = {
  items?: ConsentItem[];
  stats?: ConsentStats;
  pagination?: {
    page: number;
    pageSize: number;
    totalPages: number;
    totalItems: number;
  };
  error?: string;
};

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, { status });
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();

    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page")) || 1);
    const pageSize = Math.min(50, Number(request.nextUrl.searchParams.get("pageSize")) || 50);
    const filter = request.nextUrl.searchParams.get("filter") || "all";
    const q = request.nextUrl.searchParams.get("q")?.trim();
    const startDate = request.nextUrl.searchParams.get("startDate");
    const endDate = request.nextUrl.searchParams.get("endDate");

    const whereClause: Record<string, unknown> = {
      scriptKey: user.scriptKey,
    };

    if (filter === "accepted") {
      whereClause.consentGiven = true;
      whereClause.isWithdrawn = false;
    } else if (filter === "rejected") {
      whereClause.consentGiven = false;
    } else if (filter === "withdrawn") {
      whereClause.isWithdrawn = true;
    }

    if (q) {
      whereClause.OR = [
        { visitorId: { contains: q, mode: "insensitive" } },
        { pageUrl: { contains: q, mode: "insensitive" } },
      ];
    }

    if (startDate || endDate) {
      whereClause.timestamp = {};
      if (startDate) {
        (whereClause.timestamp as Record<string, unknown>).gte = new Date(startDate);
      }
      if (endDate) {
        (whereClause.timestamp as Record<string, unknown>).lte = new Date(endDate);
      }
    }

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const [items, total, thisMonth, acceptedCount, topPageResult, withdrawalsThisMonth] = await Promise.all([
      prisma.consentLog.findMany({
        where: whereClause,
        orderBy: { timestamp: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          timestamp: true,
          visitorId: true,
          pageUrl: true,
          consentGiven: true,
          consentTypes: true,
          ipAddress: true,
        },
      }),
      prisma.consentLog.count({ where: whereClause }),
      prisma.consentLog.count({
        where: {
          scriptKey: user.scriptKey,
          timestamp: { gte: monthStart, lte: monthEnd },
        },
      }),
      prisma.consentLog.count({
        where: {
          scriptKey: user.scriptKey,
          consentGiven: true,
          isWithdrawn: false,
          timestamp: { gte: monthStart, lte: monthEnd },
        },
      }),
      prisma.consentLog.groupBy({
        by: ["pageUrl"],
        where: {
          scriptKey: user.scriptKey,
          timestamp: { gte: monthStart, lte: monthEnd },
        },
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 1,
      }),
      prisma.consentLog.count({
        where: {
          scriptKey: user.scriptKey,
          isWithdrawn: true,
          timestamp: { gte: monthStart, lte: monthEnd },
        },
      }),
    ]);

    const totalPages = Math.ceil(total / pageSize);
    const acceptanceRate = thisMonth > 0 ? (acceptedCount / thisMonth) * 100 : 0;
    const mostConsentedPage = topPageResult[0]?.pageUrl || "-";

    return jsonResponse(
      {
        items: items as ConsentItem[],
        stats: {
          totalConsentsThisMonth: thisMonth,
          acceptanceRate: Math.round(acceptanceRate),
          mostConsentedPage,
          withdrawalsThisMonth,
        } as ConsentStats,
        pagination: {
          page,
          pageSize,
          totalPages,
          totalItems: total,
        },
      } as ConsentsResponse,
      200,
    );
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return jsonResponse({ error: "Internal server error" }, 500);
  }
}
