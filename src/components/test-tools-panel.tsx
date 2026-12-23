"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

interface ProviderItem {
  id: string;
  name: string;
  isActive: boolean;
  subscriptionStatus: string;
  monthlyQuota: number;
  monthlyQuotaUsed: number;
  remainingQuota: number;
  totalLeadsReceived: number;
  services: Array<{ slug: string; name: string }>;
}

interface PendingLeadItem {
  id: string;
  customerName: string;
  normalizedMobile: string;
  city: string;
  pendingReason: string | null;
  createdAt: string;
  service: { slug: string; name: string };
}

interface PaymentItem {
  id: string;
  providerId: string;
  providerName: string;
  amount: string;
  paymentReference: string;
  status: string;
  createdAt: string;
}

interface PaymentEventItem {
  id: string;
  externalEventId: string;
  paymentReference: string;
  eventType: string;
  processingStatus: string;
  createdAt: string;
}

interface NotificationItem {
  id: string;
  deliveryStatus: "PENDING" | "SENT" | "FAILED";
  retryCount: number;
  lastError: string | null;
  updatedAt: string;
  leadAssignment: {
    id: string;
    lead: { id: string; customerName: string; normalizedMobile: string };
    provider: { id: string; name: string };
  };
}

interface TestToolsState {
  providers: ProviderItem[];
  pendingLeads: PendingLeadItem[];
  payments: PaymentItem[];
  paymentEvents: PaymentEventItem[];
  notifications: {
    counts: { SENT: number; FAILED: number; PENDING: number };
    failedNotifications: NotificationItem[];
    recentNotifications: NotificationItem[];
  };
  generatedAt: string;
}

function getQuotaBarColor(used: number, quota: number): string {
  if (quota <= 0 || used >= quota) return "bg-rose-600";
  if (used / quota >= 0.8) return "bg-amber-500";
  return "bg-teal-700";
}

