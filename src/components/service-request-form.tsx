"use client";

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

interface FeedbackState {
  tone: "success" | "pending" | "error";
  title: string;
  message: string;
  referenceId?: string;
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
    errors.mobileNumber = "Please enter a valid mobile number (at least 10 digits).";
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
    "block w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm";
  if (hasError) {
    return `${base} border-rose-400 focus:border-rose-500 focus:ring-rose-500/20`;
  }
  return `${base} border-slate-300 hover:border-slate-400 focus:border-teal-700 focus:ring-teal-700/20`;
}

export function ServiceRequestForm() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  function updateField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (feedback && feedback.tone === "error") {
      setFeedback(null);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const clientErrors = validateClient(values);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFeedback({
        tone: "error",
        title: "Check the highlighted fields",
        message: "Please complete all required fields before submitting your request.",
      });
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setFeedback(null);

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
          | { id?: string; allocationStatus?: string; serviceSlug?: string }
          | undefined;
        const assignments = Array.isArray(payload.assignments)
          ? payload.assignments
          : [];

        const serviceLabel =
          SERVICE_OPTIONS.find((s) => s.value === lead?.serviceSlug)?.label ??
          "the selected service";

        if (lead?.allocationStatus === "ASSIGNED") {
          const providerText =
            assignments.length === 1
              ? "1 verified provider"
              : `${assignments.length} providers`;
          setFeedback({
            tone: "success",
            title: "Enquiry submitted",
            message: `Your request for ${serviceLabel} has been received and shared with ${providerText}. Expect a call shortly.`,
            referenceId: lead.id,
          });
        } else {
          setFeedback({
            tone: "pending",
            title: "Enquiry received — awaiting provider availability",
            message: `Your request for ${serviceLabel} is saved and queued. We will share it as soon as matching providers become available.`,
            referenceId: lead?.id,
          });
        }

        setValues(INITIAL_VALUES);
        setFieldErrors({});
        return;
      }

      if (response.status === 400) {
        const details =
          payload?.details && typeof payload.details === "object"
            ? (payload.details as Record<string, unknown>)
            : null;
        const mappedErrors: FieldErrors = {};
        if (details) {
          for (const key of Object.keys(INITIAL_VALUES) as Array<keyof FormValues>) {
            const msg = details[key];
            if (typeof msg === "string") {
              mappedErrors[key] = msg;
            }
          }
        }
        setFieldErrors(mappedErrors);
        setFeedback({
          tone: "error",
          title: "Could not submit enquiry",
          message:
            typeof payload?.error === "string"
              ? payload.error
              : "Please review your details and try again.",
        });
        return;
      }

      if (response.status === 404) {
        setFeedback({
          tone: "error",
          title: "Selected service unavailable",
          message:
            typeof payload?.error === "string"
              ? payload.error
              : "The selected service could not be found. Please choose another option.",
        });
        return;
      }

      if (response.status === 409) {
        setFeedback({
          tone: "error",
          title: "Duplicate enquiry",
          message:
            typeof payload?.error === "string"
              ? payload.error
              : "An enquiry for this mobile number and service already exists.",
        });
        return;
      }

      setFeedback({
        tone: "error",
        title: "Something went wrong",
        message:
          "We could not process your request right now. Please try again in a moment.",
      });
    } catch {
      setFeedback({
        tone: "error",
        title: "Connection issue",
        message:
          "Unable to reach the server. Please check your connection and try again.",
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8"
    >
      {feedback && (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`mb-6 rounded-xl border px-4 py-3.5 text-sm ${
            feedback.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : feedback.tone === "pending"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-rose-200 bg-rose-50 text-rose-950"
          }`}
        >
          <p className="font-semibold">{feedback.title}</p>
          <p
            className={`mt-1 leading-relaxed ${
              feedback.tone === "success"
                ? "text-emerald-800"
                : feedback.tone === "pending"
                  ? "text-amber-800"
                  : "text-rose-800"
            }`}
          >
            {feedback.message}
          </p>
          {feedback.referenceId && (
            <p className="mt-2 font-mono text-xs text-slate-600">
              Reference: {feedback.referenceId}
            </p>
          )}
        </div>
      )}

      <div className="space-y-5">
        <div>
          <label
            htmlFor="customerName"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Customer Name <span className="text-rose-600">*</span>
          </label>
          <input
            id="customerName"
            name="customerName"
            type="text"
            autoComplete="name"
            required
            disabled={isSubmitting}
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

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="mobileNumber"
              className="mb-1.5 block text-sm font-medium text-slate-800"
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
              disabled={isSubmitting}
              value={values.mobileNumber}
              onChange={(e) => updateField("mobileNumber", e.target.value)}
              placeholder="e.g. 98765 43210"
              aria-invalid={Boolean(fieldErrors.mobileNumber)}
              aria-describedby={
                fieldErrors.mobileNumber ? "mobileNumber-error" : "mobileNumber-hint"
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
              <p id="mobileNumber-hint" className="mt-1.5 text-xs text-slate-500">
                Used by providers to contact you.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="city"
              className="mb-1.5 block text-sm font-medium text-slate-800"
            >
              City <span className="text-rose-600">*</span>
            </label>
            <input
              id="city"
              name="city"
              type="text"
              autoComplete="address-level2"
              required
              disabled={isSubmitting}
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

        <div>
          <label
            htmlFor="serviceId"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Service Type <span className="text-rose-600">*</span>
          </label>
          <select
            id="serviceId"
            name="serviceId"
            required
            disabled={isSubmitting}
            value={values.serviceId}
            onChange={(e) => updateField("serviceId", e.target.value)}
            aria-invalid={Boolean(fieldErrors.serviceId)}
            aria-describedby={fieldErrors.serviceId ? "serviceId-error" : undefined}
            className={getInputClassName(Boolean(fieldErrors.serviceId))}
          >
            <option value="">Select a service</option>
            {SERVICE_OPTIONS.map((service) => (
              <option key={service.value} value={service.value}>
                {service.label}
              </option>
            ))}
          </select>
          {fieldErrors.serviceId && (
            <p
              id="serviceId-error"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {fieldErrors.serviceId}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="description"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Description of Requirement <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            required
            disabled={isSubmitting}
            value={values.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Share scope, preferred timeline, and any helpful details..."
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
      </div>

      <div className="mt-7 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          All fields are required. You can submit separate enquiries for different services.
        </p>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700/30 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-teal-700/60 sm:w-auto"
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
