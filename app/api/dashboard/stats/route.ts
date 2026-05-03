import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/auth";

type DashboardStatsResponse = {
  companyName?: string;
  plan?: string;
  hasConsentBannerInstalled?: boolean;
  hasPrivacyPolicyGenerated?: boolean;
  hasDsrPortalLinked?: boolean;
  hasBreachNotificationEmailConfigured?: boolean;
  unresolvedBreachesCount?: number;
  totalConsentsThisMonth?: number;
  pendingDsrsCount?: number;
  recentConsentActivity?: unknown[];
  pendingDsrsDueSoon?: unknown[];
  error?: string;
};

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, { status });
}

export async function GET() {
  try {
    const user = await getAuthenticatedUser();

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      consentCount,
      policyCount,
      unresolvedBreachesCount,
      consentsThisMonth,
      pendingDsrsCount,
      recentConsents,
      pendingDsrs,
    ] = await Promise.all([
      prisma.consentLog.count({ where: { scriptKey: user.scriptKey } }),
      prisma.privacyPolicy.count({ where: { companyId: user.id } }),
      prisma.breachLog.count({
        where: {
          companyId: user.id,
          notifiedAt: null,
        },
      }),
      prisma.consentLog.count({
        where: {
          scriptKey: user.scriptKey,
          timestamp: { gte: monthStart },
        },
      }),
      prisma.dataSubjectRequest.count({
        where: {
          companyId: user.id,
          status: "PENDING",
        },
      }),
      prisma.consentLog.findMany({
        where: { scriptKey: user.scriptKey },
        orderBy: { timestamp: "desc" },
        take: 10,
        select: {
          id: true,
          timestamp: true,
          visitorId: true,
          pageUrl: true,
          consentGiven: true,
          consentTypes: true,
        },
      }),
      prisma.dataSubjectRequest.findMany({
        where: {
          companyId: user.id,
          dueDate: { lte: sevenDaysFromNow, gte: now },
        },
        orderBy: { dueDate: "asc" },
        select: {
          id: true,
          requesterName: true,
          requesterEmail: true,
          dueDate: true,
          requestType: true,
        },
      }),
    ]);

    return jsonResponse(
      {
        companyName: user.companyName,
        plan: user.plan,
        hasConsentBannerInstalled: consentCount > 0,
        hasPrivacyPolicyGenerated: policyCount > 0,
        hasDsrPortalLinked: true,
        hasBreachNotificationEmailConfigured: true,
        unresolvedBreachesCount,
        totalConsentsThisMonth: consentsThisMonth,
        pendingDsrsCount,
        recentConsentActivity: recentConsents,
        pendingDsrsDueSoon: pendingDsrs,
      } as DashboardStatsResponse,
      200,
    );
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return jsonResponse({ error: "Internal server error" }, 500);
  }
}
