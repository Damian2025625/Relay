"use client";

import { useEffect, useState, use, Suspense } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Skeleton } from "@/components/Skeleton";

function InviteContent({ token }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/invite/${token}`);
        if (!res.ok) {
          setError("This invite link is invalid or has expired.");
          setLoading(false);
          return;
        }
        const info = await res.json();
        setData(info);

        // Already an active member → go to dashboard
        if (info.status === "active" && info.loggedIn) {
          router.push("/dashboard");
          return;
        }

        // Logged in and email matches → auto-accept
        if (info.loggedIn && info.userEmail && info.userEmail.toLowerCase() === info.email.toLowerCase()) {
          const acceptRes = await fetch(`/api/invite/${token}`, { method: "POST" });
          if (acceptRes.ok) {
            router.push("/dashboard");
            return;
          }
        }

        // Has account but not logged in → login
        if (info.hasAccount && !info.loggedIn) {
          router.push(`/login?redirect=/invite/${token}`);
          return;
        }

        // No account → signup with email prefilled
        if (!info.hasAccount) {
          router.push(`/signup?email=${encodeURIComponent(info.email)}&redirect=/invite/${token}`);
          return;
        }

        // Logged in but email doesn't match → show accept screen (will error on accept)
        setLoading(false);
      } catch {
        setError("Something went wrong. Please try again.");
        setLoading(false);
      }
    }
    load();
  }, [token, router]);

  async function handleAccept() {
    setAccepting(true);
    try {
      const res = await fetch(`/api/invite/${token}`, { method: "POST" });
      const result = await res.json();

      if (!res.ok) {
        setError(result.error || "Failed to accept invite.");
        setAccepting(false);
        return;
      }

      router.push("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
      setAccepting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-card px-6">
        <div className="w-full max-w-[440px] space-y-4">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-64" />
          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-card">
        <div className="text-center">
          <h1 className="text-[24px] font-bold text-ink">Invite not found</h1>
          <p className="mt-2 text-[14px] text-muted">{error}</p>
          <Link href="/" className="mt-6 inline-block text-[14px] font-medium text-brand hover:underline">
            Go to Relay
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-card">
      <div className="w-full max-w-[400px] text-center px-6">
        <h1 className="text-[24px] font-bold text-ink">
          Join {data?.workspaceName}
        </h1>
        <p className="mt-2 text-[14px] text-muted">
          You&apos;ve been invited to join this workspace.
        </p>

        <button
          onClick={handleAccept}
          disabled={accepting}
          className="mt-8 w-full rounded-lg bg-brand py-3 text-[14px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          {accepting ? "Joining..." : "Accept invitation"}
        </button>

        <button
          onClick={() => router.push("/dashboard")}
          className="mt-3 w-full text-[13px] text-muted transition-colors hover:text-ink"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}

function InviteWrapper({ paramsPromise }) {
  const { token } = use(paramsPromise);
  return <InviteContent token={token} />;
}

export default function InvitePage({ params }) {
  return (
    <Suspense>
      <InviteWrapper paramsPromise={params} />
    </Suspense>
  );
}
