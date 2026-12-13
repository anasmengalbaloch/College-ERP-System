"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Lock, Mail, ShieldCheck, UserCheck } from "lucide-react";
import { BRAND_CONFIG, ROLE_LABELS } from "@/config/navigation";
import { loginSchema } from "@/features/auth/schemas";
import { useErp } from "@/features/platform/erp-context";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabaseEnvConfig } from "@/lib/supabase/config";

function getSafeRedirectTarget(): string {
  if (typeof window === "undefined") return "/dashboard";
  const target = new URLSearchParams(window.location.search).get("redirectTo");
  return target && target.startsWith("/") && !target.startsWith("//")
    ? target
    : "/dashboard";
}

export default function LoginPage() {
  const router = useRouter();
  const { login, managedUsers, switchDemoUser } = useErp();
  const isSupabaseLive = getSupabaseEnvConfig().isConfigured;

  const [email, setEmail] = useState("superadmin@quickcampus.online");
  const [password, setPassword] = useState("QuickCampus@2026");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your login details.");
      return;
    }

    setSubmitting(true);
    try {
      if (isSupabaseLive) {
        const supabase = createSupabaseBrowserClient();
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (authError) {
          setError(authError.message);
          return;
        }
      }

      const result = login(parsed.data.email);
      if (!result.ok) {
        setError(result.error ?? "Unable to sign in.");
        return;
      }
      setError(null);
      router.push(getSafeRedirectTarget());
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickPersona = (userId: string) => {
    if (isSupabaseLive) {
      setError("Quick test personas are only available in local mock mode.");
      return;
    }

    const result = switchDemoUser(userId);
    if (!result.ok) {
      setError(result.error ?? "Unable to sign in with selected persona.");
      return;
    }
    setError(null);
    router.push(getSafeRedirectTarget());
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-4xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-900/40">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
            {BRAND_CONFIG.productName} ERP
          </h1>
          <p className="mt-1 text-sm text-slate-300">{BRAND_CONFIG.tagline}</p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-800 bg-white p-6 shadow-2xl sm:p-8 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Platform Sign In
                </h2>
                <p className="text-xs text-slate-500">
                  Phase 3 RBAC & Multi-Tenant Authentication
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                10-Role RBAC
              </span>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Official Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                    placeholder="superadmin@quickcampus.online"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
                    placeholder="Enter password"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700 focus:ring-2 focus:ring-teal-600/30 focus:outline-none disabled:opacity-60"
              >
                {submitting ? "Signing In..." : "Sign In to Workspace"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-500">
              {isSupabaseLive
                ? "Supabase live mode is enabled. Sign in with an assigned account."
                : "Local mock mode is active. No Supabase connection is used."}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-slate-100 shadow-2xl lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <UserCheck className="h-4 w-4 text-teal-400" />
              <h3 className="text-sm font-semibold text-white">
                Quick Test Personas (RBAC Demo)
              </h3>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {isSupabaseLive
                ? "Test personas are disabled while Supabase live mode is enabled."
                : "Click any account to sign in immediately and test role-based menus, guards, and college isolation:"}
            </p>
            <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
              {managedUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleQuickPersona(u.id)}
                  disabled={isSupabaseLive}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-left transition hover:border-teal-500/50 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {u.fullName}{" "}
                      {!u.isActive && (
                        <span className="text-rose-400">(Inactive)</span>
                      )}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {u.institutionName}
                    </p>
                  </div>
                  <span className="ml-2 shrink-0 rounded-md bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-300">
                    {u.roles.map((r) => ROLE_LABELS[r] ?? r).join(" + ")}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          Powered by {BRAND_CONFIG.companyName} • {BRAND_CONFIG.domain}
        </p>
      </div>
    </div>
  );
}
