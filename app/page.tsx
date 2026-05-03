const pricingTiers = [
  {
    name: "Startup",
    price: "₹2,999/mo",
    teamSize: "Up to 10 employees",
    cta: "Start Free Trial",
    features: ["Consent banner + script", "Privacy policy generator", "DSR portal", "Basic audit exports"],
  },
  {
    name: "Growth",
    price: "₹9,999/mo",
    teamSize: "Up to 50 employees",
    cta: "Scale With Confidence",
    features: ["Everything in Startup", "Breach workflows", "Advanced reporting", "Priority support"],
    featured: true,
  },
  {
    name: "Scale",
    price: "₹24,999/mo",
    teamSize: "Unlimited",
    cta: "Talk To Sales",
    features: ["Everything in Growth", "Multi-brand support", "Custom onboarding", "Dedicated compliance partner"],
  },
];

const features = [
  {
    title: "Consent Banner in One Script",
    description: "Drop one script tag into your site and launch a DPDP-ready consent experience with audit logging.",
  },
  {
    title: "Privacy Policies Generated Fast",
    description: "Create startup-specific privacy policies in minutes with India-first DPDP language and version tracking.",
  },
  {
    title: "DSR Requests Handled Centrally",
    description: "Receive, track, and resolve access, deletion, correction, and consent withdrawal requests from one dashboard.",
  },
  {
    title: "Breach Deadline Monitoring",
    description: "Track the 72-hour response window, notify stakeholders, and keep a defensible audit trail when incidents occur.",
  },
  {
    title: "Audit-Ready Exports",
    description: "Export consent logs and compliance reports as evidence for investors, legal teams, and internal reviews.",
  },
  {
    title: "Built for Indian Startups",
    description: "Pricing, workflows, and documentation designed for Indian tech teams preparing for May 2027 compliance.",
  },
];

const faqs = [
  {
    question: "Who needs DPDP compliance?",
    answer:
      "Any startup processing digital personal data of individuals in India should prepare for DPDP obligations, especially if it collects customer, employee, or marketing data.",
  },
  {
    question: "How quickly can we go live?",
    answer:
      "Most startups can install the consent snippet, generate a privacy policy, and publish a DSR portal within the same day.",
  },
  {
    question: "Do we need lawyers to use this?",
    answer:
      "ComplyShield reduces legal busywork by automating the core operational pieces, while still giving your legal team structured outputs to review if needed.",
  },
  {
    question: "What happens if we have a breach?",
    answer:
      "The breach workflow helps you log the incident, track the 72-hour response clock, and trigger notification actions with a documented trail.",
  },
  {
    question: "Can we upgrade as we grow?",
    answer:
      "Yes. You can move from Startup to Growth or Scale as your employee count, traffic, and compliance complexity increase.",
  },
];

