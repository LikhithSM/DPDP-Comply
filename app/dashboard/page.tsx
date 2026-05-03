"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  FileText,
  Home,
  MenuSquare,
  Settings,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

type ConsentActivity = {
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
};

type PendingDsr = {
  id: string;
  requesterName?: string | null;
  requesterEmail: string;
  dueDate: string;
  requestType: "ACCESS" | "DELETE" | "CORRECT" | "WITHDRAW_CONSENT";
};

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
  recentConsentActivity?: ConsentActivity[];
  pendingDsrsDueSoon?: PendingDsr[];
  error?: string;
};

type ChecklistItem = {
  id: string;
  label: string;
  complete: boolean;
};

const DPDP_DEADLINE = new Date("2027-05-13T00:00:00.000Z");
const SCORE_TOTAL = 100;

const sidebarItems = [
  { label: "Dashboard", href: "/dashboard", icon: Home },
  { label: "Consent Manager", href: "/dashboard/consent-manager", icon: MenuSquare },
  { label: "Privacy Policy", href: "/dashboard/privacy-policy", icon: FileText },
  { label: "DSR Portal", href: "/dashboard/dsr-portal", icon: UserCheck },
  { label: "Breach Notifications", href: "/dashboard/breach-notifications", icon: ShieldAlert },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatPageUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.pathname.length > 32 ? url.pathname.slice(0, 29) + "..." : url.pathname;
  } catch {
    return value.length > 32 ? value.slice(0, 29) + "..." : value;
  }
}

function getConsentTypeLabel(consentTypes: ConsentActivity["consentTypes"]): string {
  if (!consentTypes) {
    return "Essential";
  }

  const selected: string[] = ["Essential"];
  if (consentTypes.analytics) selected.push("Analytics");
  if (consentTypes.marketing) selected.push("Marketing");
  return selected.join(", ");
}

