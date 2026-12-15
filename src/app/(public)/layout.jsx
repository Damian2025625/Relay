import Link from "next/link";

// Public shell for /terms, /privacy and /docs. Server component: no auth, no
// client JS, statically renderable. Sits outside (app) so it never asks for a
// session. The 1080px measure fits the docs sidebar + article grid; the legal
// pages wrap their own content in max-w-[860px] for a comfortable reading
// line.
export default function LegalLayout({ children }) {
  return (
    <div className="flex min-h-screen min-h-[100dvh] flex-col bg-page">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Relay home">
            {/* One asset, no theme classes: globals.css inverts
                img[src*="logo-full-black"] under .dark, so it reads black on the
                light header and white on the dark one. Swapping to the white asset
                here instead would get inverted back to black by that same rule. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo-full-black.png" alt="Relay" className="h-6 w-auto" />
          </Link>
          <Link
            href="/"
            className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
          >
            Back to Relay
          </Link>
        </div>
      </header>

      <main className="flex-1 px-5 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto w-full max-w-[1080px]">{children}</div>
      </main>

      <footer className="border-t border-line bg-card">
        <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-3 px-5 py-6 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-4">
            <Link href="/terms" className="transition-colors hover:text-ink">
              Terms of Service
            </Link>
            <span aria-hidden="true" className="text-line">
              ·
            </span>
            <Link href="/privacy" className="transition-colors hover:text-ink">
              Privacy Policy
            </Link>
          </div>
          <a href="mailto:kanzegwu@gmail.com" className="transition-colors hover:text-ink">
            kanzegwu@gmail.com
          </a>
        </div>
      </footer>
    </div>
  );
}
