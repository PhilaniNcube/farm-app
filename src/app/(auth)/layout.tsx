import * as React from "react";
import Link from "next/link";
import { Sprout, ArrowLeft } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh w-full flex-col justify-between bg-surface text-ink-strong">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between p-4 sm:p-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-night text-white">
            <Sprout className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight">AgriPulse</span>
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-ink transition-colors hover:text-ink-strong"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <footer className="mx-auto w-full max-w-6xl border-t border-line p-4 text-xs text-muted sm:p-6">
        <p>© 2026 AgriPulse. All rights reserved.</p>
      </footer>
    </div>
  );
}
