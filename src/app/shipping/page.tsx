import type { Metadata } from "next";
import { PolicyShell } from "@/components/legal/PolicyShell";

export const metadata: Metadata = {
  title: "Digital Delivery Policy",
  description: "Service provisioning and instant digital access policy for Mango People.",
};

export default function ShippingDeliveryPage() {
  return (
    <PolicyShell
      title="Digital Delivery & Service Policy"
      updatedAt="November 27, 2026"
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          1. Instant Digital Provisioning
        </h2>
        <p>
          Mango People is a 100% digital cloud Software-as-a-Service (SaaS) workspace. No physical goods are shipped or couriered.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          2. Access Activation Timeline
        </h2>
        <p>
          Immediately upon Razorpay payment verification (typically within seconds), Pro access to Home Bento, Directory, and Calendar &amp; Shared Files Vault is unlocked automatically on your signed-in account.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          3. Delayed Activation Support
        </h2>
        <p>
          If your payment succeeded on Razorpay but your Pro plan did not unlock within 5 minutes, contact{" "}
          <a
            href="mailto:support@mangopeople.app"
            className="font-medium text-[#FF9F0A] underline"
          >
            support@mangopeople.app
          </a>{" "}
          with your Razorpay Payment ID for immediate activation or refund assistance.
        </p>
      </section>
    </PolicyShell>
  );
}
