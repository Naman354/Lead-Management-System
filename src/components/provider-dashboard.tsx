"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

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
  if (ratio >= 0.8) return "bg-amber-500";
  return "bg-teal-700";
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
      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
        Inactive
      </span>
    );
  }
  if (provider.remainingQuota === 0) {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
        Quota Full
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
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

  // Debounce search typing slightly so filtering feels crisp without extra requests.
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

  // Fetch immediately whenever query parameters change.
  useEffect(() => {
    void fetchDashboard({ showSwitchingState: hasLoadedOnceRef.current });
  }, [fetchDashboard]);

  // Poll every 3 seconds without full-page reloads or flashing.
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
    providers.find((p) => p.id === (data?.selectedProviderId ?? selectedProviderId)) ??
    providers[0] ??
    null;

  const activeCount = providers.filter((p) => p.isActive).length;
  const totalLeadsAssigned = providers.reduce((sum, p) => sum + p.totalLeadsReceived, 0);
  const totalRemainingCapacity = providers.reduce((sum, p) => sum + p.remainingQuota, 0);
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
                Operations Dashboard
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div
              className="flex items-center gap-2 text-xs text-slate-500"
              aria-live="polite"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  errorMessage ? "bg-amber-500" : "bg-emerald-500"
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

            <Link
              href="/request-service"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 sm:text-sm"
            >
              New Enquiry
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex flex-col gap-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>
              <strong className="font-semibold">Live refresh issue:</strong>{" "}
              {errorMessage}
            </span>
            <button
              type="button"
              onClick={() => void fetchDashboard({ showSwitchingState: true })}
              className="self-start text-xs font-semibold text-amber-900 underline hover:text-amber-700 sm:self-auto"
            >
              Retry now
            </button>
          </div>
        )}

        {/* Top Summary Strip */}
        <section
          aria-label="Dashboard summary"
          className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
        >
          <div className="rounded-xl border border-slate-200/90 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Active Providers</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {isInitialLoading ? "—" : `${activeCount} / ${providers.length}`}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Leads Assigned</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {isInitialLoading ? "—" : totalLeadsAssigned}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Remaining Quota</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {isInitialLoading ? "—" : totalRemainingCapacity}
            </p>
          </div>
          <div
            className={`rounded-xl border p-4 ${
              pendingCount > 0
                ? "border-amber-200 bg-amber-50/70"
                : "border-slate-200/90 bg-white"
            }`}
          >
            <p
              className={`text-xs font-medium ${
                pendingCount > 0 ? "text-amber-800" : "text-slate-500"
              }`}
            >
              Pending Allocation
            </p>
            <p
              className={`mt-1.5 text-2xl font-semibold tracking-tight tabular-nums ${
                pendingCount > 0 ? "text-amber-900" : "text-slate-900"
              }`}
            >
              {isInitialLoading ? "—" : pendingCount}
            </p>
          </div>
        </section>

        {/* Main Workspace */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Provider Directory */}
          <aside className="lg:col-span-4" aria-label="Providers">
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Providers ({providers.length || 8})
                </h2>
                <span className="text-xs text-slate-500">Auto-updates · 3s</span>
              </div>

              {isInitialLoading ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-20 rounded-lg bg-slate-100"
                      aria-hidden="true"
                    />
                  ))}
                </div>
              ) : providers.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">No providers found.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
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
                          className={`w-full border-l-2 px-4 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 ${
                            isSelected
                              ? "border-l-teal-700 bg-teal-50/60"
                              : "border-l-transparent bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {provider.name}
                            </span>
                            <StatusBadge provider={provider} />
                          </div>

                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {provider.services.map((service) => (
                              <span
                                key={service.id}
                                className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600"
                              >
                                {service.name}
                              </span>
                            ))}
                          </div>

                          <div className="mt-3 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                            <span>
                              Received:{" "}
                              <strong className="font-semibold text-slate-900">
                                {provider.totalLeadsReceived}
                              </strong>
                            </span>
                            <span>
                              Quota:{" "}
                              <strong className="font-semibold text-slate-900">
                                {provider.monthlyQuotaUsed}/{provider.monthlyQuota}
                              </strong>{" "}
                              <span className="text-slate-400">
                                ({provider.remainingQuota} left)
                              </span>
                            </span>
                          </div>

                          <div
                            className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80"
                            role="progressbar"
                            aria-label={`${provider.name} quota usage`}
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

          {/* Selected Provider Detail & Lead List */}
          <section className="lg:col-span-8" aria-label="Selected provider leads">
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
              {/* Provider Header */}
              {selectedProvider && (
                <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                          {selectedProvider.name}
                        </h1>
                        <StatusBadge provider={selectedProvider} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-slate-500">Services:</span>
                        {selectedProvider.services.map((service) => (
                          <span
                            key={service.id}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                          >
                            {service.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="w-full sm:w-52">
                      <div className="flex items-baseline justify-between text-xs text-slate-600 tabular-nums">
                        <span>Monthly quota</span>
                        <span className="font-semibold text-slate-900">
                          {selectedProvider.monthlyQuotaUsed} /{" "}
                          {selectedProvider.monthlyQuota} used
                        </span>
                      </div>
                      <div
                        className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80"
                        role="progressbar"
                        aria-label={`${selectedProvider.name} monthly quota`}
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
                      <p className="mt-1 text-right text-xs text-slate-500 tabular-nums">
                        {selectedProvider.remainingQuota} remaining ·{" "}
                        {selectedProvider.totalLeadsReceived} total leads
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Filters */}
              <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:items-center sm:px-6">
                <div className="relative flex-1">
                  <label htmlFor="lead-search" className="sr-only">
                    Search by customer name or mobile number
                  </label>
                  <input
                    id="lead-search"
                    type="search"
                    value={searchInput}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Search by customer name or mobile..."
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="service-filter" className="sr-only">
                    Filter by service
                  </label>
                  <select
                    id="service-filter"
                    value={serviceFilter}
                    onChange={(e) => handleServiceChange(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 sm:w-44"
                  >
                    <option value="all">All services</option>
                    {selectedProvider?.services.map((service) => (
                      <option key={service.id} value={service.slug}>
                        {service.name}
                      </option>
                    ))}
                  </select>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Leads Content */}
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
                        className="h-14 rounded-lg bg-slate-100"
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                ) : !data || data.leads.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-800">
                      {hasActiveFilters
                        ? "No matching leads found"
                        : `No leads assigned to ${selectedProvider?.name ?? "this provider"} yet`}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {hasActiveFilters
                        ? "Try adjusting your search query or service filter."
                        : "New enquiries assigned to this provider will appear here automatically."}
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="mt-4 inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-white text-xs font-medium uppercase tracking-wider text-slate-500">
                            <th scope="col" className="px-6 py-3">
                              Customer
                            </th>
                            <th scope="col" className="px-4 py-3">
                              Mobile
                            </th>
                            <th scope="col" className="px-4 py-3">
                              City
                            </th>
                            <th scope="col" className="px-4 py-3">
                              Service
                            </th>
                            <th scope="col" className="px-4 py-3">
                              Requirement
                            </th>
                            <th scope="col" className="px-6 py-3 text-right">
                              Received
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.leads.map((lead) => (
                            <tr
                              key={lead.assignmentId}
                              className="align-top transition-colors hover:bg-slate-50/70"
                            >
                              <td className="px-6 py-4 font-medium text-slate-900">
                                {lead.customerName}
                              </td>
                              <td className="whitespace-nowrap px-4 py-4 font-mono text-xs text-slate-700 tabular-nums">
                                {lead.mobileNumber}
                              </td>
                              <td className="whitespace-nowrap px-4 py-4 text-slate-700">
                                {lead.city}
                              </td>
                              <td className="whitespace-nowrap px-4 py-4">
                                <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                                  {lead.service.name}
                                </span>
                              </td>
                              <td className="max-w-xs px-4 py-4 text-slate-600">
                                <p className="line-clamp-3 leading-relaxed">
                                  {lead.description}
                                </p>
                              </td>
                              <td className="whitespace-nowrap px-6 py-4 text-right text-xs text-slate-500 tabular-nums">
                                {formatDateTime(lead.assignedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Stacked List */}
                    <ul className="divide-y divide-slate-100 md:hidden">
                      {data.leads.map((lead) => (
                        <li key={lead.assignmentId} className="px-5 py-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {lead.customerName}
                              </p>
                              <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                                {lead.mobileNumber} · {lead.city}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {lead.service.name}
                            </span>
                          </div>
                          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                            {lead.description}
                          </p>
                          <p className="mt-2 text-xs text-slate-400 tabular-nums">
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
                <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <p className="text-xs text-slate-600 tabular-nums">
                    Showing{" "}
                    <strong className="font-semibold text-slate-900">
                      {startItem}–{endItem}
                    </strong>{" "}
                    of{" "}
                    <strong className="font-semibold text-slate-900">
                      {pagination.totalItems}
                    </strong>{" "}
                    {pagination.totalItems === 1 ? "lead" : "leads"}
                  </p>

                  <div className="flex items-center gap-2">
                    <span className="mr-1 text-xs text-slate-500 tabular-nums">
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={!pagination.hasPreviousPage}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={!pagination.hasNextPage}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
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
