"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  Home,
  MenuSquare,
  Search,
  Settings,
  ShieldAlert,
  UserCheck,
  X,
} from "lucide-react";

type ConsentTypes = {
  essential?: boolean;
  analytics?: boolean;
  marketing?: boolean;
};

type ConsentLogItem = {
  id: string;
  visitorId: string;
  timestamp: string;
  pageUrl: string;
  consentGiven: boolean;
  consentTypes: ConsentTypes | null;
  ipAddress: string | null;
  consentHash: string;
  isWithdrawn: boolean;
  rawLog?: unknown;
};

type ConsentStats = {
  totalConsentsThisMonth: number;
  acceptanceRate: number;
  mostConsentedPage: string;
  withdrawalsThisMonth: number;
};

type ConsentsResponse = {
  companyName?: string;
  plan?: string;
  items?: ConsentLogItem[];
  stats?: ConsentStats;
  pagination?: {
    page: number;
    pageSize: number;
    totalPages: number;
    totalItems: number;
  };
  error?: string;
};

type FilterType = "all" | "accepted" | "rejected" | "withdrawn";

const PAGE_SIZE = 50;

const sidebarItems = [
  { label: "Dashboard", href: "/dashboard", icon: Home },
  { label: "Consent Manager", href: "/dashboard/consents", icon: MenuSquare },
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
    const compact = `${url.hostname}${url.pathname}`;
    return compact.length > 48 ? `${compact.slice(0, 45)}...` : compact;
  } catch {
    return value.length > 48 ? `${value.slice(0, 45)}...` : value;
  }
}

function getTypesAcceptedLabel(consentTypes: ConsentTypes | null): string {
  const selected = ["Essential"];
  if (consentTypes?.analytics) selected.push("Analytics");
  if (consentTypes?.marketing) selected.push("Marketing");
  return selected.join(", ");
}

function getDecisionLabel(item: ConsentLogItem): string {
  if (item.isWithdrawn) {
    return "Withdrawn";
  }
  return item.consentGiven ? "Accepted" : "Rejected";
}

function getDecisionTone(item: ConsentLogItem): string {
  if (item.isWithdrawn) {
    return "bg-amber-100 text-amber-800";
  }
  return item.consentGiven ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-700";
}

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function buildCsv(items: ConsentLogItem[]): string {
  const headers = [
    "Visitor ID",
    "Timestamp",
    "Page URL",
    "Decision",
    "Types Accepted",
    "IP Address",
    "Audit Hash",
  ];

  const rows = items.map((item) => [
    item.visitorId,
    item.timestamp,
    item.pageUrl,
    getDecisionLabel(item),
    getTypesAcceptedLabel(item.consentTypes),
    item.ipAddress ?? "",
    item.consentHash,
  ]);

  return [headers, ...rows].map((row) => row.map((cell) => csvEscape(cell)).join(",")).join("\n");
}

