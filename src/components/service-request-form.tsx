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
    errors.customerName = "Please enter your name.";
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
    errors.serviceId = "Please choose the service you are looking for.";
  }

  if (!values.description.trim()) {
    errors.description = "Please tell us a little about your requirement.";
  }

  return errors;
}

function getInputClassName(hasError: boolean): string {
  const base =
    "block w-full rounded-xl border bg-white px-3.5 py-2.5 text-base text-[#202b29] placeholder:text-[#202b29]/40 shadow-xs transition-[border-color,box-shadow,background-color] duration-150 focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-[#fffcf5] disabled:text-[#202b29]/50 sm:text-[15px]";
  if (hasError) {
    return `${base} border-rose-400 focus:border-rose-500 focus:ring-rose-500/15`;
  }
  return `${base} border-[#064e3b]/20 hover:border-[#064e3b]/40 focus:border-[#078344] focus:ring-[#078344]/15`;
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
        title: "Please check the highlighted fields",
        message: "Every field is required before you can send your enquiry.",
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
          referenceId: lead?.id ?? "Saved",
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
          title: "Could not send your enquiry",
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
              : "We could not find that service. Please pick another option.",
        });
        return;
      }

      if (response.status === 409) {
        setErrorBanner({
          title: "You've already sent this enquiry",
          message:
            typeof payload?.error === "string"
              ? payload.error
              : "An enquiry for this mobile number and service is already on file.",
          hint: "There's no need to send the same request again. If you need a different service, simply select it below.",
        });
        return;
      }

      setErrorBanner({
        title: "Something went wrong",
        message:
          "We could not save your enquiry right now. Your details are still here—please try again in a moment.",
      });
    } catch {
      setErrorBanner({
        title: "Connection issue",
        message:
          "We couldn't reach the server. Please check your internet connection and try again.",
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
        className="surface-card-lg animate-confirm-in rounded-2xl border border-[#064e3b]/12 bg-white p-6 sm:p-9"
      >
        <div className="flex flex-col items-start">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${
              isAssigned
                ? "border-[#a3d941]/70 bg-[#eef6e2] text-[#064e3b]"
                : "border-[#f59e0b]/40 bg-[#fef6e7] text-[#b45309]"
            }`}
            aria-hidden="true"
          >
            {isAssigned ? (
              <svg
                className="h-6 w-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            ) : (
              <svg
                className="h-6 w-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            )}
          </div>

          <p
            className={`mt-5 text-xs font-semibold uppercase tracking-[0.07em] ${
              isAssigned ? "text-[#078344]" : "text-[#b45309]"
            }`}
          >
            {isAssigned ? "Enquiry shared" : "Saved · Waiting for a match"}
          </p>

          <h2 className="mt-1.5 font-serif text-2xl font-semibold tracking-[-0.02em] text-[#064e3b] sm:text-3xl">
            {isAssigned
              ? "Your enquiry has been shared"
              : "We've received your enquiry"}
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-[#202b29]/80 sm:text-[15px]">
            {isAssigned
              ? `Thank you for reaching out. Your request for ${confirmation.serviceLabel} has been saved and shared with ${providerPhrase}.`
              : `Your request for ${confirmation.serviceLabel} has been received and saved. Matching it with eligible providers is currently waiting on availability.`}
          </p>

          <div className="mt-6 w-full rounded-xl border border-[#064e3b]/12 bg-[#fffcf5] px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#064e3b]/70">
                Enquiry Reference ID
              </span>
              {confirmation.normalizedMobile && (
                <span className="font-mono text-xs text-[#202b29]/65">
                  Phone: {confirmation.normalizedMobile}
                </span>
              )}
            </div>
            <p className="mt-1 break-all font-mono text-sm font-semibold text-[#064e3b]">
              {confirmation.referenceId}
            </p>
          </div>

          <div
            className={`mt-5 w-full rounded-xl border px-4 py-3.5 text-sm leading-relaxed ${
              isAssigned
                ? "border-[#064e3b]/10 bg-[#eef6ee]/60 text-[#202b29]"
                : "border-[#f59e0b]/35 bg-[#fef6e7] text-[#78350f]"
            }`}
          >
            <p className="font-semibold text-[#064e3b]">
              {isAssigned ? "What happens next" : "No need to submit again"}
            </p>
            <p
              className={`mt-1 ${
                isAssigned ? "text-[#202b29]/80" : "text-[#92400e]"
              }`}
            >
              {isAssigned
                ? "The selected providers now have your contact details and requirement note so they can review your enquiry."
                : "Your enquiry is safely recorded under the reference ID above. You do not need to submit the same enquiry again."}
            </p>
          </div>

          <div className="mt-7 flex w-full flex-col gap-3 border-t border-[#064e3b]/10 pt-6 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleResetForAnotherEnquiry}
              className="btn-primary-elevated inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#078344] px-6 py-2.5 text-[15px] font-semibold text-white hover:bg-[#066d39] focus:outline-none focus:ring-2 focus:ring-[#078344]/35 focus:ring-offset-2"
            >
              Submit another enquiry
            </button>
            <Link
              href="/dashboard"
              className="btn-secondary-elevated inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[#064e3b]/20 bg-white px-6 py-2.5 text-[15px] font-semibold text-[#064e3b] hover:bg-[#eef6ee]"
            >
              Provider Dashboard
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
      className="surface-card-lg rounded-2xl border border-[#064e3b]/12 bg-white p-6 sm:p-8"
    >
      {errorBanner && (
        <div
          role="alert"
          aria-live="polite"
          className="mb-6 flex gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-950"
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

      {/* Section 1: Your Contact Details */}
      <fieldset disabled={isSubmitting} className="space-y-4">
        <legend className="font-serif text-xl font-semibold text-[#064e3b]">
          Your Contact Details
        </legend>

        <div>
          <label
            htmlFor="customerName"
            className="mb-1.5 block text-[15px] font-medium text-[#202b29]"
          >
            Your Name <span className="text-[#f59e0b]">*</span>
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
              className="mb-1.5 block text-[15px] font-medium text-[#202b29]"
            >
              Mobile Number <span className="text-[#f59e0b]">*</span>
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
              <p
                id="mobileNumber-hint"
                className="mt-1.5 text-[13px] leading-relaxed text-[#202b29]/65"
              >
                Your number will be shared with the providers who receive your enquiry.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="city"
              className="mb-1.5 block text-[15px] font-medium text-[#202b29]"
            >
              City <span className="text-[#f59e0b]">*</span>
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

      {/* Section 2: What Do You Need Help With? */}
      <div className="mt-7 border-t border-[#064e3b]/10 pt-6">
        <fieldset disabled={isSubmitting} className="space-y-4">
          <legend className="font-serif text-xl font-semibold text-[#064e3b]">
            What Do You Need Help With?
          </legend>

          <div>
            <label
              htmlFor="serviceId"
              className="mb-1.5 block text-[15px] font-medium text-[#202b29]"
            >
              Service You&apos;re Looking For{" "}
              <span className="text-[#f59e0b]">*</span>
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
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#064e3b]/55"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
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
              <p
                id="serviceId-hint"
                className="mt-1.5 text-[13px] text-[#202b29]/65"
              >
                You can submit separate enquiries if you need more than one service.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="description"
              className="mb-1.5 block text-[15px] font-medium text-[#202b29]"
            >
              Tell Us About Your Requirement{" "}
              <span className="text-[#f59e0b]">*</span>
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              required
              value={values.description}
              onChange={(e) => updateField("description", e.target.value)}
              placeholder="Describe what you need help with. Include any useful details about your requirement."
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description ? "description-error" : undefined
              }
              className={`${getInputClassName(Boolean(fieldErrors.description))} resize-y`}
            />
            {fieldErrors.description && (
              <p
                id="description-error"
                className="mt-1.5 text-xs font-medium text-rose-700"
              >
                {fieldErrors.description}
              </p>
            )}
          </div>
        </fieldset>
      </div>

      <div className="mt-7 flex flex-col gap-3 border-t border-[#064e3b]/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#202b29]/60">
          Fields marked <span className="font-semibold text-[#f59e0b]">*</span>{" "}
          are required.
        </p>
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary-elevated inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#078344] px-7 py-2.5 text-[15px] font-semibold text-white hover:bg-[#066d39] focus:outline-none focus:ring-2 focus:ring-[#078344]/35 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-[#078344]/60 sm:w-auto"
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
