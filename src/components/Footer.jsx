import { ArrowRight } from "lucide-react";
import Link from "next/link";

const socials = [
  {
    label: "GitHub",
    href: "#",
    path: "M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z",
  },
  {
    label: "LinkedIn",
    href: "#",
    path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z",
  },
  {
    label: "X",
    href: "#",
    path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  },
];

// Every href below points at something that actually exists:
//   #features / #integrations are section ids on this page,
//   /docs is the how-to-use guide (shares content with the Ask AI assistant),
//   /privacy#security is the Security section of the privacy policy,
//   Contact is a mailto. "Changelog" is still "#" — there are no releases to
//   list yet; remove the entry or build /changelog when the first ships.
const columns = [
  {
    heading: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Integrations", href: "#integrations" },
      { label: "Docs", href: "/docs" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About", href: "#" },
      { label: "Blog", href: "#" },
      { label: "Careers", href: "#" },
      { label: "Contact", href: "mailto:kanzegwu@gmail.com" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
      { label: "Security", href: "/privacy#security" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-ink">
      <div className="mx-auto w-full max-w-[1200px] px-6">
        {/* Main footer */}
        <div className="grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-5 lg:gap-8">
          {/* Brand + newsletter */}
          <div className="lg:col-span-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-full-white.png"
              alt="Relay"
              className="h-10 w-auto"
            />
            <p className="mt-4 max-w-[280px] text-[15px] leading-6 text-white/50 dark:text-black/50">
              Keep work moving. The real-time task board for teams that ship.
            </p>

            <div className="mt-8">
              <p className="text-[13px] font-semibold text-white dark:text-black">
                Stay in the loop
              </p>
              <div className="mt-3 flex max-w-[320px] items-center gap-2 rounded-xl bg-card/10 p-1.5">
                <input
                  type="email"
                  placeholder="you@company.com"
                  className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-[13px] text-white placeholder:text-white/30 dark:text-black dark:placeholder:text-black/30 focus:outline-none"
                />
                <button
                  type="button"
                  className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-card px-3.5 text-[12px] font-semibold text-ink transition-transform hover:scale-[1.02]"
                >
                  Subscribe
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Link columns */}
          {columns.map((col) => (
            <div key={col.heading}>
              <h4 className="text-[13px] font-bold text-white dark:text-black">{col.heading}</h4>
              <ul className="mt-4 flex flex-col gap-3">
                {col.links.map(({ label, href }) => {
                  const className =
                    "text-[14px] text-white/50 transition-colors hover:text-white dark:text-black/50 dark:hover:text-black";
                  // In-app routes use <Link> for client-side navigation; page
                  // anchors and mailto stay plain <a>.
                  const isInternal = href.startsWith("/");
                  return (
                    <li key={label}>
                      {isInternal ? (
                        <Link href={href} className={className}>
                          {label}
                        </Link>
                      ) : (
                        <a href={href} className={className}>
                          {label}
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 py-6 dark:border-black/10 sm:flex-row">
          <p className="text-[13px] text-white/40 dark:text-black/40">
            © 2026 Relay. All rights reserved.
          </p>
          <div className="flex items-center gap-5">
            {socials.map((social) => (
              <a
                key={social.label}
                href={social.href}
                aria-label={social.label}
                className="text-white/40 transition-colors hover:text-white dark:text-black/40 dark:hover:text-black"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-[18px] w-[18px]">
                  <path d={social.path} />
                </svg>
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
