"use client";

import React, { useState } from "react";
import {
  Check,
  Cloud,
  Copy,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { PillButton } from "@/components/ui/PillButton";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

export type SyncStatus =
  | "local"
  | "syncing"
  | "synced"
  | "migration-required"
  | "error";

interface McpKeyRow {
  id: string;
  label: string;
  token_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  created_at: string;
}

interface WorkspaceAuthIntegrationsModalProps {
  open: boolean;
  onClose: () => void;
  userEmail: string | null;
  isPro?: boolean;
  syncStatus: SyncStatus;
  onSyncCompleted: () => Promise<void>;
  onPullCloud: () => Promise<void>;
  onPushCloud: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function WorkspaceAuthIntegrationsModal({
  open,
  onClose,
  userEmail,
  isPro = false,
  syncStatus,
  onSyncCompleted,
  onPullCloud,
  onPushCloud,
  onSignOut,
}: WorkspaceAuthIntegrationsModalProps) {
  const [tab, setTab] = useState<"account" | "mcp">("account");
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "magic">(
    "signin"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // MCP keys state
  const [keys, setKeys] = useState<McpKeyRow[]>([]);
  const [keysLoaded, setKeysLoaded] = useState(false);
  const [keysMigrationNeeded, setKeysMigrationNeeded] = useState(false);
  const [keyLabel, setKeyLabel] = useState("");
  const [creatingKey, setCreatingKey] = useState(false);
  const [newRawToken, setNewRawToken] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://mangoleads.vercel.app";
  const mcpUrl = `${origin}/api/mcp`;
  const ingestUrl = `${origin}/api/ingest`;
  const openApiUrl = `${origin}/api/mcp/openapi.json`;

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const loadKeys = async () => {
    if (!userEmail) return;
    try {
      const res = await fetch("/api/mcp/keys");
      if (!res.ok) return;
      const json = await res.json();
      setKeys(Array.isArray(json.keys) ? json.keys : []);
      setKeysMigrationNeeded(Boolean(json.migrationRequired));
      setKeysLoaded(true);
    } catch {
      // Ignore network errors
    }
  };

  const handleOpenMcpTab = () => {
    setTab("mcp");
    if (userEmail && !keysLoaded) {
      void loadKeys();
    }
  };

  const handleGoogleSignIn = async () => {
    if (!isSupabaseConfigured()) {
      setAuthError("Supabase environment variables are not configured.");
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);

    const isAndroid =
      typeof navigator !== "undefined" &&
      navigator.userAgent.includes("MangoLeadsAndroid");
    if (isAndroid) {
      window.location.replace(`${origin}/auth/mobile-login`);
      return;
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Google sign-in failed. Enable Google provider in Supabase Auth."
      );
      setAuthLoading(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      setAuthError("Supabase environment variables are not configured.");
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    setAuthMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();
      if (authMode === "magic") {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: `${origin}/auth/callback`,
          },
        });
        if (error) throw error;
        setAuthMessage("Magic sign-in link sent! Check your inbox.");
      } else if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) {
          setAuthMessage("Account created and signed in!");
          await onSyncCompleted();
        } else {
          setAuthMessage("Account created! Check your email to confirm.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setAuthMessage("Signed in! Syncing workspace...");
        await onSyncCompleted();
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = keyLabel.trim();
    if (!label) return;
    setCreatingKey(true);
    setNewRawToken(null);
    try {
      const res = await fetch("/api/mcp/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error ?? "Failed to create key.");
        return;
      }
      setNewRawToken(json.rawToken ?? null);
      if (json.key) {
        setKeys((prev) => [json.key, ...prev]);
      }
      setKeyLabel("");
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    const res = await fetch(`/api/mcp/keys?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setKeys((prev) => prev.filter((k) => k.id !== id));
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-auth-mcp-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            className="relative z-10 max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-[28px] border border-[var(--border-glass)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-glass)] sm:p-7"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF9F0A]/15 text-[#FF9F0A]">
                  {tab === "account" ? (
                    <Settings className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <h2
                    id="workspace-auth-mcp-title"
                    className="text-base font-semibold text-[var(--text-primary)]"
                  >
                    {tab === "account" ? "Workspace Settings" : "MCP Server & API Keys"}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {tab === "account"
                      ? "Account details, subscription tier & cloud sync"
                      : "Connect Claude, ChatGPT, Cursor & n8n"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Tabs */}
            <div className="mt-4 flex gap-2 border-b border-[var(--border-subtle)] pb-3">
              <button
                type="button"
                onClick={() => setTab("account")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === "account"
                    ? "bg-[#1D1D1F] text-[#F5F5F7] dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                }`}
              >
                Account Details
              </button>
              <button
                type="button"
                onClick={handleOpenMcpTab}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === "mcp"
                    ? "bg-[#FF9F0A] text-white"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                MCP
              </button>
            </div>

            {tab === "account" ? (
              <div className="mt-4 space-y-4">
                {userEmail ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF9F0A] to-[#FF375F] text-sm font-bold text-white uppercase">
                            {userEmail.slice(0, 1)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                              {userEmail}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded bg-[#FF9F0A]/15 px-2 py-0.5 font-semibold text-[#FF9F0A]">
                                {isPro ? "Mango Pro" : "Free Plan"}
                              </span>
                              <span className="text-[var(--text-secondary)] capitalize">
                                · Sync: {syncStatus.replace("-", " ")}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleOpenMcpTab}
                          className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[#FF9F0A] hover:border-[#FF9F0A]"
                        >
                          Open MCP →
                        </button>
                      </div>

                      {syncStatus === "migration-required" && (
                        <p className="mt-3 rounded-xl border border-[#FF9F0A]/40 bg-[#FF9F0A]/10 p-3 text-xs text-[var(--text-primary)]">
                          Run{" "}
                          <code className="font-mono">
                            supabase/migrations/0003_mango_cloud_mcp.sql
                          </code>{" "}
                          in your Supabase SQL Editor to enable cloud tables &amp; MCP token storage.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <PillButton
                        variant="mango"
                        size="sm"
                        onClick={() => void onPushCloud()}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Push to Cloud
                      </PillButton>
                      <PillButton
                        variant="outline"
                        size="sm"
                        onClick={() => void onPullCloud()}
                      >
                        <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                        Pull Cloud
                      </PillButton>
                      <PillButton
                        variant="ghost"
                        size="sm"
                        onClick={() => void onSignOut()}
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        Sign Out
                      </PillButton>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => void handleGoogleSignIn()}
                      className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-sm font-semibold text-[var(--text-primary)] shadow-xs transition hover:border-[var(--border-strong)] disabled:opacity-60"
                    >
                      <svg
                        className="h-4 w-4 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.14 7.21 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.03 14.02A7.18 7.18 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.16l4-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.85c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.86 1.03 6.84l4 3.14c.98-2.94 3.73-5.13 6.97-5.13Z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </button>

                    <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                      <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                      <span>or with email</span>
                      <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                    </div>

                    <form onSubmit={handleAuthSubmit} className="space-y-3">
                      <div className="flex gap-1.5">
                        {(
                          [
                            { id: "signin", label: "Sign In" },
                            { id: "signup", label: "Create Account" },
                            { id: "magic", label: "Magic Link" },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setAuthMode(m.id)}
                            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                              authMode === m.id
                                ? "bg-[#FF9F0A]/15 text-[#FF9F0A]"
                                : "text-[var(--text-secondary)]"
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
                      />

                      {authMode !== "magic" && (
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Password (min 6 chars)"
                          className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
                        />
                      )}

                      {authError && (
                        <p className="rounded-xl bg-[#FF375F]/10 px-3 py-2 text-xs text-[#FF375F]">
                          {authError}
                        </p>
                      )}
                      {authMessage && (
                        <p className="rounded-xl bg-[#30D158]/15 px-3 py-2 text-xs text-[#248A3D] dark:text-[#30D158]">
                          {authMessage}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode("signin");
                            setEmail("demo@mangopeople.app");
                            setPassword("MangoTest@2026");
                            setAuthError(null);
                          }}
                          className="text-left text-xs font-medium text-[#FF9F0A] underline-offset-2 hover:underline"
                        >
                          Fill Test Account (demo@mangopeople.app)
                        </button>
                        <PillButton
                          type="submit"
                          variant="mango"
                          size="sm"
                          disabled={authLoading}
                          className="shrink-0 whitespace-nowrap px-5"
                        >
                          {authLoading
                            ? "Working..."
                            : authMode === "magic"
                            ? "Send Link"
                            : authMode === "signup"
                            ? "Create Account"
                            : "Sign In"}
                        </PillButton>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {/* Redesigned Clean Commercial MCP Card */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FF9F0A]/15 text-[#FF9F0A]">
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Mango MCP Connector
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          JSON-RPC 2.0 + OAuth / Bearer token
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          "mcp-json",
                          JSON.stringify(
                            {
                              mcpServers: {
                                mangoleads: {
                                  url: mcpUrl,
                                  headers: {
                                    Authorization: "Bearer YOUR_MANGO_MCP_KEY",
                                  },
                                },
                              },
                            },
                            null,
                            2
                          )
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1D1D1F] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
                    >
                      {copiedId === "mcp-json" ? (
                        <Check className="h-3 w-3 text-[#30D158]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedId === "mcp-json" ? "Copied JSON" : "Copy Config JSON"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: "mcp", label: "MCP URL", val: mcpUrl },
                      { id: "ingest", label: "Webhook", val: ingestUrl },
                      { id: "openapi", label: "OpenAPI 3.1", val: openApiUrl },
                    ].map((ep) => (
                      <div
                        key={ep.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="w-16 shrink-0 text-[10px] font-semibold uppercase text-[var(--text-secondary)]">
                            {ep.label}
                          </span>
                          <span className="truncate font-mono text-[11px] text-[var(--text-primary)]">
                            {ep.val}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyText(ep.id, ep.val)}
                          aria-label={`Copy ${ep.label}`}
                          className="inline-flex h-7 shrink-0 items-center gap-1 rounded border border-[var(--border-subtle)] px-2 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[#FF9F0A]"
                        >
                          {copiedId === ep.id ? (
                            <Check className="h-3 w-3 text-[#30D158]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedId === ep.id ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {!userEmail ? (
                  <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
                    Sign in on the <strong>Account &amp; Sync</strong> tab to create scoped revocable Bearer tokens (`mango_mcp_...`).
                  </p>
                ) : (
                  <div className="space-y-3">
                    {keysMigrationNeeded && (
                      <p className="rounded-xl border border-[#FF9F0A]/40 bg-[#FF9F0A]/10 p-3 text-xs text-[var(--text-primary)]">
                        Apply <code className="font-mono">0003_mango_cloud_mcp.sql</code> in Supabase SQL Editor before generating API keys.
                      </p>
                    )}

                    <form onSubmit={handleCreateKey} className="flex gap-2">
                      <input
                        value={keyLabel}
                        onChange={(e) => setKeyLabel(e.target.value)}
                        placeholder="Key label (e.g. Claude Desktop, ChatGPT, n8n)"
                        required
                        className="h-9 min-w-0 flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[#FF9F0A] focus:outline-none"
                      />
                      <PillButton
                        type="submit"
                        variant="mango"
                        size="sm"
                        disabled={creatingKey}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Generate Key
                      </PillButton>
                    </form>

                    {newRawToken && (
                      <div className="rounded-2xl border border-[#30D158]/40 bg-[#30D158]/10 p-3 text-xs">
                        <p className="font-semibold text-[#248A3D] dark:text-[#30D158]">
                          Copy this key now — it won&apos;t be shown again:
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-2 font-mono text-[11px]">
                          <span className="truncate">{newRawToken}</span>
                          <button
                            type="button"
                            onClick={() => void copyText("raw", newRawToken)}
                            className="shrink-0 font-sans font-semibold text-[#FF9F0A]"
                          >
                            {copiedId === "raw" ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {keys.map((k) => (
                        <div
                          key={k.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--text-primary)]">
                              {k.label}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                              {k.token_prefix}...
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleRevokeKey(k.id)}
                            aria-label={`Revoke ${k.label}`}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#FF375F] hover:bg-[#FF375F]/10"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Revoke
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
