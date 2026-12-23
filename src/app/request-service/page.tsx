import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { ServiceRequestForm } from "@/components/service-request-form";

export const metadata: Metadata = {
  title: "Request a Service — Prowider",
  description:
    "Share your service requirement once and Prowider matches your enquiry with eligible providers.",
};

const STEPS = [
  {
    number: "1",
    title: "Tell us what service you need.",
    description:
      "Share your contact details, city, service type, and a brief note about your requirement.",
  },
  {
    number: "2",
    title: "We match your enquiry with eligible providers.",
    description:
      "Prowider checks active providers offering that service who have available monthly capacity.",
  },
  {
    number: "3",
    title: "Your enquiry is shared with those providers.",
    description:
      "Your details and requirement summary are routed directly to the matched providers.",
  },
] as const;

export default function RequestServicePage() {
  return (
    <div className="min-h-screen bg-[#faf8f4]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          <aside className="lg:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#14534b]">
              Service Enquiry
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-stone-900 sm:text-3xl">
              Request a service
            </h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-stone-600">
              Prowider connects people looking for a service with eligible providers.
              Submit one enquiry below and we handle routing it automatically.
            </p>

            <div className="mt-8 rounded-xl border border-stone-200/90 bg-white/75 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-stone-500">
                How it works
              </p>
              <ol className="mt-4 space-y-4">
                {STEPS.map((step) => (
                  <li key={step.number} className="flex gap-3.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#14534b]/25 bg-[#eef5f3] text-xs font-semibold text-[#14534b]">
                      {step.number}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-stone-900">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-sm leading-relaxed text-stone-600">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </aside>

          <section
            className="lg:col-span-7"
            aria-label="Service enquiry form"
          >
            <ServiceRequestForm />
          </section>
        </div>
      </main>
    </div>
  );
}