function getDaysUntilDeadline() {
  const deadline = new Date("2027-05-13T00:00:00.000Z");
  const today = new Date();
  const diff = deadline.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export default function Home() {
  const daysUntilDeadline = getDaysUntilDeadline();

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f6f7f2_0%,#ffffff_26%,#eef2ff_100%)] text-slate-950">
      <main>
        <section className="relative overflow-hidden border-b border-slate-200">
          <div className="absolute inset-x-0 top-0 h-64 bg-[radial-gradient(circle_at_top_left,#fde68a_0%,transparent_42%),radial-gradient(circle_at_top_right,#bfdbfe_0%,transparent_40%)]" />
          <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-6 lg:px-8 lg:pb-28">
            <header className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-amber-700">ComplyShield</p>
                <p className="mt-1 text-sm text-slate-600">DPDP compliance infrastructure for Indian startups</p>
              </div>
              <nav className="hidden items-center gap-6 text-sm text-slate-600 md:flex">
                <a href="#features" className="transition hover:text-slate-950">
                  Features
                </a>
                <a href="#pricing" className="transition hover:text-slate-950">
                  Pricing
                </a>
                <a href="#faq" className="transition hover:text-slate-950">
                  FAQ
                </a>
              </nav>
            </header>

            <div className="grid items-center gap-12 pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:pt-16">
              <div>
                <div className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 shadow-sm">
                  {daysUntilDeadline} days until DPDP deadline
                </div>
                <h1 className="mt-6 max-w-3xl text-5xl font-semibold leading-[1.02] tracking-tight text-slate-950 sm:text-6xl">
                  Get DPDP Compliant in 10 Minutes
                </h1>
                <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-700 sm:text-xl">
                  India&apos;s DPDP Act requires compliance by May 2027. Penalties up to ₹250 Crore. We automate the
                  entire process for Indian startups.
                </p>
                <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                  <a
                    href="#pricing"
                    className="inline-flex items-center justify-center rounded-full bg-slate-950 px-7 py-3.5 text-base font-semibold text-white transition hover:bg-slate-800"
                  >
                    Start Free Trial
                  </a>
                  <p className="text-sm font-medium text-slate-600">Join 200+ Indian startups already compliant</p>
                </div>
              </div>

              <div className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-[0_30px_80px_rgba(15,23,42,0.12)] backdrop-blur">
                <div className="rounded-[24px] bg-slate-950 p-6 text-white">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.24em] text-teal-300">Live Compliance Snapshot</p>
                      <h2 className="mt-2 text-2xl font-semibold">Founder Command Center</h2>
                    </div>
                    <div className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-semibold text-emerald-300">
                      94% ready
                    </div>
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl bg-white/5 p-4">
                      <p className="text-sm text-slate-300">Consents Logged</p>
                      <p className="mt-2 text-3xl font-semibold">12,482</p>
                    </div>
                    <div className="rounded-2xl bg-white/5 p-4">
                      <p className="text-sm text-slate-300">Pending DSRs</p>
                      <p className="mt-2 text-3xl font-semibold">3</p>
                    </div>
                    <div className="rounded-2xl bg-white/5 p-4 sm:col-span-2">
                      <p className="text-sm text-slate-300">Checklist Progress</p>
                      <div className="mt-3 h-2 rounded-full bg-white/10">
                        <div className="h-2 w-4/5 rounded-full bg-amber-300" />
                      </div>
                      <p className="mt-3 text-sm text-slate-300">Banner installed, policy live, DSR portal linked</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Why Teams Switch</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              DPDP should not turn into a six-month legal project.
            </h2>
          </div>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {[
              {
                title: "Without us",
                badge: "❌",
                points: ["Manual cookie banners", "Scattered spreadsheets", "No DSR workflow", "No defensible audit trail"],
                tone: "border-rose-200 bg-rose-50",
              },
              {
                title: "With ComplyShield",
                badge: "✅",
                points: ["One script deployment", "Automated policy generation", "Public DSR intake portal", "Investor-ready reporting"],
                tone: "border-emerald-200 bg-emerald-50",
              },
              {
                title: "The business result",
                badge: "→",
                points: ["Faster launches", "Lower legal ops load", "Lower compliance risk", "More trust with users and investors"],
                tone: "border-slate-200 bg-white",
              },
            ].map((column) => (
              <div key={column.title} className={`rounded-[28px] border p-6 shadow-sm ${column.tone}`}>
                <p className="text-2xl">{column.badge}</p>
                <h3 className="mt-4 text-2xl font-semibold text-slate-950">{column.title}</h3>
                <ul className="mt-5 space-y-3 text-sm leading-6 text-slate-700">
                  {column.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-slate-200 bg-slate-950 text-white">
          <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-teal-300">How It Works</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Three steps from non-compliant to operationally ready.
              </h2>
            </div>
            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {[
                { step: "01", title: "Install one script tag", text: "Drop a single script onto your website to activate the consent banner and audit logging." },
                { step: "02", title: "Generate your compliance docs", text: "Create your privacy policy and core compliance records from one guided workflow." },
                { step: "03", title: "Dashboard tracks everything", text: "Monitor consents, DSRs, breaches, and readiness scores from a founder-friendly dashboard." },
              ].map((item) => (
                <div key={item.step} className="rounded-[28px] border border-white/10 bg-white/5 p-6">
                  <p className="text-sm font-semibold uppercase tracking-[0.24em] text-amber-300">Step {item.step}</p>
                  <h3 className="mt-4 text-2xl font-semibold">{item.title}</h3>
                  <p className="mt-4 text-sm leading-7 text-slate-300">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Features</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Everything your startup needs to prove compliance.
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-7 text-slate-600">
              Purpose-built workflows for founders, operations teams, and lean legal functions managing Indian user data.
            </p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {features.map((feature) => (
              <div key={feature.title} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
                <div className="h-11 w-11 rounded-2xl bg-amber-100" />
                <h3 className="mt-5 text-xl font-semibold text-slate-950">{feature.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="pricing" className="bg-[linear-gradient(180deg,#fff7ed_0%,#ffffff_100%)] py-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-amber-700">Pricing</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Transparent pricing for every startup stage.
              </h2>
            </div>
            <div className="mt-10 grid gap-6 xl:grid-cols-3">
              {pricingTiers.map((tier) => (
                <div
                  key={tier.name}
                  className={`rounded-[30px] border p-7 shadow-sm ${
                    tier.featured ? "border-slate-950 bg-slate-950 text-white shadow-xl" : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-2xl font-semibold">{tier.name}</h3>
                      <p className={`mt-2 text-sm ${tier.featured ? "text-slate-300" : "text-slate-600"}`}>{tier.teamSize}</p>
                    </div>
                    {tier.featured ? (
                      <span className="rounded-full bg-amber-300 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-950">
                        Most Popular
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-8 text-4xl font-semibold tracking-tight">{tier.price}</p>
                  <ul className={`mt-6 space-y-3 text-sm leading-6 ${tier.featured ? "text-slate-200" : "text-slate-700"}`}>
                    {tier.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                  <a
                    href="#"
                    className={`mt-8 inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition ${
                      tier.featured ? "bg-white text-slate-950 hover:bg-slate-100" : "bg-slate-950 text-white hover:bg-slate-800"
                    }`}
                  >
                    {tier.cta}
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">FAQ</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Questions founders ask before they start.
              </h2>
            </div>
            <div className="space-y-4">
              {faqs.map((faq) => (
                <div key={faq.question} className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-lg font-semibold text-slate-950">{faq.question}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div>
            <p className="font-semibold text-slate-950">ComplyShield</p>
            <p className="mt-1">DPDP compliance infrastructure for India&apos;s startup economy.</p>
          </div>
          <div className="flex flex-wrap gap-5">
            <a href="#features" className="transition hover:text-slate-950">
              Features
            </a>
            <a href="#pricing" className="transition hover:text-slate-950">
              Pricing
            </a>
            <a href="#faq" className="transition hover:text-slate-950">
              FAQ
            </a>
            <a href="mailto:hello@complyshield.in" className="transition hover:text-slate-950">
              Contact
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
