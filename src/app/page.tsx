import Link from "next/link";
import { SiteHeader, ProwiderLogo } from "@/components/site-header";
import { BotanicalSprig, DeliveryTruckHero } from "@/components/illustrations";

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Tell us what you need.",
    description:
      "Share your contact details and a brief description of your requirement.",
    badgeBg: "bg-[#a3d941]/30 text-[#064e3b] border-[#a3d941]/60",
    accentBar: "bg-[#a3d941]",
  },
  {
    number: "02",
    title: "We find eligible providers.",
    description:
      "Your enquiry is matched with providers offering that service and having available capacity.",
    badgeBg: "bg-[#f59e0b]/15 text-[#b45309] border-[#f59e0b]/35",
    accentBar: "bg-[#f59e0b]",
  },
  {
    number: "03",
    title: "Your enquiry is shared.",
    description: "Your request is sent to the selected providers.",
    badgeBg: "bg-[#064e3b]/10 text-[#064e3b] border-[#064e3b]/20",
    accentBar: "bg-[#078344]",
  },
] as const;

const CAPABILITIES = [
  { label: "8 Providers", detail: "Active service network" },
  { label: "3 Service Categories", detail: "Dedicated provider pools" },
  { label: "Automatic Enquiry Distribution", detail: "Fair round-robin routing" },
  { label: "Monthly Capacity Management", detail: "Built-in limit tracking" },
] as const;

export default function HomePage() {
  return (
    <div className="topo-surface relative min-h-screen overflow-x-clip">
      <SiteHeader />

      {/* Subtle botanical edge accents */}
      <BotanicalSprig className="pointer-events-none absolute top-28 -left-4 hidden h-36 w-28 opacity-80 lg:block" />
      <BotanicalSprig className="pointer-events-none absolute top-[540px] -right-5 hidden h-40 w-32 -scale-x-100 opacity-75 lg:block" />

      <main className="relative z-10">
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 sm:pt-16 sm:pb-20 lg:px-8 lg:pt-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <span className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-[#064e3b]/15 bg-[#e7f4ec] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#064e3b] shadow-xs sm:text-xs">
                <span
                  className="h-2 w-2 rounded-full bg-[#a3d941]"
                  aria-hidden="true"
                />
                Service Provider Matching Platform
              </span>

              <h1 className="animate-fade-up animate-delay-1 mt-5 font-serif text-4xl leading-[1.08] font-semibold tracking-[-0.025em] text-[#064e3b] sm:text-5xl lg:text-[56px]">
                The right people for the job.{" "}
                <span className="text-[#f59e0b]">Without the hassle.</span>
              </h1>

              <p className="animate-fade-up animate-delay-2 mt-5 max-w-xl text-base leading-relaxed text-[#202b29]/82 sm:text-[18px]">
                Tell us what service you need. We&apos;ll connect your enquiry
                with eligible providers who offer it.
              </p>

              <div className="animate-fade-up animate-delay-3 mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/request-service"
                  className="btn-primary-elevated group inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-[#078344] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#066d39] focus:outline-none focus:ring-2 focus:ring-[#078344]/35 focus:ring-offset-2"
                >
                  Find a Service Provider
                  <svg
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 10h12M11 5l5 5-5 5" />
                  </svg>
                </Link>

                <Link
                  href="/dashboard"
                  className="btn-secondary-elevated inline-flex min-h-[50px] items-center justify-center rounded-xl border-2 border-[#064e3b]/20 bg-white px-6 py-3 text-[15px] font-semibold text-[#064e3b] hover:border-[#064e3b]/40 hover:bg-[#eef6ee] focus:outline-none focus:ring-2 focus:ring-[#064e3b]/20"
                >
                  Provider Dashboard
                </Link>
              </div>
            </div>

            <div className="animate-fade-up animate-delay-2 flex justify-center lg:col-span-6 lg:justify-end">
              <div className="animate-float illustration-shadow w-full max-w-[520px]">
                <DeliveryTruckHero />
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          aria-labelledby="how-it-works-heading"
          className="border-y border-[#064e3b]/10 bg-white/90 py-14 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#078344]">
                Simple Process
              </p>
              <h2
                id="how-it-works-heading"
                className="mt-2 font-serif text-3xl font-semibold tracking-[-0.02em] text-[#064e3b] sm:text-4xl"
              >
                How it works
              </h2>
            </div>

            <ol className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <li
                  key={step.number}
                  className="surface-card surface-card-hover relative overflow-hidden rounded-2xl border border-[#064e3b]/10 bg-white p-6 sm:p-7"
                >
                  <span
                    className={`absolute inset-x-0 top-0 h-1.5 ${step.accentBar}`}
                    aria-hidden="true"
                  />
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border text-xs font-bold tracking-wider ${step.badgeBg}`}
                  >
                    {step.number}
                  </span>
                  <h3 className="mt-5 font-serif text-[22px] font-semibold tracking-[-0.015em] text-[#064e3b]">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-[#202b29]/80">
                    {step.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Bottom capability summary */}
        <section
          aria-label="Platform capabilities"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
        >
          <div className="surface-card-lg grid grid-cols-1 gap-4 rounded-2xl border border-[#064e3b]/12 bg-[#064e3b] p-6 text-white sm:grid-cols-2 lg:grid-cols-4 lg:p-8">
            {CAPABILITIES.map((item) => (
              <div
                key={item.label}
                className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/8 px-4 py-4 transition-colors duration-200 hover:bg-white/12"
              >
                <span
                  className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#a3d941]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-[15px] font-semibold text-white">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-white/75">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#064e3b]/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 sm:flex-row sm:px-6 lg:px-8">
          <ProwiderLogo />
          <div className="flex items-center gap-6 text-sm text-[#202b29]/75">
            <Link
              href="/request-service"
              className="font-medium transition-colors duration-150 hover:text-[#064e3b]"
            >
              Request a Service
            </Link>
            <Link
              href="/dashboard"
              className="font-medium transition-colors duration-150 hover:text-[#064e3b]"
            >
              Provider Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
