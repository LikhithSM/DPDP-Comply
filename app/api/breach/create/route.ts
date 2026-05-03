import nodemailer from "nodemailer";
import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type CreateBreachBody = {
  companyId: string;
  description: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  affectedUsersCount: number;
  dataTypesAffected: string[];
  detectedAt: string;
  remedialMeasures?: string;
};

type ListBreachItem = {
  id: string;
  detectedAt: string;
  severity: string;
  status: string;
  hoursRemaining: number;
  notified: boolean;
  description: string;
  affectedUsersCount: number;
  dataTypesAffected: string[];
  remedialMeasures: string | null;
};

const BREACH_WINDOW_HOURS = 72;
const VALID_SEVERITIES = new Set(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, { status });
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function sanitizeStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  return items;
}

function parseCreateBody(value: unknown): CreateBreachBody | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const body = value as Record<string, unknown>;
  const dataTypesAffected = sanitizeStringArray(body.dataTypesAffected);
  const affectedUsersCount = typeof body.affectedUsersCount === "number"
    ? body.affectedUsersCount
    : Number(body.affectedUsersCount);

  if (
    !isNonEmptyString(body.companyId) ||
    !isNonEmptyString(body.description) ||
    !isNonEmptyString(body.detectedAt) ||
    !isNonEmptyString(body.severity) ||
    !VALID_SEVERITIES.has(body.severity.trim().toUpperCase()) ||
    !Number.isFinite(affectedUsersCount) ||
    affectedUsersCount < 0 ||
    !dataTypesAffected
  ) {
    return null;
  }

  return {
    companyId: body.companyId.trim(),
    description: body.description.trim(),
    severity: body.severity.trim().toUpperCase() as CreateBreachBody["severity"],
    affectedUsersCount: Math.floor(affectedUsersCount),
    dataTypesAffected,
    detectedAt: body.detectedAt.trim(),
    remedialMeasures: isNonEmptyString(body.remedialMeasures) ? body.remedialMeasures.trim() : "",
  };
}

function getDeadline(detectedAt: Date): Date {
  return new Date(detectedAt.getTime() + BREACH_WINDOW_HOURS * 60 * 60 * 1000);
}

function getHoursRemaining(deadline: Date): number {
  return Math.max(0, Math.ceil((deadline.getTime() - Date.now()) / (60 * 60 * 1000)));
}

function buildLikelyConsequences(severity: CreateBreachBody["severity"], affectedUsersCount: number): string {
  const scale = affectedUsersCount > 1000 ? "material" : "limited";

  switch (severity) {
    case "CRITICAL":
      return `High probability of significant harm, fraud exposure, and regulatory escalation with ${scale} impact on affected data principals.`;
    case "HIGH":
      return `Possible financial, reputational, or account compromise risks with ${scale} impact on affected data principals.`;
    case "MEDIUM":
      return `Moderate privacy and service disruption risks with ${scale} impact on affected data principals.`;
    default:
      return `Low but non-zero privacy risk with ${scale} impact on affected data principals.`;
  }
}

function buildEmailText(params: {
  companyName: string;
  description: string;
  severity: CreateBreachBody["severity"];
  affectedUsersCount: number;
  dataTypesAffected: string[];
  remedialMeasures: string;
  detectedAt: Date;
  deadline: Date;
  hoursRemaining: number;
}): string {
  return [
    `DPDP Act 2023 Section 8 breach response notice for ${params.companyName}`,
    "",
    "Nature of the breach:",
    `${params.severity} severity incident detected on ${params.detectedAt.toISOString()}.`,
    params.description,
    "",
    "Data and users affected:",
    `Affected users: ${params.affectedUsersCount}`,
    `Data types affected: ${params.dataTypesAffected.join(", ") || "Not specified"}`,
    "",
    "Likely consequences:",
    buildLikelyConsequences(params.severity, params.affectedUsersCount),
    "",
    "Remedial measures taken:",
    params.remedialMeasures || "Initial remediation steps are still being documented.",
    "",
    "Required next action:",
    "Notify the Data Protection Board of India and prepare impacted user communications without delay.",
    "Ensure internal records, containment steps, and evidence are preserved for audit review.",
    "",
    "Deadline countdown:",
    `The 72-hour notification deadline expires at ${params.deadline.toISOString()}.`,
    `Hours remaining: ${params.hoursRemaining}`,
  ].join("\n");
}

