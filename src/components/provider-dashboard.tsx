"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SiteHeader } from "@/components/site-header";

const POLL_INTERVAL_MS = 3000;
const PAGE_SIZE = 5;

interface ServiceSummary {
  id: string;
  slug: string;
  name: string;
}

interface ProviderSummary {
  id: string;
  name: string;
  isActive: boolean;
  subscriptionStatus: string;
  monthlyQuota: number;
  monthlyQuotaUsed: number;
  remainingQuota: number;
  totalLeadsReceived: number;
  services: ServiceSummary[];
}

interface LeadItem {
  assignmentId: string;
  leadId: string;
  customerName: string;
  mobileNumber: string;
  city: string;
  service: ServiceSummary;
  description: string;
  assignedAt: string;
}

interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

interface DashboardResponse {
  providers: ProviderSummary[];
  selectedProviderId: string | null;
  leads: LeadItem[];
  pagination: PaginationMeta;
  pendingAllocationCount: number;
  generatedAt: string;
}

function getQuotaBarColor(used: number, quota: number): string {
  if (quota <= 0 || used >= quota) return "bg-rose-600";
  const ratio = used / quota;
  if (ratio >= 0.8) return "bg-[#f59e0b]";
  return "bg-[#078344]";
}

function getQuotaPercent(used: number, quota: number): number {
  if (quota <= 0) return 100;
  return Math.min(100, Math.round((used / quota) * 100));
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function StatusBadge({ provider }: { provider: ProviderSummary }) {
  if (!provider.isActive) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
        <span className="h-1.5 w-1.5 rounded-full bg-stone-400" aria-hidden="true" />
        Inactive
      </span>
    );
  }
  if (provider.remainingQuota === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-600" aria-hidden="true" />
        Full
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#a3d941]/70 bg-[#eef6e2] px-2.5 py-0.5 text-[11px] font-medium text-[#064e3b]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#078344]" aria-hidden="true" />
      Active
    </span>
  );
}

