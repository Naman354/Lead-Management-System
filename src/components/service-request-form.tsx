"use client";

import Link from "next/link";
import { useRef, useState } from "react";

const SERVICE_OPTIONS = [
  { value: "service-1", label: "Service 1" },
  { value: "service-2", label: "Service 2" },
  { value: "service-3", label: "Service 3" },
] as const;

interface FormValues {
  customerName: string;
  mobileNumber: string;
  city: string;
  serviceId: string;
  description: string;
}

type FieldErrors = Partial<Record<keyof FormValues, string>>;

interface ErrorBannerState {
  title: string;
  message: string;
  hint?: string;
}

interface ConfirmationState {
  status: "ASSIGNED" | "PENDING_ALLOCATION";
  referenceId: string;
  serviceLabel: string;
  assignedCount: number;
  normalizedMobile?: string;
}

const INITIAL_VALUES: FormValues = {
  customerName: "",
  mobileNumber: "",
  city: "",
  serviceId: "",
  description: "",
};

function validateClient(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.customerName.trim()) {
    errors.customerName = "Please enter your full name.";
  }

  const digitsOnly = values.mobileNumber.replace(/\D/g, "");
  if (!values.mobileNumber.trim()) {
    errors.mobileNumber = "Please enter your mobile number.";
  } else if (digitsOnly.length < 10) {
    errors.mobileNumber =
      "Please enter a valid mobile number (at least 10 digits).";
  }

  if (!values.city.trim()) {
    errors.city = "Please enter your city.";
  }

  if (!values.serviceId) {
    errors.serviceId = "Please select a service type.";
  }

  if (!values.description.trim()) {
    errors.description = "Please describe your requirement.";
  }

  return errors;
}

function getInputClassName(hasError: boolean): string {
  const base =
    "block w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-stone-50 disabled:text-stone-500 sm:text-sm";
  if (hasError) {
    return `${base} border-rose-400 focus:border-rose-500 focus:ring-rose-500/20`;
  }
  return `${base} border-stone-300 hover:border-stone-400 focus:border-[#14534b] focus:ring-[#14534b]/15`;
}

