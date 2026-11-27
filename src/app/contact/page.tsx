import type { Metadata } from "next";
import { Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { PolicyShell } from "@/components/legal/PolicyShell";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Support and billing contact information for Mango People.",
};

export default function ContactPage() {
  return (
    <PolicyShell title="Contact Us" updatedAt="November 27, 2026">
      <p>
        Need help with your Mango People workspace, Razorpay ₹199/mo subscription, billing receipts, or MCP API integrations? Reach out using any channel below.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
          <Mail className="h-5 w-5 text-[#FF9F0A]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
            Support &amp; Billing Email
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            For account issues, refunds, and merchant inquiries:
          </p>
          <a
            href="mailto:support@mangopeople.app"
            className="mt-2 inline-block text-sm font-semibold text-[#FF9F0A] underline"
          >
            support@mangopeople.app
          </a>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5">
          <MessageSquare className="h-5 w-5 text-[#FF6B4A]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
            Support Hours &amp; Response Time
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Monday – Saturday, 10:00 AM – 7:00 PM IST. Typical email response within 24 hours.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#30D158]" aria-hidden="true" />
        <span>
          Operating Entity: <strong>Mango People Workspace</strong> · Live web platform hosted at{" "}
          <span className="font-mono text-[var(--text-primary)]">
            https://mangoleads.vercel.app
          </span>{" "}
          and{" "}
          <span className="font-mono text-[var(--text-primary)]">
            https://mangomeet.vercel.app
          </span>
          .
        </span>
      </div>
    </PolicyShell>
  );
}
