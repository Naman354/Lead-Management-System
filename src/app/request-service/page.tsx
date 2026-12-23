import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { BotanicalSprig, ClipboardRouteSpot } from "@/components/illustrations";
import { ServiceRequestForm } from "@/components/service-request-form";

export const metadata: Metadata = {
  title: "Request a Service — Prowider",
  description:
    "Looking for help? Tell us what you need and we'll share your enquiry with eligible service providers.",
};

const STEPS = [
  {
    number: "1",
    title: "Tell us what you need.",
    description:
      "Share your contact details and a brief description of your requirement.",
    badgeClass: "bg-[#a3d941]/35 text-[#064e3b] border-[#a3d941]/60",
  },
  {
    number: "2",
    title: "We find eligible providers.",
    description:
      "We look for active providers offering your chosen service who have room to take your request.",
    badgeClass: "bg-[#f59e0b]/20 text-[#b45309] border-[#f59e0b]/40",
  },
  {
    number: "3",
    title: "Your enquiry is shared.",
    description:
      "Your details and requirement note are sent directly to the matched providers.",
    badgeClass: "bg-[#064e3b]/10 text-[#064e3b] border-[#064e3b]/20",
  },
] as const;

export default function RequestServicePage() {
  return (
    <div className="topo-surface relative min-h-screen overflow-x-clip">
      <SiteHeader />

      <BotanicalSprig className="pointer-events-none absolute top-28 -right-6 hidden h-36 w-28 -scale-x-100 opacity-75 lg:block" />

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          <aside className="animate-fade-up lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#064e3b]/15 bg-[#e7f4ec] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[#064e3b] shadow-xs">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#078344]"
                aria-hidden="true"
              />
              Customer Enquiry
            </span>

            <h1 className="mt-4 font-serif text-4xl leading-[1.08] font-semibold tracking-[-0.025em] text-[#064e3b] sm:text-[44px]">
              Request a Service
            </h1>

            <p className="mt-3.5 max-w-md text-base leading-relaxed text-[#202b29]/82 sm:text-[17px]">
              Looking for help? Tell us what you need and we&apos;ll share your
              enquiry with eligible service providers.
            </p>

            <div className="surface-card mt-7 rounded-2xl border border-[#064e3b]/10 bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#078344]">
                What happens next
              </p>
              <ol className="mt-4 space-y-4">
                {STEPS.map((step) => (
                  <li key={step.number} className="flex gap-3.5">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${step.badgeClass}`}
                    >
                      {step.number}
                    </span>
                    <div>
                      <p className="text-[15px] font-semibold text-[#064e3b]">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-sm leading-relaxed text-[#202b29]/75">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="illustration-spot-shadow mt-6 hidden justify-center lg:flex">
              <ClipboardRouteSpot />
            </div>
          </aside>

          <section
            className="animate-fade-up animate-delay-1 lg:col-span-7"
            aria-label="Service enquiry form"
          >
            <ServiceRequestForm />
          </section>
        </div>
      </main>
    </div>
  );
}
