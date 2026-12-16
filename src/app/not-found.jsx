import Link from "next/link";
import { ArrowLeft, BookOpen, LayoutDashboard } from "lucide-react";

export const metadata = {
  title: "Page not found | Relay",
};

export default function NotFound() {
  return (
    <div className="min-h-screen min-h-[100dvh] bg-card text-ink pt-safe pb-safe">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center" aria-label="Relay home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-full-black.png"
              alt="Relay"
              className="h-6 w-auto"
            />
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/docs"
              className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
            >
              Docs
            </Link>
            <Link
              href="/dashboard"
              className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-5 py-16">
        <div className="flex flex-col items-center text-center">
          {/* 404 Illustration */}
          <div className="mb-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/3D Blue 404 Folder with Magnifying Glass.png"
              alt="404 - Page not found"
              className="h-[240px] w-auto object-contain sm:h-[300px]"
            />
          </div>

          <div className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-xs font-semibold text-brand">
            404 · Not found
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            This page doesn&apos;t exist
          </h1>

          <p className="mt-3 max-w-[500px] text-sm leading-relaxed text-muted">
            The link may be broken or the page may have been moved. Jump back to
            your workspace or check the docs.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-[13px] font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <LayoutDashboard className="h-4 w-4" />
              Go to Dashboard
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-6 text-[13px] font-medium text-ink transition-colors hover:border-strong"
            >
              <ArrowLeft className="h-4 w-4 text-muted" />
              Back Home
            </Link>
          </div>

          <div className="mt-8 border-t border-line pt-6">
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-brand"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Browse Relay Docs</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}