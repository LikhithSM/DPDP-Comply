"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type CompanyResponse = {
  success?: boolean;
  companyName?: string;
  error?: string;
};

type DsrCreateResponse = {
  success?: boolean;
  id?: string;
  requestId?: string;
  error?: string;
};

type RequestType = "ACCESS" | "DELETE" | "CORRECT" | "WITHDRAW_CONSENT";

const REQUEST_TYPE_OPTIONS: Array<{ label: string; value: RequestType }> = [
  { label: "I want to see all data you have on me", value: "ACCESS" },
  { label: "I want to delete all my data", value: "DELETE" },
  { label: "I want to correct my data", value: "CORRECT" },
  { label: "I want to withdraw my consent", value: "WITHDRAW_CONSENT" },
];

function getCompanyKey(paramsValue: string | string[] | undefined): string {
  if (Array.isArray(paramsValue)) return paramsValue[0] ?? "";
  return paramsValue ?? "";
}

function formatIsoDatePlus30Days(): string {
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 30);
  return dueDate.toISOString();
}

export default function DsrPortalPage() {
  const params = useParams<{ companyKey: string | string[] }>();
  const companyKey = getCompanyKey(params?.companyKey);

  const [companyName, setCompanyName] = useState<string>("");
  const [isCompanyLoading, setIsCompanyLoading] = useState<boolean>(true);
  const [companyError, setCompanyError] = useState<string>("");

  const [fullName, setFullName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [requestType, setRequestType] = useState<RequestType>("ACCESS");
  const [description, setDescription] = useState<string>("");
  const [identityProof, setIdentityProof] = useState<File | null>(null);
  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>("");
  const [successMessage, setSuccessMessage] = useState<string>("");

  useEffect(() => {
    let isCancelled = false;

    async function loadCompany() {
      if (!companyKey) {
        setCompanyError("Invalid company key.");
        setIsCompanyLoading(false);
        return;
      }

      setIsCompanyLoading(true);
      setCompanyError("");

      try {
        const response = await fetch(`/api/company/${encodeURIComponent(companyKey)}`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });

        const payload = (await response.json()) as CompanyResponse;

        if (!response.ok || !payload.companyName) {
          throw new Error(payload.error || "Unable to load company details.");
        }

        if (!isCancelled) {
          setCompanyName(payload.companyName);
        }
      } catch (error) {
        if (!isCancelled) {
          setCompanyError(error instanceof Error ? error.message : "Unable to load company details.");
        }
      } finally {
        if (!isCancelled) {
          setIsCompanyLoading(false);
        }
      }
    }

    loadCompany();

    return () => {
      isCancelled = true;
    };
  }, [companyKey]);

  const canSubmit = useMemo(() => {
    return Boolean(fullName.trim() && email.trim() && isConfirmed && !isSubmitting && !isCompanyLoading);
  }, [fullName, email, isConfirmed, isSubmitting, isCompanyLoading]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSubmitError("");
    setSuccessMessage("");

    if (!canSubmit) {
      setSubmitError("Please complete all required fields before submitting.");
      return;
    }

    try {
      setIsSubmitting(true);

      const formData = new FormData();
      formData.append("companyKey", companyKey);
      formData.append("requesterName", fullName.trim());
      formData.append("requesterEmail", email.trim());
      formData.append("requestType", requestType);
      formData.append("description", description.trim());
      formData.append("dueDate", formatIsoDatePlus30Days());
      formData.append("confirmation", String(isConfirmed));

      if (identityProof) {
        formData.append("identityProof", identityProof);
      }

      const response = await fetch("/api/dsr/create", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as DsrCreateResponse;
      const referenceId = payload.id ?? payload.requestId;

      if (!response.ok || !payload.success || !referenceId) {
        throw new Error(payload.error || "Failed to submit request. Please try again.");
      }

      setSuccessMessage(
        "Your request has been received. We will respond within 30 days as required by DPDP Act 2023. Your reference ID is " +
          referenceId,
      );

      setFullName("");
      setEmail("");
      setRequestType("ACCESS");
      setDescription("");
      setIdentityProof(null);
      setIsConfirmed(false);

      const fileInput = document.getElementById("identityProof") as HTMLInputElement | null;
      if (fileInput) {
        fileInput.value = "";
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Failed to submit request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">DPDP Data Subject Request Portal</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            {isCompanyLoading ? "Loading company..." : companyName || "Data Subject Request"}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Submit your rights request under the Digital Personal Data Protection Act, 2023.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {companyError ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{companyError}</div>
          ) : null}

          {successMessage ? (
            <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              {successMessage}
            </div>
          ) : null}

          {submitError ? (
            <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{submitError}</div>
          ) : null}

          <form className="space-y-5" onSubmit={handleSubmit} noValidate>
            <div>
              <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-slate-800">
                Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-0 transition focus:border-slate-500"
              />
            </div>

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-800">
                Email Address <span className="text-rose-600">*</span>
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-0 transition focus:border-slate-500"
              />
            </div>

            <div>
              <label htmlFor="requestType" className="mb-1.5 block text-sm font-medium text-slate-800">
                Request Type
              </label>
              <select
                id="requestType"
                value={requestType}
                onChange={(event) => setRequestType(event.target.value as RequestType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-0 transition focus:border-slate-500"
              >
                {REQUEST_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-slate-800">
                Description (optional)
              </label>
              <textarea
                id="description"
                rows={5}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Add any details that can help us process your request faster."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-0 transition focus:border-slate-500"
              />
            </div>

            <div>
              <label htmlFor="identityProof" className="mb-1.5 block text-sm font-medium text-slate-800">
                Identity proof upload (PDF/image)
              </label>
              <input
                id="identityProof"
                type="file"
                accept="application/pdf,image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setIdentityProof(file);
                }}
                className="block w-full text-sm text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <input
                type="checkbox"
                checked={isConfirmed}
                onChange={(event) => setIsConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-400 text-slate-900"
              />
              <span className="text-sm text-slate-700">I confirm this is a genuine request</span>
            </label>

            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isSubmitting ? "Submitting..." : "Submit Request"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
