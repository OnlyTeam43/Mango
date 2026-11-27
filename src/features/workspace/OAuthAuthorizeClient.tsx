"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { MangoLogo } from "@/components/ui/MangoLogo";
import { PillButton } from "@/components/ui/PillButton";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

export function OAuthAuthorizeClient() {
  const searchParams = useSearchParams();
  const clientId = searchParams.get("client_id") ?? "mcp-client";
  const redirectUri = searchParams.get("redirect_uri") ?? "";
  const state = searchParams.get("state") ?? "";
  const codeChallenge = searchParams.get("code_challenge") ?? "";
  const codeChallengeMethod =
    searchParams.get("code_challenge_method") ?? "S256";
  const scope = searchParams.get("scope") ?? "read write";

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [checkingUser, setCheckingUser] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      void Promise.resolve().then(() => setCheckingUser(false));
      return;
    }
    const supabase = createSupabaseBrowserClient();
    let mounted = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUserEmail(data.user?.email ?? null);
      setCheckingUser(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const nextUrl = `${window.location.pathname}${window.location.search}`;
      document.cookie = `mango_oauth_return=${encodeURIComponent(nextUrl)}; path=/; max-age=600; SameSite=Lax`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
      setSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!redirectUri) {
      setError("Missing redirect_uri in OAuth request.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/oauth/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: clientId,
          redirect_uri: redirectUri,
          code_challenge: codeChallenge,
          code_challenge_method: codeChallengeMethod,
          scope,
          state,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.redirectTo) {
        throw new Error(json.error ?? "Authorization failed.");
      }
      window.location.href = json.redirectTo;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authorization failed.");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
      <GlassCard variant="elevated" radius="xl" padding="lg" className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <MangoLogo size="sm" />
          <span className="inline-flex items-center gap-1 rounded-full bg-[#30D158]/15 px-2.5 py-1 text-[11px] font-semibold text-[#248A3D] dark:text-[#30D158]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            OAuth 2.1 + PKCE
          </span>
        </div>

        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            Connect Mango People MCP
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Client <strong className="text-[var(--text-primary)]">{clientId}</strong> is requesting permission to save research notes, tables, images, CRM leads, and plans into your Mango workspace.
          </p>
        </div>

        <ul className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--text-primary)]">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
            <span>Read &amp; write Notes, Markdown tables, and Shared Files</span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
            <span>Create &amp; update Mango Space CRM leads and plans</span>
          </li>
          <li className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#AF52DE]" aria-hidden="true" />
            <span>Revocable anytime inside Workspace -&gt; Account &amp; MCP</span>
          </li>
        </ul>

        {error && (
          <p className="rounded-xl bg-[#FF375F]/10 px-3 py-2 text-xs text-[#FF375F]">
            {error}
          </p>
        )}

        {checkingUser ? (
          <div className="h-11 animate-pulse rounded-full bg-[var(--bg-canvas)]" />
        ) : !userEmail ? (
          <PillButton
            variant="mango"
            size="md"
            onClick={() => void handleGoogleSignIn()}
            disabled={submitting}
            className="w-full"
          >
            {submitting ? "Redirecting to Google..." : "Sign in with Google to Authorize"}
          </PillButton>
        ) : (
          <div className="space-y-3">
            <p className="text-center text-xs text-[var(--text-secondary)]">
              Signed in as <strong className="text-[var(--text-primary)]">{userEmail}</strong>
            </p>
            <PillButton
              variant="mango"
              size="md"
              onClick={() => void handleApprove()}
              disabled={submitting}
              className="w-full"
            >
              {submitting ? "Connecting..." : "Allow & Connect Mango MCP"}
            </PillButton>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
