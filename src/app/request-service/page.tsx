import type { Metadata } from "next";
import { ServiceRequestForm } from "@/components/service-request-form";

export const metadata: Metadata = {
  title: "Request a Service — Prowider",
  description: "Submit your service requirement and get connected with matching providers.",
};

const STEPS = [
  {
    number: "1",
    title: "Share your requirement",
    description: "Tell us what service you need, your city, and how to reach you.",
  },
  {
    number: "2",
    title: "Automatic matching",
    description: "We route your enquiry fairly to available providers for that service.",
  },
  {
    number: "3",
    title: "Direct follow-up",
    description: "Matched providers contact you directly using your mobile number.",
  },
] as const;

export default function RequestServicePage() {
  return (
    <div className="min-h-screen bg-[#f6f7f5]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold tracking-tight text-white"
              aria-hidden="true"
            >
              P
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              Prowider
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500 sm:text-sm">
            Customer Enquiry
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          <aside className="lg:col-span-4">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Request a service
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Submit one quick form and we will connect you with suitable providers in your area.
            </p>

            <ol className="mt-8 hidden space-y-5 lg:block">
              {STEPS.map((step) => (
                <li key={step.number} className="flex gap-3.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-700">
                    {step.number}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-slate-900">{step.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </aside>

          <section className="lg:col-span-8" aria-label="Service enquiry form">
            <ServiceRequestForm />
          </section>
        </div>
      </main>
    </div>
  );
}
