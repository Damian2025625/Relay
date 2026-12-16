"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Lock, Eye, EyeOff, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/Skeleton";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  if (!token) {
    return (
      <div className="text-center py-6">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 mb-4">
          <AlertCircle size={24} />
        </div>
        <h1 className="text-[20px] font-bold text-ink">Missing reset link</h1>
        <p className="mt-2 text-[14px] text-muted max-w-sm mx-auto">
          No reset token was found in the link. Please request a new password reset email.
        </p>
        <Link
          href="/forgot-password"
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700"
        >
          Request reset link
        </Link>
      </div>
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSuccess(true);
      } else {
        setError(data.error || "Failed to reset password. The link may have expired.");
      }
    } catch {
      setError("Something went wrong. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="text-center py-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 mb-4">
          <CheckCircle2 size={26} />
        </div>
        <h1 className="text-[22px] font-bold text-ink">Password reset successful</h1>
        <p className="mt-2 text-[14px] text-muted max-w-sm mx-auto leading-relaxed">
          Your password has been securely updated. You can now sign in with your new password.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700"
        >
          Sign in to Relay
        </Link>
      </div>
    );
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
        Create new password
      </h1>
      <p className="mt-1.5 text-[14px] text-muted">
        Your new password must be at least 8 characters long.
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-600 dark:border-red-900/30 dark:bg-red-950/30 dark:text-red-400">
          {error}
        </div>
      )}

      <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
        {/* New Password */}
        <div>
          <label htmlFor="new-password" className="block text-[13px] font-semibold text-ink">
            New password
          </label>
          <div className="relative mt-1.5">
            <input
              id="new-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={8}
              className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 pr-10 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-ink"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* Confirm Password */}
        <div>
          <label htmlFor="confirm-password" className="block text-[13px] font-semibold text-ink">
            Confirm new password
          </label>
          <div className="relative mt-1.5">
            <input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={8}
              className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 pr-10 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>
          {password && confirmPassword && password !== confirmPassword && (
            <p className="mt-1 text-[12px] text-red-500">Passwords do not match</p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !password || password.length < 8 || password !== confirmPassword}
          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />}
          Reset password
        </button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[440px] space-y-4 px-6 py-12">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
          <div className="space-y-3 rounded-xl border border-line bg-card p-5">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}

