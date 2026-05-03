import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type GeneratePolicyBody = {
  companyId: string;
  companyName: string;
  companyEmail: string;
  dataTypesCollected: string[];
  purposesOfProcessing: string[];
  thirdPartyTools: string[];
  retentionPeriod: string;
  language: string;
};

type AnthropicTextBlock = {
  type: string;
  text?: string;
};

type AnthropicResponse = {
  content?: AnthropicTextBlock[];
  error?: {
    message?: string;
  };
};

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const SYSTEM_PROMPT =
  "You are a DPDP Act 2023 India compliance legal expert. Generate complete, legally accurate privacy policies that satisfy all requirements of the Digital Personal Data Protection Act 2023 India. Be specific, clear, and legally sound. Never use placeholder text.";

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

  const sanitized = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  return sanitized;
}

function parseBody(value: unknown): GeneratePolicyBody | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const body = value as Record<string, unknown>;

  if (
    !isNonEmptyString(body.companyId) ||
    !isNonEmptyString(body.companyName) ||
    !isNonEmptyString(body.companyEmail) ||
    !isNonEmptyString(body.retentionPeriod) ||
    !isNonEmptyString(body.language)
  ) {
    return null;
  }

  const dataTypesCollected = sanitizeStringArray(body.dataTypesCollected);
  const purposesOfProcessing = sanitizeStringArray(body.purposesOfProcessing);
  const thirdPartyTools = sanitizeStringArray(body.thirdPartyTools);

  if (!dataTypesCollected || !purposesOfProcessing || !thirdPartyTools) {
    return null;
  }

  return {
    companyId: body.companyId.trim(),
    companyName: body.companyName.trim(),
    companyEmail: body.companyEmail.trim(),
    dataTypesCollected,
    purposesOfProcessing,
    thirdPartyTools,
    retentionPeriod: body.retentionPeriod.trim(),
    language: body.language.trim(),
  };
}

function toBulletList(items: string[], fallback: string): string {
  if (items.length === 0) {
    return "- " + fallback;
  }
  return items.map((item) => "- " + item).join("\n");
}

function buildUserPrompt(input: GeneratePolicyBody, version: number): string {
  const effectiveDate = new Date().toISOString().slice(0, 10);

  return [
    "Generate a complete privacy policy under DPDP Act 2023 India.",
    "Do not use placeholders or bracketed samples.",
    "Write in clear legal language suitable for startups and end users.",
    "",
    "Company details:",
    "- Company ID: " + input.companyId,
    "- Company Name: " + input.companyName,
    "- Company Email: " + input.companyEmail,
    "- Language: " + input.language,
    "- Version Number: " + String(version),
    "- Effective Date: " + effectiveDate,
    "",
    "Data types collected:",
    toBulletList(input.dataTypesCollected, "None declared"),
    "",
    "Purposes of processing:",
    toBulletList(input.purposesOfProcessing, "None declared"),
    "",
    "Third party tools:",
    toBulletList(input.thirdPartyTools, "None declared"),
    "",
    "Retention period:",
    "- " + input.retentionPeriod,
    "",
    "The policy must include all of these sections explicitly:",
    "1. Data Fiduciary identity and contact",
    "2. Types of personal data collected and why",
    "3. Legal basis for processing (consent under DPDP)",
    "4. Data Principal rights (access, correction, erasure, grievance)",
    "5. Grievance Officer name and contact (use company email)",
    "6. Third party data sharing",
    "7. Data retention periods",
    "8. Security measures",
    "9. How to withdraw consent",
    "10. Contact for Data Protection Board complaints",
    "11. Effective date and version number",
    "",
    "Output only the privacy policy text in the requested language.",
  ].join("\n");
}

function extractPolicyText(response: AnthropicResponse): string {
  if (!Array.isArray(response.content)) {
    return "";
  }

  return response.content
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => (block.text ?? "").trim())
    .filter((text) => text.length > 0)
    .join("\n\n")
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    const rawBody: unknown = await request.json();
    const body = parseBody(rawBody);

    if (!body) {
      return jsonResponse(
        {
          success: false,
          error: "Invalid request body.",
        },
        400,
      );
    }

    const company = await prisma.user.findUnique({
      where: { id: body.companyId },
      select: { id: true },
    });

    if (!company) {
      return jsonResponse(
        {
          success: false,
          error: "Company not found.",
        },
        404,
      );
    }

    const latestPolicy = await prisma.privacyPolicy.findFirst({
      where: {
        companyId: body.companyId,
        language: body.language,
      },
      select: { version: true },
      orderBy: { version: "desc" },
    });

    const nextVersion = (latestPolicy?.version ?? 0) + 1;

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return jsonResponse(
        {
          success: false,
          error: "Server configuration error: missing ANTHROPIC_API_KEY.",
        },
        500,
      );
    }

    const anthropicResponse = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 3500,
        temperature: 0.2,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: buildUserPrompt(body, nextVersion),
          },
        ],
      }),
    });

    const anthropicJson = (await anthropicResponse.json()) as AnthropicResponse;

    if (!anthropicResponse.ok) {
      return jsonResponse(
        {
          success: false,
          error: anthropicJson.error?.message ?? "Failed to generate policy from AI provider.",
        },
        502,
      );
    }

    const generatedText = extractPolicyText(anthropicJson);
    if (!generatedText) {
      return jsonResponse(
        {
          success: false,
          error: "AI response did not contain policy text.",
        },
        502,
      );
    }

    const policy = await prisma.$transaction(async (tx) => {
      await tx.privacyPolicy.updateMany({
        where: {
          companyId: body.companyId,
          language: body.language,
          isActive: true,
        },
        data: { isActive: false },
      });

      return tx.privacyPolicy.create({
        data: {
          companyId: body.companyId,
          version: nextVersion,
          language: body.language,
          generatedText,
          dataTypesCollected: body.dataTypesCollected as Prisma.InputJsonValue,
          purposesOfProcessing: body.purposesOfProcessing as Prisma.InputJsonValue,
          thirdPartyTools: body.thirdPartyTools as Prisma.InputJsonValue,
          retentionPeriod: body.retentionPeriod,
          isActive: true,
        },
        select: {
          id: true,
          generatedText: true,
        },
      });
    });

    return jsonResponse(
      {
        success: true,
        policyId: policy.id,
        policyText: policy.generatedText,
      },
      201,
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonResponse(
        {
          success: false,
          error: "Malformed JSON payload.",
        },
        400,
      );
    }

    return jsonResponse(
      {
        success: false,
        error: "Internal server error.",
      },
      500,
    );
  }
}