export function ProviderDashboard() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState<string>("provider-1");
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [page, setPage] = useState<number>(1);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isSwitching, setIsSwitching] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const hasLoadedOnceRef = useRef<boolean>(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchDashboard = useCallback(
    async (options: { showSwitchingState?: boolean } = {}) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      if (!hasLoadedOnceRef.current) {
        setIsInitialLoading(true);
      } else if (options.showSwitchingState) {
        setIsSwitching(true);
      }

      const params = new URLSearchParams({
        providerId: selectedProviderId,
        page: String(page),
        pageSize: String(PAGE_SIZE),
      });
      if (debouncedSearch) {
        params.set("search", debouncedSearch);
      }
      if (serviceFilter !== "all") {
        params.set("service", serviceFilter);
      }

      try {
        const response = await fetch(`/api/dashboard?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        let payload: unknown = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (!response.ok) {
          const message =
            payload &&
            typeof payload === "object" &&
            "error" in payload &&
            typeof (payload as { error: unknown }).error === "string"
              ? (payload as { error: string }).error
              : "Failed to refresh dashboard data.";
          throw new Error(message);
        }

        const nextData = payload as DashboardResponse;
        setData(nextData);
        if (nextData.pagination.page !== page) {
          setPage(nextData.pagination.page);
        }
        setErrorMessage(null);
        hasLoadedOnceRef.current = true;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to connect to the server. Retrying automatically."
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsInitialLoading(false);
          setIsSwitching(false);
        }
      }
    },
    [selectedProviderId, debouncedSearch, serviceFilter, page]
  );

  useEffect(() => {
    void fetchDashboard({ showSwitchingState: hasLoadedOnceRef.current });
  }, [fetchDashboard]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void fetchDashboard({ showSwitchingState: false });
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchDashboard]);

  function handleSelectProvider(providerId: string) {
    if (providerId === selectedProviderId) return;
    setSelectedProviderId(providerId);
    setServiceFilter("all");
    setSearchInput("");
    setDebouncedSearch("");
    setPage(1);
  }

  function handleSearchChange(value: string) {
    setSearchInput(value);
    setPage(1);
  }

  function handleServiceChange(value: string) {
    setServiceFilter(value);
    setPage(1);
  }

  function handleClearFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setServiceFilter("all");
    setPage(1);
  }

  const providers = data?.providers ?? [];
  const selectedProvider =
    providers.find(
      (p) => p.id === (data?.selectedProviderId ?? selectedProviderId)
    ) ??
    providers[0] ??
    null;

  const activeCount = providers.filter((p) => p.isActive).length;
  const totalLeadsAssigned = providers.reduce(
    (sum, p) => sum + p.totalLeadsReceived,
    0
  );
  const totalRemainingCapacity = providers.reduce(
    (sum, p) => sum + p.remainingQuota,
    0
  );
  const pendingCount = data?.pendingAllocationCount ?? 0;

  const pagination = data?.pagination;
  const startItem =
    pagination && pagination.totalItems > 0
      ? (pagination.page - 1) * pagination.pageSize + 1
      : 0;
  const endItem =
    pagination && pagination.totalItems > 0
      ? Math.min(pagination.totalItems, pagination.page * pagination.pageSize)
      : 0;

  const hasActiveFilters = Boolean(debouncedSearch || serviceFilter !== "all");

  const statusIndicator = (
    <div
      className="inline-flex items-center gap-2 rounded-full border border-[#064e3b]/15 bg-[#eef6e2]/70 px-3 py-1 text-xs font-medium text-[#064e3b]"
      aria-live="polite"
    >
      <span
        className={`h-2 w-2 rounded-full ${
          errorMessage ? "bg-[#f59e0b]" : "bg-[#078344]"
        }`}
        aria-hidden="true"
      />
      <span className="tabular-nums">
        {errorMessage
          ? "Retrying..."
          : data?.generatedAt
            ? `Updated ${formatTime(data.generatedAt)}`
            : "Connecting..."}
      </span>
    </div>
  );

  return (
    <div className="topo-surface min-h-screen">
      <SiteHeader rightSlot={statusIndicator} />

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        {/* Page Heading */}
        <div className="mb-7 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#078344]">
              Operations Overview
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold tracking-[-0.025em] text-[#064e3b] sm:text-4xl">
              Provider Dashboard
            </h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#202b29]/82 sm:text-base">
              Keep track of enquiries shared with providers, monitor available
              monthly capacity, and see which requests are waiting for a match.
            </p>
          </div>
          <p className="shrink-0 text-xs font-medium text-[#202b29]/60">
            Auto-updates every 3 seconds
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex flex-col gap-2 rounded-xl border border-[#f59e0b]/40 bg-[#fef6e7] px-4 py-3 text-sm text-[#78350f] sm:flex-row sm:items-center sm:justify-between"
          >
            <span>
              <strong className="font-semibold">Refresh issue:</strong>{" "}
              {errorMessage}
            </span>
            <button
              type="button"
              onClick={() => void fetchDashboard({ showSwitchingState: true })}
              className="self-start text-xs font-semibold text-[#92400e] underline hover:text-[#78350f] sm:self-auto"
            >
              Retry now
            </button>
          </div>
        )}

        {/* KPI Summary Strip */}
        <section
          aria-label="Dashboard summary"
          className="mb-7 grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4"
        >
          <div className="surface-card surface-card-hover rounded-2xl border border-[#064e3b]/10 bg-white px-5 py-4">
            <p className="text-xs font-medium text-[#202b29]/65">
              Active Providers
            </p>
            <p className="mt-1.5 font-serif text-3xl font-semibold tracking-[-0.02em] text-[#064e3b] tabular-nums">
              {isInitialLoading ? "—" : `${activeCount} / ${providers.length}`}
            </p>
          </div>

          <div className="surface-card surface-card-hover rounded-2xl border border-[#064e3b]/10 bg-white px-5 py-4">
            <p className="text-xs font-medium text-[#202b29]/65">
              Enquiries Shared
            </p>
            <p className="mt-1.5 font-serif text-3xl font-semibold tracking-[-0.02em] text-[#064e3b] tabular-nums">
              {isInitialLoading ? "—" : totalLeadsAssigned}
            </p>
          </div>

          <div className="surface-card surface-card-hover rounded-2xl border border-[#064e3b]/10 bg-white px-5 py-4">
            <p className="text-xs font-medium text-[#202b29]/65">
              Monthly Capacity Left
            </p>
            <p className="mt-1.5 font-serif text-3xl font-semibold tracking-[-0.02em] text-[#078344] tabular-nums">
              {isInitialLoading ? "—" : totalRemainingCapacity}
            </p>
          </div>

          <div
            className={`surface-card surface-card-hover rounded-2xl border px-5 py-4 ${
              pendingCount > 0
                ? "border-[#f59e0b]/45 bg-[#fef6e7]"
                : "border-[#064e3b]/10 bg-white"
            }`}
          >
            <p
              className={`text-xs font-medium ${
                pendingCount > 0 ? "text-[#b45309]" : "text-[#202b29]/65"
              }`}
            >
              Waiting for a Match
            </p>
            <p
              className={`mt-1.5 font-serif text-3xl font-semibold tracking-[-0.02em] tabular-nums ${
                pendingCount > 0 ? "text-[#b45309]" : "text-[#064e3b]"
              }`}
            >
              {isInitialLoading ? "—" : pendingCount}
            </p>
          </div>
        </section>

        {/* Main Workspace */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Provider List — independently scrollable inside fixed-max-height card */}
          <aside className="lg:col-span-4" aria-label="Providers">
            <div className="surface-card-lg flex max-h-[360px] flex-col overflow-hidden rounded-2xl border border-[#064e3b]/12 bg-white sm:max-h-[420px] lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-116px)]">
              <div className="shrink-0 flex items-center justify-between border-b border-[#064e3b]/10 bg-[#fffcf5] px-4 py-3.5">
                <h2 className="font-serif text-lg font-semibold text-[#064e3b]">
                  Providers ({providers.length || 8})
                </h2>
                <span className="text-xs font-medium text-[#202b29]/55">
                  Scroll · click to view
                </span>
              </div>

              {isInitialLoading ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-24 animate-pulse rounded-xl bg-[#eef6ee]/70"
                      aria-hidden="true"
                    />
                  ))}
                </div>
              ) : providers.length === 0 ? (
                <p className="p-6 text-sm text-[#202b29]/60">
                  No providers found.
                </p>
              ) : (
                <ul className="provider-scroll min-h-0 flex-1 divide-y divide-[#064e3b]/8 overflow-y-auto overscroll-contain">
                  {providers.map((provider) => {
                    const isSelected = selectedProvider?.id === provider.id;
                    const percent = getQuotaPercent(
                      provider.monthlyQuotaUsed,
                      provider.monthlyQuota
                    );
                    const barColor = getQuotaBarColor(
                      provider.monthlyQuotaUsed,
                      provider.monthlyQuota
                    );

                    return (
                      <li key={provider.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectProvider(provider.id)}
                          aria-pressed={isSelected}
                          className={`w-full border-l-4 px-4 py-3.5 text-left transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#078344] ${
                            isSelected
                              ? "border-l-[#078344] bg-[#ecf7f0]"
                              : "border-l-transparent bg-white hover:bg-[#f4f9f4]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-sm font-semibold text-[#064e3b]">
                              {provider.name}
                              {isSelected && (
                                <span
                                  className="rounded bg-[#064e3b] px-1.5 py-0.5 text-[10px] font-medium text-white"
                                >
                                  Selected
                                </span>
                              )}
                            </span>
                            <StatusBadge provider={provider} />
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {provider.services.map((service) => (
                              <span
                                key={service.id}
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                  isSelected
                                    ? "border-[#064e3b]/20 bg-white text-[#064e3b]"
                                    : "border-[#064e3b]/10 bg-[#fffcf5] text-[#202b29]/75"
                                }`}
                              >
                                {service.name}
                              </span>
                            ))}
                          </div>

                          <div className="mt-3 flex items-center justify-between text-xs text-[#202b29]/75 tabular-nums">
                            <span>
                              Received:{" "}
                              <strong className="font-semibold text-[#064e3b]">
                                {provider.totalLeadsReceived}
                              </strong>
                            </span>
                            <span>
                              Limit:{" "}
                              <strong className="font-semibold text-[#064e3b]">
                                {provider.monthlyQuota}
                              </strong>{" "}
                              ·{" "}
                              <strong className="font-semibold text-[#078344]">
                                {provider.remainingQuota} left
                              </strong>
                            </span>
                          </div>

                          <div
                            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#e6efe6]"
                            role="progressbar"
                            aria-label={`${provider.name} monthly capacity used`}
                            aria-valuenow={provider.monthlyQuotaUsed}
                            aria-valuemin={0}
                            aria-valuemax={provider.monthlyQuota}
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* Selected Provider Details & Enquiry Table */}
          <section className="lg:col-span-8" aria-label="Selected provider enquiries">
            <div className="surface-card-lg overflow-hidden rounded-2xl border border-[#064e3b]/12 bg-white">
              {selectedProvider && (
                <div className="border-b border-[#064e3b]/10 px-5 py-5 sm:px-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-serif text-2xl font-semibold tracking-[-0.02em] text-[#064e3b]">
                          {selectedProvider.name}
                        </h2>
                        <StatusBadge provider={selectedProvider} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-[#202b29]/65">
                          Services offered:
                        </span>
                        {selectedProvider.services.map((service) => (
                          <span
                            key={service.id}
                            className="rounded-md border border-[#064e3b]/15 bg-[#fffcf5] px-2 py-0.5 text-xs font-medium text-[#064e3b]"
                          >
                            {service.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="w-full rounded-xl border border-[#064e3b]/12 bg-[#fffcf5] px-4 py-3 sm:w-64">
                      <div className="flex items-baseline justify-between text-xs tabular-nums">
                        <span className="font-medium text-[#202b29]/70">
                          Monthly capacity
                        </span>
                        <span className="font-semibold text-[#064e3b]">
                          {selectedProvider.monthlyQuotaUsed} /{" "}
                          {selectedProvider.monthlyQuota} used
                        </span>
                      </div>
                      <div
                        className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#e6efe6]"
                        role="progressbar"
                        aria-label={`${selectedProvider.name} monthly limit`}
                        aria-valuenow={selectedProvider.monthlyQuotaUsed}
                        aria-valuemin={0}
                        aria-valuemax={selectedProvider.monthlyQuota}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${getQuotaBarColor(
                            selectedProvider.monthlyQuotaUsed,
                            selectedProvider.monthlyQuota
                          )}`}
                          style={{
                            width: `${getQuotaPercent(
                              selectedProvider.monthlyQuotaUsed,
                              selectedProvider.monthlyQuota
                            )}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1.5 flex items-center justify-between text-[11px] text-[#202b29]/65 tabular-nums">
                        <span>
                          {selectedProvider.remainingQuota} remaining
                        </span>
                        <span>
                          {selectedProvider.totalLeadsReceived} received
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Search & Filter Toolbar */}
              <div className="flex flex-col gap-3 border-b border-[#064e3b]/10 bg-[#fffcf5] px-5 py-3.5 sm:flex-row sm:items-center sm:px-6">
                <div className="relative flex-1">
                  <label htmlFor="lead-search" className="sr-only">
                    Search by customer name or phone number
                  </label>
                  <svg
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#064e3b]/45"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="M21 21l-4.35-4.35" />
                  </svg>
                    <input
                      id="lead-search"
                      type="search"
                      value={searchInput}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      placeholder="Search by customer name or phone number"
                      className="block w-full rounded-xl border border-[#064e3b]/20 bg-white py-2.5 pr-3.5 pl-10 text-sm text-[#202b29] shadow-xs placeholder:text-[#202b29]/45 transition-[border-color,box-shadow] duration-150 focus:border-[#078344] focus:outline-none focus:ring-4 focus:ring-[#078344]/15"
                    />
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative w-full sm:w-44">
                    <label htmlFor="service-filter" className="sr-only">
                      Filter by service
                    </label>
                    <select
                      id="service-filter"
                      value={serviceFilter}
                      onChange={(e) => handleServiceChange(e.target.value)}
                      className="block w-full appearance-none rounded-xl border border-[#064e3b]/20 bg-white py-2.5 pr-9 pl-3.5 text-sm text-[#202b29] shadow-xs transition-[border-color,box-shadow] duration-150 focus:border-[#078344] focus:outline-none focus:ring-4 focus:ring-[#078344]/15"
                    >
                      <option value="all">All Services</option>
                      {selectedProvider?.services.map((service) => (
                        <option key={service.id} value={service.slug}>
                          {service.name}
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

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="shrink-0 rounded-xl border border-[#064e3b]/20 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#064e3b] transition-colors hover:bg-[#eef6ee]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Enquiry Table / Mobile List */}
              <div
                className={`transition-opacity ${
                  isSwitching ? "opacity-70" : "opacity-100"
                }`}
              >
                {isInitialLoading ? (
                  <div className="space-y-3 p-6">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-14 rounded-xl bg-[#eef6ee]/60"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                ) : !data || data.leads.length === 0 ? (
                  <div className="flex flex-col items-center px-6 py-14 text-center">
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#064e3b]/15 bg-[#eef6ee] text-[#078344]"
                      aria-hidden="true"
                    >
                      {hasActiveFilters ? (
                        <svg
                          className="h-5 w-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="11" cy="11" r="7" />
                          <path d="M21 21l-4.35-4.35" />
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
                          <path d="M4 6h16v12H4z" />
                          <path d="M4 13h4l2 2h4l2-2h4" />
                        </svg>
                      )}
                    </span>
                    <p className="mt-3 font-serif text-lg font-semibold text-[#064e3b]">
                      {hasActiveFilters
                        ? "No matching enquiries"
                        : `No enquiries for ${selectedProvider?.name ?? "this provider"} yet`}
                    </p>
                    <p className="mt-1 max-w-sm text-sm text-[#202b29]/65">
                      {hasActiveFilters
                        ? "Try a different customer name, phone number, or service filter."
                        : "Enquiries shared with this provider will appear here automatically."}
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="mt-4 inline-flex items-center rounded-xl border border-[#064e3b]/20 bg-white px-4 py-2 text-xs font-semibold text-[#064e3b] hover:bg-[#eef6ee]"
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#064e3b]/12 bg-white text-[11px] font-semibold uppercase tracking-[0.06em] text-[#064e3b]/70">
                            <th scope="col" className="px-6 py-3.5">
                              Customer
                            </th>
                            <th scope="col" className="px-4 py-3.5">
                              Phone
                            </th>
                            <th scope="col" className="px-4 py-3.5">
                              City
                            </th>
                            <th scope="col" className="px-4 py-3.5">
                              Service
                            </th>
                            <th scope="col" className="px-4 py-3.5 min-w-[200px]">
                              What They Need
                            </th>
                            <th scope="col" className="px-6 py-3.5 text-right">
                              Received
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#064e3b]/8">
                          {data.leads.map((lead) => (
                            <tr
                              key={lead.assignmentId}
                              className="align-top transition-colors hover:bg-[#fffcf5]"
                            >
                              <td className="px-6 py-4 font-semibold text-[#064e3b] break-words">
                                {lead.customerName}
                              </td>
                              <td className="whitespace-nowrap px-4 py-4 font-mono text-xs text-[#202b29]/80 tabular-nums">
                                {lead.mobileNumber}
                              </td>
                              <td className="whitespace-nowrap px-4 py-4 text-[#202b29]/85">
                                {lead.city}
                              </td>
                              <td className="whitespace-nowrap px-4 py-4">
                                <span className="inline-flex rounded-md border border-[#a3d941]/55 bg-[#eef6e2] px-2 py-0.5 text-xs font-medium text-[#064e3b]">
                                  {lead.service.name}
                                </span>
                              </td>
                              <td className="max-w-xs px-4 py-4 text-[#202b29]/80">
                                <p className="line-clamp-3 leading-relaxed">
                                  {lead.description}
                                </p>
                              </td>
                              <td className="whitespace-nowrap px-6 py-4 text-right text-xs text-[#202b29]/60 tabular-nums">
                                {formatDateTime(lead.assignedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Stacked Cards */}
                    <ul className="divide-y divide-[#064e3b]/8 md:hidden">
                      {data.leads.map((lead) => (
                        <li key={lead.assignmentId} className="px-5 py-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-[#064e3b]">
                                {lead.customerName}
                              </p>
                              <p className="mt-0.5 font-mono text-xs text-[#202b29]/70 tabular-nums">
                                {lead.mobileNumber} · {lead.city}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-md border border-[#a3d941]/55 bg-[#eef6e2] px-2 py-0.5 text-[11px] font-medium text-[#064e3b]">
                              {lead.service.name}
                            </span>
                          </div>
                          <p className="mt-2.5 text-sm leading-relaxed text-[#202b29]/80">
                            {lead.description}
                          </p>
                          <p className="mt-2 text-xs text-[#202b29]/55 tabular-nums">
                            Received {formatDateTime(lead.assignedAt)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>

              {/* Pagination Footer */}
              {pagination && pagination.totalItems > 0 && (
                <div className="flex flex-col gap-3 border-t border-[#064e3b]/10 bg-[#fffcf5] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <p className="text-xs text-[#202b29]/70 tabular-nums">
                    Showing{" "}
                    <strong className="font-semibold text-[#064e3b]">
                      {startItem}–{endItem}
                    </strong>{" "}
                    of{" "}
                    <strong className="font-semibold text-[#064e3b]">
                      {pagination.totalItems}
                    </strong>{" "}
                    {pagination.totalItems === 1 ? "enquiry" : "enquiries"}
                  </p>

                  <div className="flex items-center gap-2">
                    <span className="mr-1 text-xs text-[#202b29]/60 tabular-nums">
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                      <button
                        type="button"
                        disabled={!pagination.hasPreviousPage}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="btn-secondary-elevated rounded-xl border border-[#064e3b]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#064e3b] hover:bg-[#eef6ee] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={!pagination.hasNextPage}
                        onClick={() => setPage((p) => p + 1)}
                        className="btn-secondary-elevated rounded-xl border border-[#064e3b]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#064e3b] hover:bg-[#eef6ee] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                      >
                        Next
                      </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
