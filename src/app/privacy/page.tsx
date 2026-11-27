import type { Metadata } from "next";
import { PolicyShell } from "@/components/legal/PolicyShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Mango People collects, protects, and stores your workspace data.",
};

export default function PrivacyPage() {
  return (
    <PolicyShell title="Privacy Policy" updatedAt="November 27, 2026">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          1. Information We Collect
        </h2>
        <p>
          When you sign in to Mango People using Google OAuth, email and password, or a magic link, we collect your email address, display name, and workspace records you choose to create (such as Mango Space CRM entries, Notes &amp; Docs, plans, and calendar files).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          2. Data Isolation &amp; Storage
        </h2>
        <p>
          Workspace data is stored in Supabase Postgres and protected by strict Row-Level Security (RLS) policies scoped to your authenticated user ID. External MCP and webhook integrations use SHA-256 hashed Bearer tokens that you can generate or revoke anytime inside Account &amp; MCP settings.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          3. Payments &amp; Razorpay Processing
        </h2>
        <p>
          Pro subscriptions (₹199/month) are processed securely via Razorpay. Mango People never stores your credit card number, CVV, UPI PIN, or banking credentials—only verified Razorpay order and payment identifiers needed to activate your subscription.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          4. Data Deletion &amp; Contact
        </h2>
        <p>
          You may export or request deletion of your account and all workspace data at any time by contacting{" "}
          <a
            href="mailto:support@mangopeople.app"
            className="font-medium text-[#FF9F0A] underline"
          >
            support@mangopeople.app
          </a>
          .
        </p>
      </section>
    </PolicyShell>
  );
}
