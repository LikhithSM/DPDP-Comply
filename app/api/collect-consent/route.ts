import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type ConsentTypes = {
  essential: boolean;
  analytics: boolean;
  marketing: boolean;
};

type ConsentPayload = {
  scriptKey: string;
  visitorId: string;
  consentTypes: ConsentTypes;
  ipAddress: string;
  pageUrl: string;
  userAgent: string;
  timestamp: Date;
};

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 100;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  Vary: "Origin",
};

const globalForRateLimit = globalThis as unknown as {
  dpdpConsentRateLimitStore?: Map<string, RateLimitEntry>;
};

const rateLimitStore =
  globalForRateLimit.dpdpConsentRateLimitStore ?? new Map<string, RateLimitEntry>();

if (!globalForRateLimit.dpdpConsentRateLimitStore) {
  globalForRateLimit.dpdpConsentRateLimitStore = rateLimitStore;
}

function jsonWithCors(body: unknown, status: number, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: {
      ...CORS_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp.trim()) {
    return realIp.trim();
  }

  return "unknown";
}

function applyRateLimit(ip: string): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const now = Date.now();

  if (rateLimitStore.size > 10_000) {
    for (const [key, value] of rateLimitStore.entries()) {
      if (value.resetAt <= now) {
        rateLimitStore.delete(key);
      }
    }
  }

  const existing = rateLimitStore.get(ip);

  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true };
  }

  if (existing.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfterMs = Math.max(existing.resetAt - now, 0);
    return { allowed: false, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) };
  }

  existing.count += 1;
  rateLimitStore.set(ip, existing);
  return { allowed: true };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeConsentTypes(value: unknown): ConsentTypes | null {
  if (!isPlainObject(value)) {
    return null;
  }

  return {
    essential: true,
    analytics: Boolean(value.analytics),
    marketing: Boolean(value.marketing),
  };
}

function parsePayload(body: unknown): ConsentPayload | null {
  if (!isPlainObject(body)) {
    return null;
  }

  const scriptKey = typeof body.scriptKey === "string" ? body.scriptKey.trim() : "";
  const visitorId = typeof body.visitorId === "string" ? body.visitorId.trim() : "";
  const pageUrl = typeof body.pageUrl === "string" ? body.pageUrl.trim() : "";
  const userAgent = typeof body.userAgent === "string" ? body.userAgent.trim() : "";
  const ipAddress = typeof body.ipAddress === "string" ? body.ipAddress.trim() : "";
  const consentTypes = sanitizeConsentTypes(body.consentTypes);

  const timestampRaw = typeof body.timestamp === "string" ? body.timestamp : "";
  const timestamp = new Date(timestampRaw);

  if (!scriptKey || !visitorId || !pageUrl || !userAgent || !consentTypes) {
    return null;
  }

  if (Number.isNaN(timestamp.getTime())) {
    return null;
  }

  return {
    scriptKey,
    visitorId,
    consentTypes,
    ipAddress,
    pageUrl,
    userAgent,
    timestamp,
  };
}

function buildPurposeDescription(consentTypes: ConsentTypes): string {
  const selected: string[] = ["Essential"];
  if (consentTypes.analytics) selected.push("Analytics");
  if (consentTypes.marketing) selected.push("Marketing");
  return selected.join(", ");
}

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = applyRateLimit(ip);

  if (!rateLimit.allowed) {
    return jsonWithCors(
      {
        success: false,
        error: "Rate limit exceeded. Try again shortly.",
      },
      429,
      { "Retry-After": String(rateLimit.retryAfterSeconds) },
    );
  }

  try {
    const body: unknown = await request.json();
    const payload = parsePayload(body);

    if (!payload) {
      return jsonWithCors(
        {
          success: false,
          error: "Invalid request body.",
        },
        400,
      );
    }

    const company = await prisma.user.findUnique({
      where: { scriptKey: payload.scriptKey },
      select: { id: true },
    });

    if (!company) {
      return jsonWithCors(
        {
          success: false,
          error: "Invalid script key.",
        },
        404,
      );
    }

    const hashInput = {
      scriptKey: payload.scriptKey,
      visitorId: payload.visitorId,
      consentTypes: payload.consentTypes,
      ipAddress: payload.ipAddress,
      pageUrl: payload.pageUrl,
      userAgent: payload.userAgent,
      timestamp: payload.timestamp.toISOString(),
    };

    const consentHash = sha256(JSON.stringify(hashInput));

    const created = await prisma.consentLog.create({
      data: {
        scriptKey: payload.scriptKey,
        visitorId: payload.visitorId,
        consentGiven:
          payload.consentTypes.essential ||
          payload.consentTypes.analytics ||
          payload.consentTypes.marketing,
        consentTypes: payload.consentTypes as Prisma.InputJsonValue,
        consentHash,
        ipAddress: payload.ipAddress || null,
        userAgent: payload.userAgent,
        pageUrl: payload.pageUrl,
        timestamp: payload.timestamp,
        purposeDescription: buildPurposeDescription(payload.consentTypes),
        isWithdrawn: false,
      },
      select: {
        id: true,
        timestamp: true,
      },
    });

    return jsonWithCors(
      {
        success: true,
        consentId: created.id,
        timestamp: created.timestamp.toISOString(),
      },
      201,
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonWithCors(
        {
          success: false,
          error: "Malformed JSON payload.",
        },
        400,
      );
    }

    return jsonWithCors(
      {
        success: false,
        error: "Internal server error.",
      },
      500,
    );
  }
}
