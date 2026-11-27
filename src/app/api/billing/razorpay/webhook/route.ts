import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret || !isSupabaseAdminConfigured()) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const rawBody = await request.text();

  const expected = createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            notes?: { owner_id?: string };
          };
        };
      };
    };

    const ownerId = event.payload?.payment?.entity?.notes?.owner_id;
    if (!ownerId) {
      return NextResponse.json({ received: true });
    }

    const admin = createSupabaseAdminClient();
    if (event.event === "payment.captured" || event.event === "subscription.charged") {
      await admin.from("mango_subscriptions").upsert(
        {
          owner_id: ownerId,
          plan_id: "mango_pro_199",
          status: "active",
          amount_inr: 199,
          razorpay_order_id: event.payload?.payment?.entity?.order_id ?? null,
          razorpay_payment_id: event.payload?.payment?.entity?.id ?? null,
          current_period_end: new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000
          ).toISOString(),
        },
        { onConflict: "owner_id" }
      );
    }
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  return NextResponse.json({ received: true });
}
