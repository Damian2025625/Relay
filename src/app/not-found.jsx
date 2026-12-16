import Link from "next/link";
import { MagnifyingGlass, Search, LayoutDashboard } from "lucide-react";

export const metadata = {
  title: "Page not found | Relay",
};

export default function NotFound() {
  return (
    <div className="relative min-h-screen min-h-[100dvh] bg-card text-ink overflow-hidden pt-safe pb-safe">
      {/* Decorative blue gradient background */}
      <div
        aria-hidden
        className="absolute top-0 left-0 right-0 h-[400px] bg-blue-500/10 blur-2xl opacity-80"
      />

      {/* 404 Illustration */}
      <div
        aria-hidden
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
      >
        <img
          src="/images/3D Blue 404 Folder with Magnifying Glass.png"
          alt="Relay 404 illustration - blue folder with magnifying glass"
          className="max-w-[480px] w-full h-auto object-contain mx-auto"
        />
      </div>

      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8">
        <header className="border-b border-line bg-card mb-12 pb-8">
          <div className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between px-5 sm:px-8">
            <Link href="/" className="flex items-center" aria-label="Relay home">
              <img
                src="/images/logo-full-black.png"
                alt="Relay"
                className="h-6 w-auto"
              />
            </Link>
            <div className="flex items-center gap-3">
              <Link
                href="/docs"
                className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
              >
                Docs
              </Link>
              <span className="text-[12px] text-muted/60">·</span>
              <Link
                href="/dashboard"
                className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
              >
                Dashboard
              </Link>
            </div>
          </div>
        </header>

        <main className="flex flex-col items-center gap-6 pt-6">
          <div className="relative w-full max-w-[400px]">
            <p className="absolute -top-2 left-1/2 -translate-x-1/2 text-xs font-medium font-mono text-brand">
              404 · Not found
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-center sm:text-4xl">
              This page doesn&apos;t exist
            </h1>
          </div>

          <p className="text-sm leading-relaxed text-muted">
            The link may be broken or the page may have been moved. Jump back to
            your workspace or check the docs.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-brand px-4 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <LayoutDashboard className="h-4 w-4" />
              Go to Dashboard
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-line bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:border-strong"
            >
              <svg
                className="h-4 w-4 text-muted"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M15 3h4v4h-4V3zm-8 3.4A4.5 4.5 0 0 0 5 11.5v2h14v-2A4.5 4.5 0 0 0 15 8.1zm12-5v18l4-4h-4l-4 4V3z" />
              </svg>
              Back Home
            </Link>
          </div>

          <div className="mt-8 w-full max-w-md text-center">
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-brand"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M19 15.5v-6h-5.2l-2.7 2.2L7 19l1.5-3.5L12 7l4.4 2.2L19 15.5zM5 11.5l-1.1 2.3L12 4l6.8 3.5 1.5-3.2-1.1-2.3zm4.2 5.3l-1.3 2.6h2.6l-1.3-2.6zm5.7 3.2l-2.1 1.5h1.8l-2.1-1.5zm5.8-8l-1.5 2.7h1.8l-1.5-2.7z" />
              </svg>
              <span>Browse Relay Docs</span>
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}