function getDaysUntilDeadline(): number {
  const now = new Date();
  const diffMs = DPDP_DEADLINE.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    let cancelled = false;

    async function loadStats() {
      setIsLoading(true);
      setError("");

      try {
        const response = await fetch("/api/dashboard/stats", {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        });

        const payload = (await response.json()) as DashboardStatsResponse;
        if (!response.ok) {
          throw new Error(payload.error || "Unable to load dashboard data.");
        }

        if (!cancelled) {
          setStats(payload);
        }
      } catch (fetchError) {
        if (!cancelled) {
          setError(fetchError instanceof Error ? fetchError.message : "Unable to load dashboard data.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadStats();

    return () => {
      cancelled = true;
    };
  }, []);

  const complianceScore = useMemo(() => {
    if (!stats) return 0;

    let score = 0;
    if (stats.hasConsentBannerInstalled) score += 25;
    if (stats.hasPrivacyPolicyGenerated) score += 25;
    if (stats.hasDsrPortalLinked) score += 25;
    if ((stats.unresolvedBreachesCount ?? 0) === 0) score += 25;
    return score;
  }, [stats]);

  const checklistItems = useMemo<ChecklistItem[]>(() => {
    return [
      {
        id: "consent-snippet",
        label: "Install consent snippet on your website",
        complete: Boolean(stats?.hasConsentBannerInstalled),
      },
      {
        id: "privacy-policy",
        label: "Generate your privacy policy",
        complete: Boolean(stats?.hasPrivacyPolicyGenerated),
      },
      {
        id: "dsr-portal",
        label: "Add DSR portal link to your website",
        complete: Boolean(stats?.hasDsrPortalLinked),
      },
      {
        id: "breach-email",
        label: "Configure breach notification email",
        complete: Boolean(stats?.hasBreachNotificationEmailConfigured),
      },
    ];
  }, [stats]);

  const checklistCompleted = checklistItems.filter((item) => item.complete).length;
  const checklistProgress = (checklistCompleted / checklistItems.length) * 100;
  const daysUntilDeadline = getDaysUntilDeadline();
  const recentConsentActivity = stats?.recentConsentActivity ?? [];
  const pendingDsrsDueSoon = stats?.pendingDsrsDueSoon ?? [];

  const chartData = [
    { name: "Completed", value: complianceScore, color: "#0f766e" },
    { name: "Remaining", value: Math.max(0, SCORE_TOTAL - complianceScore), color: "#dbe4e8" },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="w-full bg-slate-950 text-slate-100 lg:min-h-screen lg:w-[240px] lg:flex-none">
          <div className="border-b border-slate-800 px-6 py-6">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-300">DPDP Comply</p>
            <h1 className="mt-3 text-xl font-semibold tracking-tight">
              {stats?.companyName || "Founder Dashboard"}
            </h1>
            <p className="mt-2 text-sm text-slate-400">Monitor your privacy obligations and readiness.</p>
          </div>

          <nav className="px-4 py-5">
            <ul className="space-y-1.5">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                        item.href === "/dashboard"
                          ? "bg-slate-800 text-white"
                          : "text-slate-300 hover:bg-slate-900 hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
              <li className="pt-3">
                <Link
                  href="/dashboard/billing"
                  className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    stats?.plan === "STARTUP"
                      ? "bg-orange-500 text-white hover:bg-orange-400"
                      : "bg-slate-900 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <span>Upgrade Plan</span>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs uppercase tracking-[0.12em]">
                    {stats?.plan === "STARTUP" ? "Trial" : stats?.plan || "Plan"}
                  </span>
                </Link>
              </li>
            </ul>
          </nav>
        </aside>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <div className="grid gap-6 xl:grid-cols-[1.25fr_0.85fr]">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:p-7">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Compliance Score</p>
                  <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                    {isLoading ? "Loading readiness..." : `${complianceScore}% DPDP ready`}
                  </h2>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
                    Your score is based on consent management, privacy policy coverage, DSR readiness, and breach status.
                  </p>
                </div>
                <div className="relative h-52 w-full max-w-[240px] self-center lg:h-56 lg:w-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={72}
                        outerRadius={92}
                        startAngle={90}
                        endAngle={-270}
                        stroke="none"
                      >
                        {chartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-semibold text-slate-950">{complianceScore}%</span>
                    <span className="mt-1 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Active Score</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:p-7">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Quick Setup Checklist</p>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-teal-700 transition-all" style={{ width: `${checklistProgress}%` }} />
              </div>
              <p className="mt-3 text-sm text-slate-600">
                {checklistCompleted}/{checklistItems.length} completed
              </p>
              <ul className="mt-5 space-y-3">
                {checklistItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border text-xs font-bold ${
                        item.complete
                          ? "border-teal-700 bg-teal-700 text-white"
                          : "border-slate-300 bg-white text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                    <span className="text-sm text-slate-700">{item.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total Consents Collected",
                value: isLoading ? "--" : String(stats?.totalConsentsThisMonth ?? 0),
                helper: "This month",
              },
              {
                label: "Pending DSRs",
                value: isLoading ? "--" : String(stats?.pendingDsrsCount ?? 0),
                helper: "Awaiting action",
              },
              {
                label: "Days Until DPDP Deadline",
                value: String(daysUntilDeadline),
                helper: "Until 13 May 2027",
              },
              {
                label: "Active Compliance Score",
                value: `${complianceScore}%`,
                helper: "Current live status",
              },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-slate-500">{card.label}</p>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">{card.value}</p>
                <p className="mt-1 text-sm text-slate-500">{card.helper}</p>
              </div>
            ))}
          </section>

          {pendingDsrsDueSoon.length > 0 ? (
            <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-700" />
                <div>
                  <h3 className="text-base font-semibold text-amber-900">Pending DSRs due in less than 7 days</h3>
                  <ul className="mt-3 space-y-2 text-sm text-amber-900">
                    {pendingDsrsDueSoon.map((request) => (
                      <li key={request.id}>
                        {(request.requesterName || request.requesterEmail) +
                          " · " +
                          request.requestType +
                          " · due " +
                          formatDateTime(request.dueDate)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          ) : null}

          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:p-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Recent Consent Activity</p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">Last 10 consent events</h3>
              </div>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead>
                  <tr className="text-slate-500">
                    <th className="pb-3 pr-6 font-medium">Time</th>
                    <th className="pb-3 pr-6 font-medium">Visitor</th>
                    <th className="pb-3 pr-6 font-medium">Page</th>
                    <th className="pb-3 pr-6 font-medium">Decision</th>
                    <th className="pb-3 font-medium">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500">
                        Loading consent activity...
                      </td>
                    </tr>
                  ) : recentConsentActivity.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-500">
                        No consent activity found yet.
                      </td>
                    </tr>
                  ) : (
                    recentConsentActivity.slice(0, 10).map((entry) => (
                      <tr key={entry.id} className="align-top">
                        <td className="py-4 pr-6 text-slate-700">{formatDateTime(entry.timestamp)}</td>
                        <td className="py-4 pr-6 font-medium text-slate-900">{entry.visitorId}</td>
                        <td className="py-4 pr-6 text-slate-700">{formatPageUrl(entry.pageUrl)}</td>
                        <td className="py-4 pr-6">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                              entry.consentGiven
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {entry.consentGiven ? "Accepted" : "Declined"}
                          </span>
                        </td>
                        <td className="py-4 text-slate-700">{getConsentTypeLabel(entry.consentTypes)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
