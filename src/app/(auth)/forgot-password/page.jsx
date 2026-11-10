"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <>
      {/* Mobile logo */}
      <div className="mb-10 lg:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo-full-black.png" alt="Relay" className="h-6 w-auto" />
      </div>

      <Link
        href="/login"
        className="mb-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={14} />
        Back to sign in
      </Link>

      <h1 className="text-[24px] font-bold tracking-[-0.01em] text-ink">
        Forgot password?
      </h1>
      <p className="mt-1.5 text-[14px] text-muted">
        Enter your email and we&apos;ll send you a reset link.
      </p>

      {submitted ? (
        <div className="mt-6 rounded-lg border border-green-200 bg-green-50 px-4 py-3.5">
          <p className="text-[13px] font-medium text-green-800">
            Check your inbox. We sent a reset link to your email.
          </p>
        </div>
      ) : (
        <form className="mt-6 flex flex-col gap-3.5" onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }}>
          {/* Email */}
          <div>
            <label htmlFor="email" className="block text-[13px] font-semibold text-ink">
              Email
            </label>
            <input
              id="email"
              type="email"
              placeholder="you@company.com"
              required
              className="mt-1.5 w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="mt-0.5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Mail size={15} />
            Send reset link
          </button>
        </form>
      )}

      {/* Sign up link */}
      <p className="mt-6 text-center text-[14px] text-muted">
        New to Relay?{" "}
        <Link href="/signup" className="font-semibold text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