export function ServiceRequestForm() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [errorBanner, setErrorBanner] = useState<ErrorBannerState | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationState | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  function updateField<K extends keyof FormValues>(
    key: K,
    value: FormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (errorBanner) {
      setErrorBanner(null);
    }
  }

  function handleResetForAnotherEnquiry() {
    setConfirmation(null);
    setValues(INITIAL_VALUES);
    setFieldErrors({});
    setErrorBanner(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const clientErrors = validateClient(values);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setErrorBanner({
        title: "Please review the highlighted fields",
        message: "All fields are required to submit your service enquiry.",
      });
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setErrorBanner(null);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: values.customerName.trim(),
          mobileNumber: values.mobileNumber.trim(),
          city: values.city.trim(),
          serviceId: values.serviceId,
          description: values.description.trim(),
        }),
      });

      let payload: Record<string, unknown> | null = null;
      try {
        payload = (await response.json()) as Record<string, unknown>;
      } catch {
        payload = null;
      }

      if (response.status === 201 && payload) {
        const lead = payload.lead as
          | {
              id?: string;
              allocationStatus?: string;
              serviceSlug?: string;
              normalizedMobile?: string;
            }
          | undefined;
        const assignments = Array.isArray(payload.assignments)
          ? payload.assignments
          : [];

        const serviceLabel =
          SERVICE_OPTIONS.find((s) => s.value === lead?.serviceSlug)?.label ??
          SERVICE_OPTIONS.find((s) => s.value === values.serviceId)?.label ??
          "your selected service";

        setValues(INITIAL_VALUES);
        setFieldErrors({});
        setErrorBanner(null);
        setConfirmation({
          status:
            lead?.allocationStatus === "ASSIGNED"
              ? "ASSIGNED"
              : "PENDING_ALLOCATION",
          referenceId: lead?.id ?? "Pending",
          serviceLabel,
          assignedCount: assignments.length,
          normalizedMobile: lead?.normalizedMobile,
        });
        return;
      }

      if (response.status === 400) {
        const details =
          payload?.details && typeof payload.details === "object"
            ? (payload.details as Record<string, unknown>)
            : null;
        const mappedErrors: FieldErrors = {};
        if (details) {
          for (const key of Object.keys(INITIAL_VALUES) as Array<
            keyof FormValues
          >) {
            const msg = details[key];
            if (typeof msg === "string") {
              mappedErrors[key] = msg;
            }
          }
        }
        setFieldErrors(mappedErrors);
        setErrorBanner({
          title: "Could not submit your enquiry",
          message:
            typeof payload?.error === "string"
              ? payload.error
              : "Please review your details and try again.",
        });
        return;
      }

      if (response.status === 404) {
        setErrorBanner({
          title: "Selected service unavailable",
          message:
            typeof payload?.error === "string"
              ? payload.error
              : "The selected service could not be found. Please choose another option.",
        });
        return;
      }

      if (response.status === 409) {
        setErrorBanner({
          title: "Enquiry already submitted",
          message:
            typeof payload?.error === "string"
              ? payload.error
              : "An enquiry for this mobile number and service already exists.",
          hint: "You do not need to resubmit the same request. To enquire about a different service, update the Service Type field below.",
        });
        return;
      }

      setErrorBanner({
        title: "Unable to process your enquiry",
        message:
          "Something went wrong on our end. Your details are still here—please try again in a moment.",
      });
    } catch {
      setErrorBanner({
        title: "Connection issue",
        message:
          "We could not reach the server. Please check your internet connection and try submitting again.",
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (confirmation) {
    const isAssigned = confirmation.status === "ASSIGNED";
    const providerPhrase =
      confirmation.assignedCount === 1
        ? "1 eligible provider"
        : `${confirmation.assignedCount} eligible providers`;

    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-stone-200/90 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-col items-start">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-full border ${
              isAssigned
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-700"
            }`}
            aria-hidden="true"
          >
            {isAssigned ? (
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            ) : (
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            )}
          </div>

          <p
            className={`mt-4 text-xs font-semibold uppercase tracking-[0.06em] ${
              isAssigned ? "text-emerald-700" : "text-amber-700"
            }`}
          >
            {isAssigned ? "Shared with providers" : "Saved · Pending allocation"}
          </p>

          <h2 className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-stone-900 sm:text-2xl">
            {isAssigned
              ? "Your enquiry has been shared"
              : "Enquiry received — allocation pending"}
          </h2>

          <p className="mt-2.5 text-sm leading-relaxed text-stone-600 sm:text-[15px]">
            {isAssigned
              ? `Thank you for reaching out. Your request for ${confirmation.serviceLabel} has been received and shared with ${providerPhrase}.`
              : `Your request for ${confirmation.serviceLabel} has been received and saved successfully. Provider allocation is currently pending availability.`}
          </p>

          <div className="mt-6 w-full rounded-lg border border-stone-200 bg-[#faf8f4] px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium uppercase tracking-[0.05em] text-stone-500">
                Enquiry Reference ID
              </span>
              {confirmation.normalizedMobile && (
                <span className="font-mono text-xs text-stone-500">
                  Mobile: {confirmation.normalizedMobile}
                </span>
              )}
            </div>
            <p className="mt-1 break-all font-mono text-sm font-medium text-stone-900">
              {confirmation.referenceId}
            </p>
          </div>

          <div
            className={`mt-5 w-full rounded-lg border px-4 py-3.5 text-sm leading-relaxed ${
              isAssigned
                ? "border-stone-200 bg-white text-stone-700"
                : "border-amber-200 bg-amber-50/60 text-amber-950"
            }`}
          >
            <p className="font-medium text-stone-900">
              {isAssigned ? "What happens next" : "No need to submit again"}
            </p>
            <p
              className={`mt-1 ${
                isAssigned ? "text-stone-600" : "text-amber-900"
              }`}
            >
              {isAssigned
                ? "Each matched provider now has your contact details and requirement summary to review."
                : "Your enquiry is safely recorded under the reference above. You do not need to submit the same enquiry again."}
            </p>
          </div>

          <div className="mt-7 flex w-full flex-col gap-2.5 border-t border-stone-100 pt-6 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleResetForAnotherEnquiry}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#14534b] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0f3f39] focus:outline-none focus:ring-2 focus:ring-[#14534b]/25 focus:ring-offset-2"
            >
              Submit another enquiry
            </button>
            <Link
              href="/dashboard"
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-stone-300"
            >
              View Provider Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-stone-200/90 bg-white p-6 shadow-xs sm:p-8"
    >
      {errorBanner && (
        <div
          role="alert"
          aria-live="polite"
          className="mb-6 flex gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-950"
        >
          <svg
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4m0 4h.01" />
          </svg>
          <div>
            <p className="font-semibold">{errorBanner.title}</p>
            <p className="mt-0.5 leading-relaxed text-rose-800">
              {errorBanner.message}
            </p>
            {errorBanner.hint && (
              <p className="mt-1.5 text-xs leading-relaxed text-rose-700">
                {errorBanner.hint}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Group 1: Contact details */}
      <fieldset disabled={isSubmitting} className="space-y-4">
        <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-stone-500">
          Your contact details
        </legend>

        <div>
          <label
            htmlFor="customerName"
            className="mb-1.5 block text-sm font-medium text-stone-800"
          >
            Customer Name <span className="text-rose-600">*</span>
          </label>
          <input
            id="customerName"
            name="customerName"
            type="text"
            autoComplete="name"
            required
            value={values.customerName}
            onChange={(e) => updateField("customerName", e.target.value)}
            placeholder="e.g. Rohan Mehta"
            aria-invalid={Boolean(fieldErrors.customerName)}
            aria-describedby={
              fieldErrors.customerName ? "customerName-error" : undefined
            }
            className={getInputClassName(Boolean(fieldErrors.customerName))}
          />
          {fieldErrors.customerName && (
            <p
              id="customerName-error"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {fieldErrors.customerName}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="mobileNumber"
              className="mb-1.5 block text-sm font-medium text-stone-800"
            >
              Mobile Number <span className="text-rose-600">*</span>
            </label>
            <input
              id="mobileNumber"
              name="mobileNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              value={values.mobileNumber}
              onChange={(e) => updateField("mobileNumber", e.target.value)}
              placeholder="e.g. 98765 43210"
              aria-invalid={Boolean(fieldErrors.mobileNumber)}
              aria-describedby={
                fieldErrors.mobileNumber
                  ? "mobileNumber-error"
                  : "mobileNumber-hint"
              }
              className={getInputClassName(Boolean(fieldErrors.mobileNumber))}
            />
            {fieldErrors.mobileNumber ? (
              <p
                id="mobileNumber-error"
                className="mt-1.5 text-xs font-medium text-rose-700"
              >
                {fieldErrors.mobileNumber}
              </p>
            ) : (
              <p id="mobileNumber-hint" className="mt-1.5 text-xs text-stone-500">
                Shared with matched providers so they can reach you.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="city"
              className="mb-1.5 block text-sm font-medium text-stone-800"
            >
              City <span className="text-rose-600">*</span>
            </label>
            <input
              id="city"
              name="city"
              type="text"
              autoComplete="address-level2"
              required
              value={values.city}
              onChange={(e) => updateField("city", e.target.value)}
              placeholder="e.g. Bengaluru"
              aria-invalid={Boolean(fieldErrors.city)}
              aria-describedby={fieldErrors.city ? "city-error" : undefined}
              className={getInputClassName(Boolean(fieldErrors.city))}
            />
            {fieldErrors.city && (
              <p
                id="city-error"
                className="mt-1.5 text-xs font-medium text-rose-700"
              >
                {fieldErrors.city}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      {/* Group 2: Service requirement */}
      <div className="mt-7 border-t border-stone-100 pt-6">
        <fieldset disabled={isSubmitting} className="space-y-4">
          <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-stone-500">
            Service requirement
          </legend>

          <div>
            <label
              htmlFor="serviceId"
              className="mb-1.5 block text-sm font-medium text-stone-800"
            >
              Service Type <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <select
                id="serviceId"
                name="serviceId"
                required
                value={values.serviceId}
                onChange={(e) => updateField("serviceId", e.target.value)}
                aria-invalid={Boolean(fieldErrors.serviceId)}
                aria-describedby={
                  fieldErrors.serviceId ? "serviceId-error" : "serviceId-hint"
                }
                className={`${getInputClassName(Boolean(fieldErrors.serviceId))} appearance-none pr-10`}
              >
                <option value="">Select a service</option>
                {SERVICE_OPTIONS.map((service) => (
                  <option key={service.value} value={service.value}>
                    {service.label}
                  </option>
                ))}
              </select>
              <svg
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-stone-400"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 8l4 4 4-4" />
              </svg>
            </div>
            {fieldErrors.serviceId ? (
              <p
                id="serviceId-error"
                className="mt-1.5 text-xs font-medium text-rose-700"
              >
                {fieldErrors.serviceId}
              </p>
            ) : (
              <p id="serviceId-hint" className="mt-1.5 text-xs text-stone-500">
                One active enquiry per mobile number and service. Different services can be submitted separately.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="description"
              className="mb-1.5 block text-sm font-medium text-stone-800"
            >
              Description of Requirement <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              required
              value={values.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder="Describe what you need help with, location context, and any useful details..."
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description ? "description-error" : "description-hint"
              }
              className={`${getInputClassName(Boolean(fieldErrors.description))} resize-y`}
            />
            {fieldErrors.description ? (
              <p
                id="description-error"
                className="mt-1.5 text-xs font-medium text-rose-700"
              >
                {fieldErrors.description}
              </p>
            ) : (
              <p id="description-hint" className="mt-1.5 text-xs text-stone-500">
                Clear details help providers understand the scope before reviewing your request.
              </p>
            )}
          </div>
        </fieldset>
      </div>

      <div className="mt-7 flex flex-col gap-3 border-t border-stone-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-stone-500">
          All fields marked <span className="text-rose-600">*</span> are required.
        </p>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-[#14534b] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0f3f39] focus:outline-none focus:ring-2 focus:ring-[#14534b]/25 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#14534b]/60 sm:w-auto"
        >
          {isSubmitting && (
            <svg
              className="h-4 w-4 animate-spin text-white"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                className="opacity-90"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
              />
            </svg>
          )}
          {isSubmitting ? "Submitting..." : "Submit Enquiry"}
        </button>
      </div>
    </form>
  );
}
