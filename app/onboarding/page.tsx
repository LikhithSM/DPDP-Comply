"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, ArrowRight } from "lucide-react";

type FormData = {
  companyName: string;
  website: string;
  industry: string;
  companySize: string;
};

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [scriptKey, setScriptKey] = useState("");
  const [formData, setFormData] = useState<FormData>({
    companyName: "",
    website: "",
    industry: "SaaS",
    companySize: "0-10",
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/onboarding/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to set up account");
      }

      const data = await response.json();
      setScriptKey(data.scriptKey);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async () => {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://localhost:3000";
    const scriptTag = `<script src="${appUrl}/snippet/dpdp-consent.js" data-key="${scriptKey}"><\/script>`;
    await navigator.clipboard.writeText(scriptTag);
  };

  if (step === 1) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-lg shadow-xl p-8">
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Welcome to ComplyShield</h1>
            <p className="text-slate-600 mb-8">Set up your account to get started with DPDP compliance</p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Company Name</label>
                <input
                  type="text"
                  name="companyName"
                  value={formData.companyName}
                  onChange={handleInputChange}
                  required
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                  placeholder="Your Company Inc."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Website URL</label>
                <input
                  type="url"
                  name="website"
                  value={formData.website}
                  onChange={handleInputChange}
                  required
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                  placeholder="https://yourcompany.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Industry</label>
                <select
                  name="industry"
                  value={formData.industry}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                >
                  <option value="SaaS">SaaS</option>
                  <option value="Ecommerce">Ecommerce</option>
                  <option value="Fintech">Fintech</option>
                  <option value="Healthtech">Healthtech</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Company Size</label>
                <select
                  name="companySize"
                  value={formData.companySize}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                >
                  <option value="0-10">0-10 employees</option>
                  <option value="10-50">10-50 employees</option>
                  <option value="50+">50+ employees</option>
                </select>
              </div>

              {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white font-semibold py-3 rounded-lg transition flex items-center justify-center gap-2"
              >
                {loading ? "Setting up..." : "Set Up My Account"}
                <ArrowRight size={18} />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Step 2: Show snippet code
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://localhost:3000";
  const scriptTag = `<script src="${appUrl}/snippet/dpdp-consent.js" data-key="${scriptKey}"><\/script>`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="bg-white rounded-lg shadow-xl p-8">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-green-100 rounded-full p-2">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-slate-900">Account Created!</h2>
            </div>
            <p className="text-slate-600">Your unique script key has been generated. Add this code to your website.</p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-6 mb-6">
            <p className="text-sm font-medium text-slate-700 mb-3">Embed this code before the &lt;/body&gt; tag:</p>
            <div className="relative bg-slate-900 text-slate-50 p-4 rounded font-mono text-sm overflow-x-auto mb-4">
              <code>{scriptTag}</code>
              <button
                onClick={copyToClipboard}
                className="absolute top-3 right-3 bg-slate-700 hover:bg-slate-600 p-2 rounded transition"
                title="Copy code"
              >
                <Copy size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-500">Click the copy button above to copy the code to your clipboard</p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-8">
            <p className="text-sm text-blue-900">
              <strong>Your Script Key:</strong> <code className="bg-white px-2 py-1 rounded font-mono">{scriptKey}</code>
            </p>
          </div>

          <div className="flex gap-4">
            <button
              onClick={() => router.push("/dashboard")}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition flex items-center justify-center gap-2"
            >
              Go to Dashboard
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