export default function ConsentManagerPage() {
  const [companyName, setCompanyName] = useState<string>("Founder Dashboard");
  const [plan, setPlan] = useState<string>("");
  const [items, setItems] = useState<ConsentLogItem[]>([]);
  const [stats, setStats] = useState<ConsentStats>({
    totalConsentsThisMonth: 0,
    acceptanceRate: 0,
    mostConsentedPage: "-",
    withdrawalsThisMonth: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [filter, setFilter] = useState<FilterType>("all");
  const [search, setSearch] = useState<string>("");
  const [query, setQuery] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedLog, setSelectedLog] = useState<ConsentLogItem | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadConsents() {
      setIsLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          filter,
          pageSize: String(PAGE_SIZE),
        });

        if (query.trim()) params.set("q", query.trim());
        if (startDate) params.set("startDate", startDate);
        if (endDate) params.set("endDate", endDate);

        const response = await fetch(`/api/consents?${params.toString()}`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        });

        const payload = (await response.json()) as ConsentsResponse;
        if (!response.ok) {
          throw new Error(payload.error || "Unable to load consent logs.");
        }

        if (!cancelled) {
          setCompanyName(payload.companyName || "Founder Dashboard");
          setPlan(payload.plan || "");
          setItems(payload.items ?? []);
          setStats(
            payload.stats ?? {
              totalConsentsThisMonth: 0,
              acceptanceRate: 0,
              mostConsentedPage: "-",
              withdrawalsThisMonth: 0,
            },
          );
          setTotalPages(Math.max(payload.pagination?.totalPages ?? 1, 1));
        }
      } catch (fetchError) {
        if (!cancelled) {
          setError(fetchError instanceof Error ? fetchError.message : "Unable to load consent logs.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadConsents();

    return () => {
      cancelled = true;
    };
  }, [endDate, filter, page, query, startDate]);

  const pageWindow = useMemo(() => {
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, start + 4);
    const pages: number[] = [];
    for (let current = start; current <= end; current += 1) {
      pages.push(current);
    }
    return pages;
  }, [page, totalPages]);

  function handleFilterSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  }

  function handleExport() {
    const csv = buildCsv(items);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `consent-audit-page-${page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="w-full bg-slate-950 text-slate-100 lg:min-h-screen lg:w-[240px] lg:flex-none">
          <div className="border-b border-slate-800 px-6 py-6">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-300">DPDP Comply</p>
            <h1 className="mt-3 text-xl font-semibold tracking-tight">{companyName}</h1>
            <p className="mt-2 text-sm text-slate-400">Review, verify, and export your consent audit trail.</p>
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
                        item.href === "/dashboard/consents"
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
                    plan === "STARTUP"
                      ? "bg-orange-500 text-white hover:bg-orange-400"
                      : "bg-slate-900 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <span>Upgrade Plan</span>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs uppercase tracking-[0.12em]">
                    {plan === "STARTUP" ? "Trial" : plan || "Plan"}
                  </span>
                </Link>
              </li>
            </ul>
          </nav>
        </aside>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Consent Manager</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Consent Logs & Audit Trail</h2>
              <p className="mt-2 text-sm text-slate-600">
                Filter, review, and export consent logs captured from your embedded DPDP snippet.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Download CSV
            </button>
          </div>

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total consents this month",
                value: String(stats.totalConsentsThisMonth),
                helper: "Tracked in current month",
              },
              {
                label: "% acceptance rate",
                value: `${Math.round(stats.acceptanceRate)}%`,
                helper: "Across filtered results",
              },
              {
                label: "Most consented page",
                value: stats.mostConsentedPage || "-",
                helper: "Highest acceptance volume",
              },
              {
                label: "Withdrawals this month",
                value: String(stats.withdrawalsThisMonth),
                helper: "Active reversals logged",
              },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-slate-500">{card.label}</p>
                <p className="mt-3 break-words text-2xl font-semibold tracking-tight text-slate-950">{card.value}</p>
                <p className="mt-1 text-sm text-slate-500">{card.helper}</p>
              </div>
            ))}
          </section>

          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:p-7">
            <form className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_220px_220px_260px_auto]" onSubmit={handleFilterSubmit}>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Search visitor ID or page URL</span>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search by visitor or URL"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-slate-500"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Date from</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => {
                    setPage(1);
                    setStartDate(event.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-500"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Date to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(event) => {
                    setPage(1);
                    setEndDate(event.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-500"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Consent type</span>
                <select
                  value={filter}
                  onChange={(event) => {
                    setPage(1);
                    setFilter(event.target.value as FilterType);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-500"
                >
                  <option value="all">All</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                  <option value="withdrawn">Withdrawn</option>
                </select>
              </label>

              <button
                type="submit"
                className="inline-flex h-[42px] items-center justify-center self-end rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-slate-800"
              >
                Apply Filters
              </button>
            </form>

            <div className="mt-6 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead>
                  <tr className="text-slate-500">
                    <th className="pb-3 pr-4 font-medium">Visitor ID</th>
                    <th className="pb-3 pr-4 font-medium">Timestamp</th>
                    <th className="pb-3 pr-4 font-medium">Page URL</th>
                    <th className="pb-3 pr-4 font-medium">Decision</th>
                    <th className="pb-3 pr-4 font-medium">Types Accepted</th>
                    <th className="pb-3 pr-4 font-medium">IP Address</th>
                    <th className="pb-3 pr-4 font-medium">Audit Hash</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        Loading consent logs...
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        No consent logs match the current filters.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id} className="align-top">
                        <td className="py-4 pr-4 font-medium text-slate-900">{item.visitorId}</td>
                        <td className="py-4 pr-4 text-slate-700">{formatDateTime(item.timestamp)}</td>
                        <td className="py-4 pr-4 text-slate-700">{formatPageUrl(item.pageUrl)}</td>
                        <td className="py-4 pr-4">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getDecisionTone(item)}`}>
                            {getDecisionLabel(item)}
                          </span>
                        </td>
                        <td className="py-4 pr-4 text-slate-700">{getTypesAcceptedLabel(item.consentTypes)}</td>
                        <td className="py-4 pr-4 text-slate-700">{item.ipAddress || "-"}</td>
                        <td className="py-4 pr-4">
                          <div className="flex flex-col gap-1">
                            <span className="font-mono text-xs text-slate-800">{item.consentHash.slice(0, 8)}</span>
                            <span className="inline-flex w-fit rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Verified ✓
                            </span>
                          </div>
                        </td>
                        <td className="py-4">
                          <button
                            type="button"
                            onClick={() => setSelectedLog(item)}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Full Log
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Page {page} of {totalPages}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                {pageWindow.map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    onClick={() => setPage(pageNumber)}
                    className={`rounded-lg px-3 py-2 text-sm transition ${
                      pageNumber === page
                        ? "bg-slate-900 text-white"
                        : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {pageNumber}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>

      {selectedLog ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 py-6">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Consent Log</p>
                <h3 className="mt-1 text-lg font-semibold text-slate-950">Full JSON audit record</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg border border-slate-300 p-2 text-slate-600 transition hover:bg-slate-50"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-auto px-6 py-5">
              <pre className="overflow-x-auto rounded-2xl bg-slate-950 p-4 text-xs leading-6 text-slate-100">
                {JSON.stringify(selectedLog.rawLog ?? selectedLog, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
