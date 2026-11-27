import type { Metadata } from "next";
import { PolicyShell } from "@/components/legal/PolicyShell";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Terms of service for using Mango People Free and Pro subscriptions.",
};

export default function TermsPage() {
  return (
    <PolicyShell title="Terms & Conditions" updatedAt="November 27, 2026">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          1. Acceptance of Terms
        </h2>
        <p>
          By creating an account or accessing Mango People, you agree to be bound by these Terms &amp; Conditions and our Privacy and Refund policies.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          2. Free Plan &amp; Pro Subscription (₹199/month)
        </h2>
        <p>
          Signed-in users receive free access to <strong>Mango Space</strong> and <strong>Notes &amp; Docs</strong>. Upgrading to <strong>Mango Pro</strong> for <strong>₹199 INR per month</strong> (via Razorpay) unlocks Home Bento, Directory, Calendar &amp; Shared Files Vault for 30-day billing periods.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          3. Account Security &amp; Acceptable Use
        </h2>
        <p>
          You are responsible for safeguarding your login credentials and any personal MCP API keys created under your account. You agree not to abuse API rate limits, store unlawful content, or attempt unauthorized access to other users&apos; workspaces.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          4. Ownership of Your Data
        </h2>
        <p>
          You retain 100% ownership of all CRM records, notes, research tables, and files uploaded to Mango People.
        </p>
      </section>
    </PolicyShell>
  );
}
