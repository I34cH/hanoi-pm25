"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Dự báo" },
  { href: "/du-lieu", label: "Dữ liệu" },
  { href: "/phuong-phap", label: "Phương pháp" },
] as const;

export type SiteHeaderProps = {
  activePath?: "/" | "/du-lieu" | "/phuong-phap";
};

export function SiteHeader({ activePath = "/" }: SiteHeaderProps) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    }

    function onPointerDown(ev: PointerEvent) {
      const target = ev.target as Node | null;
      if (
        target &&
        !navRef.current?.contains(target) &&
        !btnRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <header className="relative z-40 border-b border-white/12 bg-bar">
      <div className="mx-auto max-w-[90rem] px-3 md:flex md:items-baseline md:justify-between md:gap-6 md:px-6 xl:px-8">
        <div className="flex min-h-12 items-center justify-between gap-3 md:min-h-[54px]">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center whitespace-nowrap text-lg font-bold tracking-[-0.015em] text-ink no-underline hover:text-ink"
          >
            PM2.5 Hà Nội
          </Link>

          <button
            ref={btnRef}
            type="button"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control border border-white/28 bg-transparent px-3 text-[0.9375rem] font-semibold text-ink hover:bg-white/10 md:hidden"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              className="h-[18px] w-[18px] shrink-0"
            >
              <line x1="3" y1="5" x2="17" y2="5" />
              <line x1="3" y1="10" x2="17" y2="10" />
              <line x1="3" y1="15" x2="17" y2="15" />
            </svg>
            <span>Menu</span>
          </button>
        </div>

        <nav
          ref={navRef}
          id="site-nav"
          aria-label="Điều hướng chính"
          className={`${open ? "flex" : "hidden"} flex-col border-t border-white/12 pb-2.5 pt-1 md:flex md:flex-row md:items-baseline md:gap-2 md:border-t-0 md:p-0`}
        >
          {NAV_ITEMS.map((item) => {
            const isCurrent = item.href === activePath;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={item.href === "/" ? undefined : false}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`inline-flex min-h-11 items-center border-l-[3px] px-2 text-base no-underline md:min-h-[54px] md:border-b-[3px] md:border-l-0 md:px-3 ${
                  isCurrent
                    ? "border-accent font-bold text-ink"
                    : "border-transparent font-medium text-ink-2 hover:text-ink"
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
