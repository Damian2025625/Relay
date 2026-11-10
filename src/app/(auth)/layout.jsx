"use client";

import { motion } from "framer-motion";
import { usePathname } from "next/navigation";

export default function AuthLayout({ children }) {
  const pathname = usePathname();
  const isSignup = pathname === "/signup";
  const isForgot = pathname === "/forgot-password";
  const isVerify = pathname === "/verify";
  const isWorkspace = pathname === "/workspace";
  const brandLeft = !isSignup;

  return (
    <div className="flex min-h-screen min-h-[100dvh] overflow-y-auto bg-card">
      {/* Brand panel — slides left/right */}
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 220, damping: 28, mass: 1.1 }}
        className={`relative hidden overflow-hidden bg-[#F0F2F5] dark:bg-[#0d0d0d] lg:block lg:w-[45%] ${
          brandLeft ? "order-1" : "order-2"
        }`}
      >
        {/* Background image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/auth-baton.jpeg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />

        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.35 }}
          className="relative z-10 flex h-full flex-col justify-between px-12 py-12"
        >
          <div>
            <motion.h2
              className="text-[36px] font-bold leading-[1.15] tracking-[-0.02em] text-ink"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
            >
              {isSignup ? (
                <>
                  Start moving
                  <br />
                  work forward.
                </>
              ) : isForgot ? (
                <>
                  Don&apos;t worry,
                  <br />
                  it happens.
                </>
              ) : isVerify ? (
                <>
                  Almost there.
                  <br />
                  Keep moving.
                </>
              ) : isWorkspace ? (
                <>
                  Pass the work.
                  <br />
                  Move forward.
                </>
              ) : (
                <>
                  Pass the work.
                  <br />
                  Move forward.
                </>
              )}
            </motion.h2>
            <motion.p
              className="mt-4 max-w-[340px] text-[14px] leading-6 text-muted"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
            >
              {isSignup
                ? "Join teams that ship faster with real-time collaboration. Your first board is ready in seconds."
                : isForgot
                ? "We'll help you get back into your account so you can keep work moving."
                : isVerify
                ? "Enter the code we sent to your email to activate your account."
                : isWorkspace
                ? "The real-time task board for teams that ship. Sign in and pick up where your team left off."
                : "The real-time task board for teams that ship. Sign in and pick up where your team left off."}
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.55 }}
            className="flex items-end justify-end"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo-full-black.png" alt="Relay" className="h-6 w-auto" />
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Form panel */}
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 220, damping: 28, mass: 1.1 }}
        className="flex w-full min-h-screen min-h-[100dvh] flex-col items-center justify-center px-6 py-8 pt-[max(2rem,calc(env(safe-area-inset-top)+1rem))] pb-[max(2rem,calc(env(safe-area-inset-bottom)+1rem))] lg:w-[55%]"
        style={{ order: brandLeft ? 2 : 1 }}
      >
        <motion.div
          key={pathname}
          initial={{ opacity: 0, x: brandLeft ? 20 : -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="w-full max-w-[400px]"
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  );
}