function getStatusPillClass(status: string): string {
  switch (status) {
    case "SUCCEEDED":
    case "PROCESSED":
    case "SENT":
    case "ACTIVE":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "PENDING":
    case "PENDING_ALLOCATION":
    case "IGNORED":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "FAILED":
    case "EXPIRED":
    case "PAST_DUE":
    case "INACTIVE":
      return "border-rose-200 bg-rose-50 text-rose-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
}

export function TestToolsPanel() {
  // Secret is kept strictly in component memory only.
  const [secretInput, setSecretInput] = useState("");
  const [activeSecret, setActiveSecret] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const [state, setState] = useState<TestToolsState | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Section A: Lead Generator
  const [leadGenResult, setLeadGenResult] = useState<{
    requested: number;
    assigned: number;
    pending: number;
    failed: number;
  } | null>(null);

  // Section B: Payment Simulator
  const [selectedProviderId, setSelectedProviderId] = useState("provider-1");
  const [activePaymentRef, setActivePaymentRef] = useState("");
  const [lastEventId, setLastEventId] = useState("");
  const [lastEventType, setLastEventType] = useState<"payment.succeeded" | "payment.failed">("payment.succeeded");
  const [paymentMessage, setPaymentMessage] = useState<{
    tone: "success" | "info" | "error";
    text: string;
  } | null>(null);

  // Section D: Notification Recovery
  const [notificationMessage, setNotificationMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [generalError, setGeneralError] = useState<string | null>(null);

  const fetchState = useCallback(async (secret: string): Promise<boolean> => {
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/test-tools/state", {
        cache: "no-store",
        headers: { "x-test-tools-secret": secret },
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          payload && typeof payload.error === "string"
            ? payload.error
            : "Failed to authenticate with test tools.";
        if (response.status === 401 || response.status === 500) {
          setAuthError(message);
          setActiveSecret(null);
          setState(null);
        } else {
          setGeneralError(message);
        }
        return false;
      }

      setState(payload as TestToolsState);
      setAuthError(null);
      setGeneralError(null);
      return true;
    } catch {
      setGeneralError("Network error while loading testing panel state.");
      return false;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  async function handleUnlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = secretInput.trim();
    if (!trimmed) {
      setAuthError("Please enter the test tools access secret.");
      return;
    }

    setIsUnlocking(true);
    setAuthError(null);
    const ok = await fetchState(trimmed);
    setIsUnlocking(false);

    if (ok) {
      setActiveSecret(trimmed);
      setSecretInput("");
    }
  }

  function handleLock() {
    setActiveSecret(null);
    setSecretInput("");
    setState(null);
    setAuthError(null);
    setGeneralError(null);
    setLeadGenResult(null);
    setPaymentMessage(null);
    setNotificationMessage(null);
  }

  async function handleGenerateLeads(count: 1 | 10 | 20) {
    if (!activeSecret) return;
    setBusyAction(`leads-${count}`);
    setGeneralError(null);

    try {
      const response = await fetch("/api/test-tools/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-test-tools-secret": activeSecret,
        },
        body: JSON.stringify({ count }),
      });
      const payload = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          handleLock();
          setAuthError(payload.error || "Session secret rejected.");
          return;
        }
        setGeneralError(payload.error || "Lead generation failed.");
        return;
      }

      setLeadGenResult({
        requested: payload.requested,
        assigned: payload.assigned,
        pending: payload.pending,
        failed: payload.failed,
      });
      await fetchState(activeSecret);
    } catch {
      setGeneralError("Network error during lead generation.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateSubscription() {
    if (!activeSecret) return;
    setBusyAction("subscribe");
    setPaymentMessage(null);

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId: selectedProviderId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setPaymentMessage({
          tone: "error",
          text: payload.error || "Failed to create pending subscription.",
        });
        return;
      }

      setActivePaymentRef(payload.payment.paymentReference);
      setLastEventId("");
      setPaymentMessage({
        tone: "info",
        text: `Pending payment created: ${payload.payment.paymentReference} (₹${payload.payment.amount}) for ${payload.provider.name}. Status: PENDING.`,
      });
      await fetchState(activeSecret);
    } catch {
      setPaymentMessage({
        tone: "error",
        text: "Network error while creating pending subscription.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTriggerWebhook(options: {
    eventType: "payment.succeeded" | "payment.failed";
    reuseEventId?: boolean;
    invalidSignature?: boolean;
    label: string;
  }) {
    if (!activeSecret) return;
    if (!activePaymentRef) {
      setPaymentMessage({
        tone: "error",
        text: "Create a pending subscription (or enter a payment reference) first.",
      });
      return;
    }
    if (options.reuseEventId && !lastEventId) {
      setPaymentMessage({
        tone: "error",
        text: "Send a webhook event first so there is an event ID to replay.",
      });
      return;
    }

    setBusyAction(options.label);
    setPaymentMessage(null);

    try {
      const response = await fetch("/api/test-tools/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-test-tools-secret": activeSecret,
        },
        body: JSON.stringify({
          paymentReference: activePaymentRef,
          eventType: options.eventType,
          externalEventId: options.reuseEventId ? lastEventId : undefined,
          invalidSignature: options.invalidSignature === true,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          handleLock();
          setAuthError(payload.error || "Session secret rejected.");
          return;
        }
        setPaymentMessage({
          tone: "error",
          text: payload.error || "Webhook simulation failed.",
        });
        return;
      }

      if (!options.invalidSignature) {
        setLastEventId(payload.externalEventId);
        setLastEventType(options.eventType);
      }

      const outcome = payload.webhookBody?.outcome;
      const status = payload.webhookStatus;
      const summary =
        status === 401
          ? `HTTP 401 — Signature rejected as expected (${payload.webhookBody?.error}).`
          : outcome === "succeeded"
            ? `HTTP ${status} — Payment succeeded. Subscription activated and quota reset to 0/10. (event: ${payload.externalEventId})`
            : outcome === "already_succeeded"
              ? `HTTP ${status} — Ignored: payment was already succeeded; quota NOT reset again. (new event: ${payload.externalEventId})`
              : outcome === "duplicate_event"
                ? `HTTP ${status} — Duplicate webhook event ignored idempotently. (event: ${payload.externalEventId})`
                : outcome === "failed"
                  ? `HTTP ${status} — Payment marked FAILED. Subscription & quota unchanged. (event: ${payload.externalEventId})`
                  : outcome === "ignored_after_success"
                    ? `HTTP ${status} — Ignored failed event after payment already succeeded.`
                    : `HTTP ${status} — ${JSON.stringify(payload.webhookBody)}`;

      setPaymentMessage({
        tone:
          status === 401
            ? "info"
            : outcome === "succeeded"
              ? "success"
              : outcome === "failed"
                ? "error"
                : "info",
        text: summary,
      });

      await fetchState(activeSecret);
    } catch {
      setPaymentMessage({
        tone: "error",
        text: "Network error while triggering webhook.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSimulateNotificationFailure() {
    if (!activeSecret) return;
    setBusyAction("sim-notif-fail");
    setNotificationMessage(null);

    try {
      const response = await fetch("/api/test-tools/notifications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-test-tools-secret": activeSecret,
        },
        body: JSON.stringify({ action: "simulate_failure" }),
      });
      const payload = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          handleLock();
          setAuthError(payload.error || "Session secret rejected.");
          return;
        }
        setNotificationMessage({
          tone: "error",
          text: payload.error || "Could not simulate notification failure.",
        });
        return;
      }

      setNotificationMessage({
        tone: "success",
        text: `Marked notification ${payload.notification.id.slice(-8)} as FAILED (simulated) for ${payload.notification.leadAssignment.provider.name}.`,
      });
      await fetchState(activeSecret);
    } catch {
      setNotificationMessage({
        tone: "error",
        text: "Network error while simulating failure.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRetryNotification(notificationId: string) {
    if (!activeSecret) return;
    setBusyAction(`retry-${notificationId}`);
    setNotificationMessage(null);

    try {
      const response = await fetch("/api/test-tools/notifications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-test-tools-secret": activeSecret,
        },
        body: JSON.stringify({ action: "retry", notificationId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          handleLock();
          setAuthError(payload.error || "Session secret rejected.");
          return;
        }
        setNotificationMessage({
          tone: "error",
          text: payload.error || "Retry failed.",
        });
        return;
      }

      setNotificationMessage({
        tone: "success",
        text: `${payload.message} (${payload.notification.leadAssignment.provider.name} — no duplicate assignment created.)`,
      });
      await fetchState(activeSecret);
    } catch {
      setNotificationMessage({
        tone: "error",
        text: "Network error while retrying notification.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f7f5]">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold tracking-tight text-white"
              aria-hidden="true"
            >
              P
            </span>
            <div>
              <span className="text-lg font-semibold tracking-tight text-slate-900">
                Prowider
              </span>
              <span className="ml-2 hidden text-sm text-slate-500 sm:inline">
                Internal Testing Panel
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              Dashboard
            </Link>
            <Link
              href="/request-service"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              Enquiry Form
            </Link>
            {activeSecret && (
              <button
                type="button"
                onClick={handleLock}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 sm:text-sm"
              >
                Lock
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {!activeSecret ? (
          <div className="mx-auto mt-8 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Restricted Testing Tools
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Enter your server-side <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">TEST_TOOLS_SECRET</code> to access lead generation, payment webhook simulation, and notification recovery controls. It stays in memory only.
            </p>

            {authError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleUnlock} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="test-tools-secret"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  Access Secret
                </label>
                <input
                  id="test-tools-secret"
                  type="password"
                  autoComplete="off"
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder="Enter access code"
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <button
                type="submit"
                disabled={isUnlocking}
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {isUnlocking ? "Verifying..." : "Unlock Testing Panel"}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                  Testing Panel
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Exercises live database transactions, HMAC webhook verification, and simulated notifications.
                </p>
              </div>
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void fetchState(activeSecret)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {isRefreshing ? "Refreshing..." : "Refresh State"}
              </button>
            </div>

            {generalError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
              >
                {generalError}
              </div>
            )}

            {/* A. Lead Generator */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    A. Lead Generator
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Generates unique test mobile numbers cycling across Services 1–3 via the real distribution engine.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {([1, 10, 20] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleGenerateLeads(count)}
                      className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                    >
                      {busyAction === `leads-${count}`
                        ? `Generating ${count}...`
                        : count === 1
                          ? "Generate 1 Lead"
                          : `Generate ${count} Simultaneously`}
                    </button>
                  ))}
                </div>
              </div>

              {leadGenResult && (
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-slate-500">Requested</p>
                    <p className="font-semibold text-slate-900 tabular-nums">
                      {leadGenResult.requested}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-emerald-700">Assigned</p>
                    <p className="font-semibold text-emerald-800 tabular-nums">
                      {leadGenResult.assigned}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-amber-700">Pending Allocation</p>
                    <p className="font-semibold text-amber-800 tabular-nums">
                      {leadGenResult.pending}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-rose-700">Errors</p>
                    <p className="font-semibold text-rose-800 tabular-nums">
                      {leadGenResult.failed}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* B. Payment Simulator */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900">
                B. Payment Simulator
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Creates real pending payments via <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">POST /api/subscribe</code> and dispatches HMAC-signed events through the real webhook handler.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      aria-label="Select provider for payment simulation"
                      value={selectedProviderId}
                      onChange={(e) => setSelectedProviderId(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                    >
                      {(state?.providers ?? []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.monthlyQuotaUsed}/{p.monthlyQuota} used · {p.subscriptionStatus})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleCreateSubscription()}
                      className="shrink-0 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 sm:text-sm"
                    >
                      {busyAction === "subscribe"
                        ? "Creating..."
                        : "Create Pending Subscription"}
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="payment-ref-input"
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      Active Payment Reference
                    </label>
                    <input
                      id="payment-ref-input"
                      type="text"
                      value={activePaymentRef}
                      onChange={(e) => setActivePaymentRef(e.target.value)}
                      placeholder="Create a pending subscription above"
                      className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyAction !== null || !activePaymentRef}
                      onClick={() =>
                        void handleTriggerWebhook({
                          eventType: "payment.succeeded",
                          label: "wh-success",
                        })
                      }
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      Simulate Success
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null || !activePaymentRef}
                      onClick={() =>
                        void handleTriggerWebhook({
                          eventType: "payment.failed",
                          label: "wh-fail",
                        })
                      }
                      className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                    >
                      Simulate Failed
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null || !lastEventId}
                      onClick={() =>
                        void handleTriggerWebhook({
                          eventType: lastEventType,
                          reuseEventId: true,
                          label: "wh-dup",
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Replay Duplicate Event
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null || !activePaymentRef}
                      onClick={() =>
                        void handleTriggerWebhook({
                          eventType: "payment.succeeded",
                          invalidSignature: true,
                          label: "wh-bad-sig",
                        })
                      }
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                    >
                      Test Invalid Signature
                    </button>
                  </div>

                  {paymentMessage && (
                    <div
                      role="status"
                      className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                        paymentMessage.tone === "success"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : paymentMessage.tone === "error"
                            ? "border-rose-200 bg-rose-50 text-rose-900"
                            : "border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      {paymentMessage.text}
                    </div>
                  )}
                </div>

                {/* Recent Payment Events */}
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="border-b border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                    Recent Webhook Events ({state?.paymentEvents.length ?? 0})
                  </div>
                  {(state?.paymentEvents.length ?? 0) === 0 ? (
                    <p className="px-3.5 py-6 text-center text-xs text-slate-500">
                      No payment webhook events recorded yet.
                    </p>
                  ) : (
                    <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto text-xs">
                      {state!.paymentEvents.map((evt) => (
                        <li
                          key={evt.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-mono text-[11px] text-slate-800">
                              {evt.externalEventId}
                            </p>
                            <p className="text-slate-500">
                              {evt.eventType} · {evt.paymentReference}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusPillClass(
                              evt.processingStatus
                            )}`}
                          >
                            {evt.processingStatus}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>

            {/* C. Allocation Monitor */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900">
                C. Allocation Monitor
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Live provider quotas and leads waiting in <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">PENDING_ALLOCATION</code>.
              </p>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pr-4">Provider</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Subscription</th>
                      <th className="px-3 py-2.5">Used / Quota</th>
                      <th className="px-3 py-2.5">Remaining</th>
                      <th className="py-2.5 pl-3">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {(state?.providers ?? []).map((p) => {
                      const pct =
                        p.monthlyQuota > 0
                          ? Math.min(100, Math.round((p.monthlyQuotaUsed / p.monthlyQuota) * 100))
                          : 100;
                      return (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-4 font-medium text-slate-900">
                            {p.name}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                                p.isActive ? "ACTIVE" : "INACTIVE"
                              )}`}
                            >
                              {p.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${getStatusPillClass(
                                p.subscriptionStatus
                              )}`}
                            >
                              {p.subscriptionStatus}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {p.monthlyQuotaUsed} / {p.monthlyQuota}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">
                            {p.remainingQuota}
                          </td>
                          <td className="w-40 py-2.5 pl-3">
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                              <div
                                className={`h-full rounded-full ${getQuotaBarColor(
                                  p.monthlyQuotaUsed,
                                  p.monthlyQuota
                                )}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Pending Lead Allocations ({state?.pendingLeads.length ?? 0})
                </h3>
                {(state?.pendingLeads.length ?? 0) === 0 ? (
                  <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                    No leads are currently pending allocation.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-amber-100 rounded-xl border border-amber-200 bg-amber-50/50">
                    {state!.pendingLeads.map((lead) => (
                      <li key={lead.id} className="px-4 py-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {lead.customerName}{" "}
                            <span className="font-mono font-normal text-slate-600">
                              ({lead.normalizedMobile})
                            </span>
                          </span>
                          <span className="rounded border border-amber-200 bg-white px-2 py-0.5 font-medium text-amber-800">
                            {lead.service.name}
                          </span>
                        </div>
                        <p className="mt-1 text-amber-900">
                          {lead.pendingReason || "Awaiting provider availability."}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* D. Notification Recovery */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    D. Notification Recovery{" "}
                    <span className="ml-1.5 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      Simulated
                    </span>
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Simulated notification delivery log tied to lead assignments. Retrying updates the notification record only and never creates duplicate assignments.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleSimulateNotificationFailure()}
                  className="shrink-0 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60 sm:text-sm"
                >
                  {busyAction === "sim-notif-fail"
                    ? "Simulating..."
                    : "Simulate Notification Failure"}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium tabular-nums">
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-800">
                  Simulated Sent: {state?.notifications.counts.SENT ?? 0}
                </span>
                <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-rose-800">
                  Failed: {state?.notifications.counts.FAILED ?? 0}
                </span>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-amber-800">
                  Pending: {state?.notifications.counts.PENDING ?? 0}
                </span>
              </div>

              {notificationMessage && (
                <div
                  role="status"
                  className={`mt-4 rounded-lg border px-3.5 py-2.5 text-xs ${
                    notificationMessage.tone === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  {notificationMessage.text}
                </div>
              )}

              <div className="mt-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Failed Notifications ({state?.notifications.failedNotifications.length ?? 0})
                </h3>
                {(state?.notifications.failedNotifications.length ?? 0) === 0 ? (
                  <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                    No failed notifications. Generate a lead and click &ldquo;Simulate Notification Failure&rdquo; to test recovery.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-rose-100 rounded-xl border border-rose-200 bg-rose-50/40">
                    {state!.notifications.failedNotifications.map((notif) => (
                      <li
                        key={notif.id}
                        className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="text-xs">
                          <p className="font-semibold text-slate-900">
                            {notif.leadAssignment.provider.name} ←{" "}
                            {notif.leadAssignment.lead.customerName}{" "}
                            <span className="font-mono font-normal text-slate-600">
                              ({notif.leadAssignment.lead.normalizedMobile})
                            </span>
                          </p>
                          <p className="mt-0.5 text-rose-800">
                            {notif.lastError || "Simulated delivery error"} · Retries:{" "}
                            <strong className="tabular-nums">{notif.retryCount}</strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleRetryNotification(notif.id)}
                          className="shrink-0 self-start rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60 sm:self-auto"
                        >
                          {busyAction === `retry-${notif.id}`
                            ? "Retrying..."
                            : "Retry Delivery"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
