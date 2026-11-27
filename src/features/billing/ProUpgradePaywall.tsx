"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Crown, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { GlassCard } from "@/components/ui/GlassCard";
import { PillButton } from "@/components/ui/PillButton";

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface ProUpgradePaywallProps {
  featureName?: string;
  userEmail: string | null;
  onOpenSignIn: () => void;
  onUpgraded: () => Promise<void>;
}

export function ProUpgradePaywall({
  featureName = "Pro Workspace Pages",
  userEmail,
  onOpenSignIn,
  onUpgraded,
}: ProUpgradePaywallProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubscribe = async () => {
    if (!userEmail) {
      onOpenSignIn();
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const orderRes = await fetch("/api/billing/razorpay/order", {
        method: "POST",
      });
      const orderJson = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderJson.error ?? "Unable to initialize Razorpay checkout.");
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Could not load Razorpay checkout SDK. Check network connection.");
      }

      const rzp = new window.Razorpay({
        key: orderJson.keyId,
        amount: orderJson.amount,
        currency: orderJson.currency,
        name: "Mango People Pro",
        description: "₹199/mo · Unlock Home Bento, Directory, Calendar & Files",
        order_id: orderJson.orderId,
        prefill: {
          email: orderJson.userEmail || userEmail,
        },
        theme: {
          color: "#FF9F0A",
        },
        handler: async (resp: RazorpayCheckoutResponse) => {
          try {
            const verifyRes = await fetch("/api/billing/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(resp),
            });
            const verifyJson = await verifyRes.json();
            if (!verifyRes.ok || !verifyJson.isPro) {
              throw new Error(verifyJson.error ?? "Payment verification failed.");
            }
            setSuccessMsg("Mango Pro activated! Unlocking your workspace...");
            await onUpgraded();
          } catch (verifyErr) {
            setError(
              verifyErr instanceof Error
                ? verifyErr.message
                : "Payment verification error."
            );
          } finally {
            setLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
          },
        },
      });

      rzp.open();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start Razorpay checkout."
      );
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl py-4">
      <GlassCard variant="elevated" radius="xl" padding="lg" className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF9F0A]/15 text-[#FF9F0A]">
              <Crown className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FF375F]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#FF375F] uppercase">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Pro Required · {featureName}
              </span>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Unlock Full Mango Pro for ₹199 / month
              </h2>
            </div>
          </div>

          <div className="rounded-2xl border border-[#FF9F0A]/30 bg-[#FF9F0A]/10 px-4 py-2 text-right">
            <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              ₹199
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                {" "}
                / mo
              </span>
            </p>
            <p className="text-[11px] font-medium text-[#FF9F0A]">
              Powered by Razorpay
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Free Plan (Signed-In)
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-primary)]">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#30D158]" aria-hidden="true" />
                <span>Mango Space CRM &amp; Dual Pillars</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#30D158]" aria-hidden="true" />
                <span>Notes &amp; Docs + Rich Table Viewer</span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#FF9F0A]/40 bg-[#FF9F0A]/5 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#FF9F0A]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Mango Pro (₹199/mo)
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[var(--text-primary)]">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
                <span>Home Bento (Today&apos;s Focus &amp; Quick Notes)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
                <span>People, Spaces &amp; Links Directory</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#FF9F0A]" aria-hidden="true" />
                <span>Calendar Schedule &amp; Shared Files Vault</span>
              </li>
            </ul>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-[#FF375F]/40 bg-[#FF375F]/10 px-3.5 py-2.5 text-xs text-[#FF375F]">
            {error}
          </p>
        )}
        {successMsg && (
          <p className="rounded-xl border border-[#30D158]/40 bg-[#30D158]/10 px-3.5 py-2.5 text-xs text-[#248A3D] dark:text-[#30D158]">
            {successMsg}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 text-[#30D158]" aria-hidden="true" />
            <span>
              {userEmail
                ? `Billing for ${userEmail}`
                : "Sign in first to link your subscription"}
            </span>
          </span>

          <PillButton
            variant="mango"
            size="md"
            onClick={() => void handleSubscribe()}
            disabled={loading}
          >
            <Crown className="h-4 w-4" aria-hidden="true" />
            <span>
              {loading
                ? "Opening Razorpay..."
                : userEmail
                ? "Unlock Pro for ₹199 / mo"
                : "Sign In & Subscribe (₹199)"}
            </span>
          </PillButton>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <span>Protected by Razorpay Checkout</span>
          <div className="flex flex-wrap gap-3">
            <Link href="/privacy" className="hover:text-[var(--text-primary)] underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[var(--text-primary)] underline">
              Terms
            </Link>
            <Link href="/refund" className="hover:text-[var(--text-primary)] underline">
              Refund Policy
            </Link>
            <Link href="/contact" className="hover:text-[var(--text-primary)] underline">
              Contact
            </Link>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
