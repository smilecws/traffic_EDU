"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookX, ChartColumn, House, Star, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const navItems: NavItem[] = [
  { href: "/", label: "홈", icon: House },
  { href: "/stats", label: "통계", icon: ChartColumn },
  { href: "/notes", label: "오답노트", icon: BookX },
  { href: "/favorites", label: "즐겨찾기", icon: Star },
];

/**
 * 하단 탭바는 이 네 화면(과 통계 하위)에서만 보인다.
 * 문제 풀이·모의고사·관리자 화면에서는 숨긴다 — 풀다가 잘못 눌러 나가지 않게.
 */
function isTabPath(pathname: string): boolean {
  return navItems.some(({ href }) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`),
  );
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** 모바일 하단 탭바. 불투명 미색 면 + 위쪽 구분선, 현재 탭은 세이지 알약. */
export function BottomNav() {
  const pathname = usePathname();
  if (!isTabPath(pathname)) return null;

  return (
    <>
      {/* 고정 탭바에 내용이 가려지지 않도록 같은 높이만큼 비워 둔다 */}
      <div className="h-20" aria-hidden="true" />
      <nav
        aria-label="주요 메뉴"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4 px-2">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className="flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-xs focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      "inline-flex h-8 w-14 items-center justify-center rounded-full transition-colors",
                      active ? "bg-brand-tint text-brand-deep" : "text-subtle",
                    )}
                  >
                    <Icon size={22} strokeWidth={1.5} aria-hidden />
                  </span>
                  <span
                    className={cn(
                      active ? "font-semibold text-brand-deep" : "text-subtle",
                    )}
                  >
                    {label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
