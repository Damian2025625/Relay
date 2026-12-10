"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Loader2, CheckCircle2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSubmitted(true);
      } else {
        setError(data.error || "Failed to send reset link. Please try again.");
      }
    } catch {
      setError("Something went wrong. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }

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
        Enter your email and we&apos;ll send you a link to reset your password.
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-600 dark:border-red-900/30 dark:bg-red-950/30 dark:text-red-400">
          {error}
        </div>
      )}

      {submitted ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-[14px] font-semibold text-emerald-900 dark:text-emerald-300">
                Check your inbox
              </p>
              <p className="mt-1 text-[13px] text-emerald-800/80 dark:text-emerald-400/80 leading-relaxed">
                If an account exists for <strong className="text-emerald-950 dark:text-emerald-200">{email}</strong>, you will receive an email with instructions to reset your password.
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-emerald-200/60 dark:border-emerald-900/30 flex justify-between items-center text-[12px]">
            <span className="text-muted">Didn&apos;t get the email?</span>
            <button
              type="button"
              onClick={() => { setSubmitted(false); }}
              className="font-medium text-brand hover:underline"
            >
              Try another email
            </button>
          </div>
        </div>
      ) : (
        <form className="mt-6 flex flex-col gap-3.5" onSubmit={handleSubmit}>
          {/* Email */}
          <div>
            <label htmlFor="email" className="block text-[13px] font-semibold text-ink">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
              className="mt-1.5 w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading || !email.trim()}
            className="mt-0.5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Mail size={15} />}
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
