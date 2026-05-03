"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  FileText,
  Home,
  MenuSquare,
  Plus,
  Settings,
  ShieldAlert,
  UserCheck,
  X,
} from "lucide-react";

type BreachSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

type BreachItem = {
  id: string;
  detectedAt: string;
  severity: BreachSeverity;
  status: string;
  hoursRemaining: number;
  notified: boolean;
  description: string;
  affectedUsersCount: number;
  dataTypesAffected: string[];
  remedialMeasures: string | null;
};

type BreachListResponse = {
  companyName?: string;
  plan?: string;
  items?: BreachItem[];
  error?: string;
};

const DATA_TYPE_OPTIONS = ["Name", "Email", "Phone", "Address", "Location", "Payment Data", "Identifiers"];

const sidebarItems = [
  { label: "Dashboard", href: "/dashboard", icon: Home },
  { label: "Consent Manager", href: "/dashboard/consents", icon: MenuSquare },
  { label: "Privacy Policy", href: "/dashboard/privacy-policy", icon: FileText },
  { label: "DSR Portal", href: "/dashboard/dsr-portal", icon: UserCheck },
  { label: "Breach Notifications", href: "/dashboard/breaches", icon: ShieldAlert },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function getCompanyId(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem("dpdp_company_id") || "";
}

function toneForStatus(status: string): string {
  if (status === "RESOLVED") return "bg-emerald-100 text-emerald-700";
  if (status === "NOTIFIED") return "bg-blue-100 text-blue-700";
  if (status === "EMAIL_FAILED" || status === "EMAIL_CONFIG_MISSING") return "bg-rose-100 text-rose-700";
  return "bg-amber-100 text-amber-800";
}

function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

export default function BreachesPage() {
  const [companyId] = useState<string>(() => getCompanyId());
  const [companyName, setCompanyName] = useState<string>("Founder Dashboard");
  const [plan, setPlan] = useState<string>("");
  const [items, setItems] = useState<BreachItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>("");

  const [description, setDescription] = useState<string>("");
  const [severity, setSeverity] = useState<BreachSeverity>("MEDIUM");
  const [affectedUsersCount, setAffectedUsersCount] = useState<string>("0");
  const [dataTypesAffected, setDataTypesAffected] = useState<string[]>([]);
  const [detectedAt, setDetectedAt] = useState<string>("");
  const [remedialMeasures, setRemedialMeasures] = useState<string>("");

  async function loadBreaches(activeCompanyId: string) {
    if (!activeCompanyId) {
      setError("No company context found. Set dpdp_company_id in localStorage after login.");
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/breach/create?companyId=${encodeURIComponent(activeCompanyId)}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });

      const payload = (await response.json()) as BreachListResponse;
      if (!response.ok) {
        throw new Error(payload.error || "Unable to load breach notifications.");
      }

      setCompanyName(payload.companyName || "Founder Dashboard");
      setPlan(payload.plan || "");
      setItems(payload.items || []);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "Unable to load breach notifications.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!companyId) {
        if (!cancelled) {
          setError("No company context found. Set dpdp_company_id in localStorage after login.");
          setIsLoading(false);
        }
        return;
      }

      try {
        const response = await fetch(`/api/breach/create?companyId=${encodeURIComponent(companyId)}`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        });

        const payload = (await response.json()) as BreachListResponse;
        if (!response.ok) {
          throw new Error(payload.error || "Unable to load breach notifications.");
        }

        if (!cancelled) {
          setError("");
          setCompanyName(payload.companyName || "Founder Dashboard");
          setPlan(payload.plan || "");
          setItems(payload.items || []);
          setIsLoading(false);
        }
      } catch (fetchError) {
        if (!cancelled) {
          setError(fetchError instanceof Error ? fetchError.message : "Unable to load breach notifications.");
          setIsLoading(false);
        }
      }
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [companyId]);

  const urgentCount = useMemo(() => items.filter((item) => item.status !== "RESOLVED" && item.hoursRemaining > 0 && item.hoursRemaining <= 72).length, [items]);

  function resetForm() {
    setDescription("");
    setSeverity("MEDIUM");
    setAffectedUsersCount("0");
    setDataTypesAffected([]);
    setDetectedAt("");
    setRemedialMeasures("");
    setSubmitError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError("");

    if (!companyId) {
      setSubmitError("No company context found.");
      return;
    }

    if (!description.trim() || !detectedAt) {
      setSubmitError("Description and detected date/time are required.");
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await fetch("/api/breach/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          description: description.trim(),
          severity,
          affectedUsersCount: Number(affectedUsersCount),
          dataTypesAffected,
          detectedAt: new Date(detectedAt).toISOString(),
          remedialMeasures: remedialMeasures.trim(),
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "Unable to report breach.");
      }

      setIsModalOpen(false);
      resetForm();
      await loadBreaches(companyId);
    } catch (submitErr) {
      setSubmitError(submitErr instanceof Error ? submitErr.message : "Unable to report breach.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function toggleDataType(value: string) {
    setDataTypesAffected((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value],
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="w-full bg-slate-950 text-slate-100 lg:min-h-screen lg:w-[240px] lg:flex-none">
          <div className="border-b border-slate-800 px-6 py-6">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-300">DPDP Comply</p>
            <h1 className="mt-3 text-xl font-semibold tracking-tight">{companyName}</h1>
            <p className="mt-2 text-sm text-slate-400">Track incidents, deadlines, and breach notification readiness.</p>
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
                        item.href === "/dashboard/breaches"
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
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Breach Notifications</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Incident Reporting & Deadlines</h2>
              <p className="mt-2 text-sm text-slate-600">Log a breach, trigger the statutory notice email, and track the 72-hour DPDP response window.</p>
            </div>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Report New Breach
            </button>
          </div>

          {urgentCount > 0 ? (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
              {urgentCount} breach notification{urgentCount > 1 ? "s are" : " is"} still inside the 72-hour reporting window.
            </div>
          ) : null}

          {error ? (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">{error}</div>
          ) : null}

          <section className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50">
                  <tr className="text-slate-500">
                    <th className="px-6 py-4 font-medium">Date</th>
                    <th className="px-6 py-4 font-medium">Severity</th>
                    <th className="px-6 py-4 font-medium">Status</th>
                    <th className="px-6 py-4 font-medium">Hours Remaining</th>
                    <th className="px-6 py-4 font-medium">Notified?</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-500">Loading breaches...</td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-500">No breaches reported yet.</td>
                    </tr>
                  ) : (
                    items.map((item) => {
                      const isResolved = item.status === "RESOLVED";
                      const isUrgent = !isResolved && item.hoursRemaining > 0 && item.hoursRemaining <= 72;
                      return (
                        <tr key={item.id} className={isResolved ? "bg-emerald-50/60" : ""}>
                          <td className="px-6 py-4 text-slate-700">{formatDateTime(item.detectedAt)}</td>
                          <td className="px-6 py-4 font-medium text-slate-900">{item.severity}</td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${toneForStatus(item.status)}`}>
                              {statusLabel(item.status)}
                            </span>
                          </td>
                          <td className={`px-6 py-4 font-semibold ${isUrgent ? "text-rose-600" : "text-slate-700"}`}>
                            {item.hoursRemaining}
                          </td>
                          <td className="px-6 py-4 text-slate-700">{item.notified ? "Yes" : "No"}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Report Incident</p>
                <h3 className="mt-1 text-xl font-semibold text-slate-950">New breach notification</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
                className="rounded-lg border border-slate-300 p-2 text-slate-600 transition hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form className="space-y-5 px-6 py-5" onSubmit={handleSubmit}>
              {submitError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{submitError}</div>
              ) : null}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-800" htmlFor="description">Description</label>
                <textarea
                  id="description"
                  rows={4}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-slate-500"
                  placeholder="Describe what happened and which systems were involved."
                  required
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-800" htmlFor="severity">Severity</label>
                  <select
                    id="severity"
                    value={severity}
                    onChange={(event) => setSeverity(event.target.value as BreachSeverity)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-500"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-800" htmlFor="affectedUsersCount">Affected users count</label>
                  <input
                    id="affectedUsersCount"
                    type="number"
                    min="0"
                    value={affectedUsersCount}
                    onChange={(event) => setAffectedUsersCount(event.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-slate-500"
                  />
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-slate-800">Data types affected</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {DATA_TYPE_OPTIONS.map((option) => (
                    <label key={option} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={dataTypesAffected.includes(option)}
                        onChange={() => toggleDataType(option)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-800" htmlFor="detectedAt">Detected date and time</label>
                <input
                  id="detectedAt"
                  type="datetime-local"
                  value={detectedAt}
                  onChange={(event) => setDetectedAt(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-slate-500"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-800" htmlFor="remedialMeasures">Remedial measures taken</label>
                <textarea
                  id="remedialMeasures"
                  rows={4}
                  value={remedialMeasures}
                  onChange={(event) => setRemedialMeasures(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-slate-500"
                  placeholder="Explain containment, mitigation, and notification prep steps."
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    resetForm();
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                >
                  <AlertTriangle className="h-4 w-4" />
                  {isSubmitting ? "Reporting..." : "Submit Breach"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
