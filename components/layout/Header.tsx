import Link from "next/link";
import { Navigation } from "./Navigation";

/** 앱 제목 + 주요 내비게이션. */
export function Header() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 md:px-6">
        <Link
          href="/"
          className="text-base font-semibold text-foreground transition-colors hover:text-brand-strong"
        >
          초심찾기 도로교통법
        </Link>
        <Navigation />
      </div>
    </header>
  );
}
