import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type PlanName = "STARTUP" | "GROWTH" | "SCALE";

type RazorpayWebhookEvent = {
  event?: string;
  payload?: {
    subscription?: {
      entity?: {
        id?: string;
        customer_id?: string;
        notes?: {
          userId?: string;
          plan?: PlanName;
        };
        status?: string;
        current_end?: number;
      };
    };
    payment?: {
      entity?: {
        id?: string;
        amount?: number;
        currency?: string;
        email?: string;
        notes?: {
          userId?: string;
          plan?: PlanName;
        };
      };
    };
  };
};

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, { status });
}

function getSecret(): string | null {
  return process.env.RAZORPAY_KEY_SECRET || null;
}

function verifySignature(rawBody: string, signature: string | null): boolean {
  const secret = getSecret();
  if (!secret || !signature) {
    return false;
  }

  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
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

async function findUser(event: RazorpayWebhookEvent) {
  const customerId = event.payload?.subscription?.entity?.customer_id;
  const userId = event.payload?.subscription?.entity?.notes?.userId || event.payload?.payment?.entity?.notes?.userId;

  if (userId) {
    const byId = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, companyName: true, razorpayCustomerId: true },
    });
    if (byId) return byId;
  }

  if (customerId) {
    return prisma.user.findFirst({
      where: { razorpayCustomerId: customerId },
      select: { id: true, email: true, companyName: true, razorpayCustomerId: true },
    });
  }

  return null;
}

async function sendConfirmationEmail(params: {
  to: string;
  companyName: string;
  amount?: number;
  currency?: string;
  subscriptionId?: string;
  plan?: PlanName;
}) {
  const transporter = getMailTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  if (!transporter || !from) {
    return false;
  }

  const amountText = typeof params.amount === "number" ? `INR ${(params.amount / 100).toFixed(2)}` : "your billed amount";

  await transporter.sendMail({
    from,
    to: params.to,
    subject: "Subscription payment received",
    text: [
      `Hello ${params.companyName},`,
      "",
      `We have received your subscription payment for the ${params.plan || "selected"} plan.`,
      `Amount charged: ${amountText}`,
      `Subscription ID: ${params.subscriptionId || "Unavailable"}`,
      "",
      "Your DPDP Comply subscription remains active.",
    ].join("\n"),
  });

  return true;
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifySignature(rawBody, signature)) {
    return jsonResponse({ error: "Invalid webhook signature." }, 401);
  }

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayWebhookEvent;
  } catch {
    return jsonResponse({ error: "Malformed JSON payload." }, 400);
  }

  try {
    const user = await findUser(event);
    if (!user) {
      return jsonResponse({ error: "User not found for webhook event." }, 404);
    }

    const plan = event.payload?.subscription?.entity?.notes?.plan || event.payload?.payment?.entity?.notes?.plan || "STARTUP";
    const subscriptionId = event.payload?.subscription?.entity?.id || "unknown";

    switch (event.event) {
      case "subscription.activated": {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            plan,
            isActive: true,
          },
        });
        break;
      }

      case "subscription.charged": {
        const payment = event.payload?.payment?.entity;

        await prisma.auditReport.create({
          data: {
            companyId: user.id,
            reportType: "SUBSCRIPTION_PAYMENT",
            reportData: {
              event: event.event,
              subscriptionId,
              paymentId: payment?.id || null,
              amount: payment?.amount || null,
              currency: payment?.currency || "INR",
              plan,
              receivedAt: new Date().toISOString(),
            } as Prisma.InputJsonValue,
            coveragePeriodStart: new Date(),
            coveragePeriodEnd: new Date(),
          },
        });

        await prisma.user.update({
          where: { id: user.id },
          data: { isActive: true, plan },
        });

        await sendConfirmationEmail({
          to: user.email,
          companyName: user.companyName,
          amount: payment?.amount,
          currency: payment?.currency,
          subscriptionId,
          plan,
        });
        break;
      }

      case "subscription.cancelled": {
        await prisma.user.update({
          where: { id: user.id },
          data: { isActive: false },
        });
        break;
      }

      default:
        break;
    }

    return jsonResponse({ received: true }, 200);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error.";
    return jsonResponse({ error: message }, 500);
  }
}
