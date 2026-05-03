import Razorpay from "razorpay";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type PlanName = "STARTUP" | "GROWTH" | "SCALE";

type CreateSubscriptionBody = {
  plan: PlanName;
  userId: string;
};

type PlanConfig = {
  amount: number;
  label: string;
};

const PLAN_CONFIG: Record<PlanName, PlanConfig> = {
  STARTUP: { amount: 299900, label: "Startup" },
  GROWTH: { amount: 999900, label: "Growth" },
  SCALE: { amount: 2499900, label: "Scale" },
};

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, { status });
}

function isValidPlan(value: unknown): value is PlanName {
  return value === "STARTUP" || value === "GROWTH" || value === "SCALE";
}

function getRazorpayClient(): Razorpay | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return null;
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

function parseBody(value: unknown): CreateSubscriptionBody | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const body = value as Record<string, unknown>;
  const userId = typeof body.userId === "string" ? body.userId.trim() : "";

  if (!userId || !isValidPlan(body.plan)) {
    return null;
  }

  return {
    plan: body.plan,
    userId,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = parseBody(await request.json());
    if (!body) {
      return jsonResponse({ error: "Invalid request body." }, 400);
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return jsonResponse({ error: "Missing Razorpay configuration." }, 500);
    }

    const user = await prisma.user.findUnique({
      where: { id: body.userId },
      select: {
        id: true,
        email: true,
        companyName: true,
        razorpayCustomerId: true,
      },
    });

    if (!user) {
      return jsonResponse({ error: "User not found." }, 404);
    }

    let customerId = user.razorpayCustomerId;

    if (!customerId) {
      const createdCustomer = await razorpay.customers.create({
        name: user.companyName,
        email: user.email,
        fail_existing: 0,
        notes: {
          userId: user.id,
        },
      });

      customerId = createdCustomer.id;

      await prisma.user.update({
        where: { id: user.id },
        data: { razorpayCustomerId: customerId },
      });
    }

    const planConfig = PLAN_CONFIG[body.plan];

    const razorpayPlan = await razorpay.plans.create({
      period: "monthly",
      interval: 1,
      item: {
        name: `DPDP Comply ${planConfig.label}`,
        amount: planConfig.amount,
        currency: "INR",
        description: `${planConfig.label} monthly subscription for DPDP Comply`,
      },
      notes: {
        userId: user.id,
        plan: body.plan,
      },
    });

    const subscription = await razorpay.subscriptions.create({
      plan_id: razorpayPlan.id,
      customer_notify: 1,
      total_count: 12,
      quantity: 1,
      notes: {
        userId: user.id,
        plan: body.plan,
      },
      addons: [],
    });

    return jsonResponse(
      {
        subscriptionId: subscription.id,
        paymentLink: subscription.short_url ?? "",
      },
      201,
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonResponse({ error: "Malformed JSON payload." }, 400);
    }

    const message = error instanceof Error ? error.message : "Internal server error.";
    return jsonResponse({ error: message }, 500);
  }
}
