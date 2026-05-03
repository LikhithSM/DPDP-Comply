import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

type OnboardingBody = {
  companyName?: string;
  website?: string;
  industry?: string;
  companySize?: string;
};

type OnboardingResponse = {
  id?: string;
  scriptKey?: string;
  error?: string;
};

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, { status });
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseBody(data: unknown): OnboardingBody | null {
  if (typeof data !== "object" || data === null) {
    return null;
  }

  const obj = data as Record<string, unknown>;

  if (
    !isNonEmptyString(obj.companyName) ||
    !isNonEmptyString(obj.website) ||
    !isNonEmptyString(obj.industry) ||
    !isNonEmptyString(obj.companySize)
  ) {
    return null;
  }

  return {
    companyName: obj.companyName.trim(),
    website: obj.website.trim(),
    industry: obj.industry.trim(),
    companySize: obj.companySize.trim(),
  };
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (existingUser) {
      return jsonResponse({ error: "User already set up" }, 400);
    }

    const rawBody: unknown = await request.json();
    const body = parseBody(rawBody);

    if (!body) {
      return jsonResponse({ error: "Invalid request body" }, 400);
    }

    const scriptKey = crypto.randomUUID();

    const user = await prisma.user.create({
      data: {
        id: userId,
        email: "",
        companyName: body.companyName,
        website: body.website,
        plan: "STARTUP",
        isActive: true,
        scriptKey,
        clerkId: userId,
      },
      select: {
        id: true,
        scriptKey: true,
      },
    });

    return jsonResponse(
      {
        id: user.id,
        scriptKey: user.scriptKey,
      } as OnboardingResponse,
      201,
    );
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return jsonResponse({ error: "Internal server error" }, 500);
  }
}
