import type { Metadata } from "next";
import { PolicyShell } from "@/components/legal/PolicyShell";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description: "Mango People Pro subscription cancellation and refund terms.",
};

export default function RefundPage() {
  return (
    <PolicyShell
      title="Cancellation & Refund Policy"
      updatedAt="November 27, 2026"
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          1. Subscription Cancellations
        </h2>
        <p>
          You may cancel your Mango Pro (₹199/month) plan at any time before the next billing cycle. Upon cancellation, your Pro features remain active until the end of the current paid 30-day period, after which your account safely returns to the Free plan without losing your Mango Space or Notes data.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          2. Refund Eligibility
        </h2>
        <p>
          If you experienced duplicate billing, an accidental charge, or a verified technical issue preventing Pro activation, you are eligible for a full refund within <strong>7 days</strong> of the transaction date.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          3. Refund Processing Timeline
        </h2>
        <p>
          Approved refunds are initiated via Razorpay to your original payment method (UPI, card, or netbanking) and typically reflect within <strong>5 to 7 business days</strong> depending on your bank. To request a refund, email{" "}
          <a
            href="mailto:support@mangopeople.app"
            className="font-medium text-[#FF9F0A] underline"
          >
            support@mangopeople.app
          </a>{" "}
          with your account email and Razorpay payment ID.
        </p>
      </section>
    </PolicyShell>
  );
}
