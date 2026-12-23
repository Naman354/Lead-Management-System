"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const NAV_ITEMS = [
  { href: "/request-service", label: "Request a Service" },
  { href: "/dashboard", label: "Provider Dashboard" },
] as const;

interface SiteHeaderProps {
  rightSlot?: ReactNode;
}

export function SiteHeader({ rightSlot }: SiteHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/90 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
          <div className="flex items-center gap-6">
            <Link
              href="/request-service"
              className="group inline-flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14534b]/30"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#14534b] text-white transition-colors group-hover:bg-[#0f3f39]"
                aria-hidden="true"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="5.5" cy="10" r="2.25" />
                  <circle cx="14.5" cy="5.5" r="2" />
                  <circle cx="14.5" cy="14.5" r="2" />
                  <path d="M7.6 8.9l5-2.5M7.6 11.1l5 2.5" />
                </svg>
              </span>
              <span className="text-[17px] font-semibold tracking-[-0.02em] text-stone-900">
                Prowider
              </span>
            </Link>

            <nav aria-label="Main navigation" className="hidden items-center gap-1 sm:flex">
              {NAV_ITEMS.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href === "/request-service" && pathname === "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#14534b]/30 ${
                      isActive
                        ? "bg-[#eef5f3] text-[#14534b]"
                        : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {rightSlot && <div className="flex items-center gap-3">{rightSlot}</div>}
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-1.5 border-t border-stone-100 py-2 sm:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href === "/request-service" && pathname === "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex-1 rounded-lg px-3 py-1.5 text-center text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-[#eef5f3] text-[#14534b]"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
