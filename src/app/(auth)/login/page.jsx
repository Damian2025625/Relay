"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, Clock, ShieldAlert, AlertTriangle } from "lucide-react";

function isAbsolutePath(path) {
  return path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function LoginContent() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [locked, setLocked] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState(null);

  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/dashboard";

  // Countdown timer for lockout cooldown
  useEffect(() => {
    if (!locked || remainingSeconds <= 0) return;

    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setLocked(false);
          setAttemptsLeft(null);
          setError("Lockout expired. You can try signing in again.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [locked, remainingSeconds]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (locked) return;

    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.locked) {
          setLocked(true);
          setRemainingSeconds(data.remainingSeconds || 60);
          setAttemptsLeft(0);
          setError(data.error || "Too many failed attempts. Account temporarily locked.");
        } else {
          setAttemptsLeft(data.attemptsLeft ?? null);
          setError(data.error || "Invalid email or password.");
        }
        setLoading(false);
        return;
      }

      if (isAbsolutePath(redirect)) {
        router.push(redirect);
      }
    } catch {
      setError("Something went wrong. Please try again.");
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

      <h1 className="text-[24px] font-bold tracking-[-0.01em] text-ink">
        Welcome back
      </h1>
      <p className="mt-1.5 text-[14px] text-muted">
        Sign in to continue to Relay
      </p>

      <form className="mt-6 flex flex-col gap-3.5" onSubmit={handleSubmit}>
        {/* Email */}
        <div>
          <label htmlFor="email" className="block text-[13px] font-semibold text-ink">
            Email
          </label>
          <input
            id="email"
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading || locked}
            required
            className="mt-1.5 w-full rounded-lg border border-line bg-card px-3.5 py-2.5 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>

        {/* Password */}
        <div>
          <label htmlFor="password" className="block text-[13px] font-semibold text-ink">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading || locked}
              required
              className="w-full rounded-lg border border-line bg-card px-3.5 py-2.5 pr-10 text-[14px] text-ink placeholder:text-[#C4C4C4] transition-colors focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              disabled={locked}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-ink disabled:opacity-50"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* Keep me signed in + Forgot */}
        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              disabled={locked}
              className="h-3.5 w-3.5 rounded border-line accent-brand"
            />
            <span className="text-[13px] text-ink">Keep me signed in</span>
          </label>
          <Link href="/forgot-password" className="text-[13px] font-medium text-brand hover:underline">
            Forgot password?
          </Link>
        </div>

        {/* Lockout Banner */}
        {locked && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={18} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
              <div className="flex-1">
                <p className="text-[13px] font-semibold">Account temporarily locked</p>
                <p className="mt-0.5 text-[12px] opacity-90">
                  Too many failed login attempts (3/3). Please wait before trying again:
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="flex h-7 items-center gap-1.5 rounded-lg bg-red-100 px-2.5 text-[12.5px] font-bold text-red-700 dark:bg-red-900/60 dark:text-red-300">
                    <Clock size={13} className="animate-spin" />
                    {Math.floor(remainingSeconds / 60)}:{(remainingSeconds % 60).toString().padStart(2, "0")}
                  </span>
                  <span className="text-[11.5px] font-medium opacity-80">
                    {remainingSeconds} second{remainingSeconds === 1 ? "" : "s"} remaining
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Attempts remaining warning */}
        {!locked && attemptsLeft !== null && attemptsLeft > 0 && error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-[13px] font-medium">{error}</p>
            </div>
          </div>
        )}

        {/* Standard feedback message */}
        {!locked && (!attemptsLeft || attemptsLeft === 0) && error && (
          <p className={`text-[13px] ${error.includes("expired") ? "font-medium text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
            {error}
          </p>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || locked}
          className="mt-0.5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading && <Loader2 size={15} className="animate-spin" />}
          {locked ? (
            <>
              <Clock size={15} className="animate-pulse" />
              Locked ({remainingSeconds}s)
            </>
          ) : loading ? (
            "Signing in..."
          ) : (
            "Sign In"
          )}
        </button>
      </form>

      {/* Divider */}
      <div className="my-4 flex items-center gap-4">
        <div className="h-px flex-1 bg-line" />
        <span className="text-[12px] text-muted">or</span>
        <div className="h-px flex-1 bg-line" />
      </div>

      {/* Social */}
      <div className="flex gap-3">
        <a
          href="/api/auth/google"
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-card py-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
        >
          <GoogleIcon />
          Google
        </a>
        <a
          href="/api/auth/github"
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-card py-2.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
        >
          <GithubIcon />
          GitHub
        </a>
      </div>

      {/* Sign up link */}
      <p className="mt-6 text-center text-[14px] text-muted">
        New to Relay?{" "}
        <Link href="/signup" className="font-semibold text-brand hover:underline">
          Create an account
        </Link>
      </p>

      {/* Legal */}
      <p className="mt-4 text-center text-[12px] leading-5 text-muted">
        By continuing you agree to our{" "}
        <Link href="/terms" className="font-medium text-brand hover:underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-medium text-brand hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
