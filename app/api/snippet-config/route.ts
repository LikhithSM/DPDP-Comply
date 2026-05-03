import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type SnippetConfigResponse = {
  companyName?: string;
  dataTypesCollected?: string[];
  purposes?: string[];
  error?: string;
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  try {
    const scriptKey = request.nextUrl.searchParams.get("scriptKey")?.trim();
    if (!scriptKey) {
      return NextResponse.json(
        { error: "scriptKey parameter required" },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const user = await prisma.user.findUnique({
      where: { scriptKey },
      select: { id: true, companyName: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid script key" },
        { status: 404, headers: CORS_HEADERS },
      );
    }

    const latestPolicy = await prisma.privacyPolicy.findFirst({
      where: { companyId: user.id, isActive: true },
      select: { dataTypesCollected: true, purposesOfProcessing: true },
      orderBy: { createdAt: "desc" },
    });

    const dataTypesCollected = Array.isArray(latestPolicy?.dataTypesCollected)
      ? latestPolicy.dataTypesCollected.filter((item): item is string => typeof item === "string")
      : [];
    const purposes = Array.isArray(latestPolicy?.purposesOfProcessing)
      ? latestPolicy.purposesOfProcessing.filter((item): item is string => typeof item === "string")
      : [];

    return NextResponse.json(
      {
        companyName: user.companyName,
        dataTypesCollected: dataTypesCollected.length > 0 ? dataTypesCollected : ["Usage data", "Device information"],
        purposes: purposes.length > 0 ? purposes : ["Service delivery"],
      } as SnippetConfigResponse,
      { status: 200, headers: CORS_HEADERS },
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}
