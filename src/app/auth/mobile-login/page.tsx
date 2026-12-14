"use client";

import React, { useEffect, useState } from "react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function MobileGoogleLoginPage() {
  const [status, setStatus] = useState(() =>
    isSupabaseConfigured()
      ? "Redirecting to Google Sign-In..."
      : "Supabase is not configured."
  );

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    // Cookie survives even if Supabase strips query parameters on redirect
    document.cookie = "mango_mobile_oauth=1; path=/; max-age=600; SameSite=Lax";

    const supabase = createSupabaseBrowserClient();
    void supabase.auth
      .signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?mobile=1`,
        },
      })
      .then(({ error }) => {
        if (error) {
          setStatus(`Google Sign-In failed: ${error.message}`);
        }
      });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6 text-center text-[var(--text-primary)]">
      <div className="max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h1 className="text-base font-semibold">MangoLeads Sign-In</h1>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">{status}</p>
      </div>
    </main>
  );
}
