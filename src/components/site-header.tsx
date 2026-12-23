"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/request-service", label: "Request a Service" },
  { href: "/dashboard", label: "Provider Dashboard" },
] as const;

interface SiteHeaderProps {
  rightSlot?: ReactNode;
}

export function ProwiderLogo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#064e3b] text-white shadow-xs transition-colors group-hover:bg-[#078344]"
        aria-hidden="true"
      >
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 17c4-1 7-4 8-8 1-3 3-4 6-4-1 6-5 11-11 12" />
          <circle cx="5.5" cy="17" r="1.75" fill="#a3d941" stroke="none" />
          <circle cx="18.5" cy="6" r="1.75" fill="#f59e0b" stroke="none" />
        </svg>
      </span>
      <span className="font-serif text-[21px] font-semibold tracking-[-0.02em] text-[#064e3b]">
        Prowider
      </span>
    </span>
  );
}

export function SiteHeader({ rightSlot }: SiteHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b border-[#064e3b]/10 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[68px] flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
          <div className="flex items-center gap-7">
            <Link
              href="/"
              className="group rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#078344]/30"
            >
              <ProwiderLogo />
            </Link>

            <nav
              aria-label="Main navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#078344]/30 ${
                      isActive
                        ? "bg-[#e7f4ec] text-[#064e3b]"
                        : "text-[#202b29]/75 hover:bg-[#064e3b]/5 hover:text-[#064e3b]"
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span
                        className="absolute right-3 bottom-0.5 left-3 h-0.5 rounded-full bg-[#078344]"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {rightSlot && <div className="flex items-center gap-3">{rightSlot}</div>}
        </div>

        {/* Mobile / tablet compact navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-1.5 border-t border-[#064e3b]/8 py-2 md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex-1 rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-[#e7f4ec] text-[#064e3b] ring-1 ring-[#078344]/20"
                    : "text-[#202b29]/75 hover:bg-[#064e3b]/5 hover:text-[#064e3b]"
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