function getMailTransporter() {
  const host = process.env.SMTP_HOST;
  const portValue = process.env.SMTP_PORT;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !portValue || !user || !pass) {
    return null;
  }

  const port = Number(portValue);
  if (!Number.isFinite(port)) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    const companyId = request.nextUrl.searchParams.get("companyId")?.trim();
    if (!companyId) {
      return jsonResponse({ error: "companyId is required." }, 400);
    }

    const company = await prisma.user.findUnique({
      where: { id: companyId },
      select: { companyName: true, plan: true },
    });

    if (!company) {
      return jsonResponse({ error: "Company not found." }, 404);
    }

    const breaches = await prisma.breachLog.findMany({
      where: { companyId },
      orderBy: { detectedAt: "desc" },
      select: {
        id: true,
        detectedAt: true,
        severity: true,
        notificationStatus: true,
        notifiedAt: true,
        description: true,
        affectedUsersCount: true,
        dataTypesAffected: true,
        remedialMeasures: true,
      },
    });

    const items: ListBreachItem[] = breaches.map((breach) => {
      const deadline = getDeadline(breach.detectedAt);
      return {
        id: breach.id,
        detectedAt: breach.detectedAt.toISOString(),
        severity: breach.severity,
        status: breach.notificationStatus,
        hoursRemaining: getHoursRemaining(deadline),
        notified: Boolean(breach.notifiedAt),
        description: breach.description,
        affectedUsersCount: breach.affectedUsersCount,
        dataTypesAffected: Array.isArray(breach.dataTypesAffected)
          ? breach.dataTypesAffected.filter((item): item is string => typeof item === "string")
          : [],
        remedialMeasures: breach.remedialMeasures,
      };
    });

    return jsonResponse(
      {
        companyName: company.companyName,
        plan: company.plan,
        items,
      },
      200,
    );
  } catch {
    return jsonResponse({ error: "Internal server error." }, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const rawBody: unknown = await request.json();
    const body = parseCreateBody(rawBody);

    if (!body) {
      return jsonResponse({ error: "Invalid request body." }, 400);
    }

    const detectedAt = new Date(body.detectedAt);
    if (Number.isNaN(detectedAt.getTime())) {
      return jsonResponse({ error: "Invalid detectedAt value." }, 400);
    }

    const company = await prisma.user.findUnique({
      where: { id: body.companyId },
      select: { id: true, companyName: true, email: true },
    });

    if (!company) {
      return jsonResponse({ error: "Company not found." }, 404);
    }

    const deadline = getDeadline(detectedAt);
    const hoursRemaining = getHoursRemaining(deadline);

    const breach = await prisma.breachLog.create({
      data: {
        companyId: body.companyId,
        description: body.description,
        severity: body.severity,
        affectedUsersCount: body.affectedUsersCount,
        dataTypesAffected: body.dataTypesAffected as Prisma.InputJsonValue,
        detectedAt,
        notificationStatus: "PENDING_NOTIFICATION",
        remedialMeasures: body.remedialMeasures || null,
        hoursToDeadline: hoursRemaining,
      },
      select: {
        id: true,
      },
    });

    const transporter = getMailTransporter();
    if (!transporter) {
      await prisma.breachLog.update({
        where: { id: breach.id },
        data: { notificationStatus: "EMAIL_CONFIG_MISSING" },
      });
      return jsonResponse({ error: "SMTP configuration is missing." }, 500);
    }

    const fromEmail = process.env.SMTP_FROM || process.env.SMTP_USER;
    if (!fromEmail) {
      await prisma.breachLog.update({
        where: { id: breach.id },
        data: { notificationStatus: "EMAIL_CONFIG_MISSING" },
      });
      return jsonResponse({ error: "SMTP sender address is missing." }, 500);
    }

    const subject = `ACTION REQUIRED: Data Breach Notification - ${hoursRemaining} hours remaining`;
    const text = buildEmailText({
      companyName: company.companyName,
      description: body.description,
      severity: body.severity,
      affectedUsersCount: body.affectedUsersCount,
      dataTypesAffected: body.dataTypesAffected,
      remedialMeasures: body.remedialMeasures || "",
      detectedAt,
      deadline,
      hoursRemaining,
    });

    try {
      await transporter.sendMail({
        from: fromEmail,
        to: company.email,
        subject,
        text,
      });

      await prisma.breachLog.update({
        where: { id: breach.id },
        data: {
          notifiedAt: new Date(),
          notificationStatus: "NOTIFIED",
          hoursToDeadline: hoursRemaining,
        },
      });
    } catch {
      await prisma.breachLog.update({
        where: { id: breach.id },
        data: { notificationStatus: "EMAIL_FAILED", hoursToDeadline: hoursRemaining },
      });
      return jsonResponse({ error: "Breach logged but email notification failed." }, 502);
    }

    return jsonResponse(
      {
        breachId: breach.id,
        deadline: deadline.toISOString(),
        hoursRemaining,
      },
      201,
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonResponse({ error: "Malformed JSON payload." }, 400);
    }

    return jsonResponse({ error: "Internal server error." }, 500);
  }
}
