import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  ensureUserProfile,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

const PRO_AMOUNT_PAISE = 19900; // ₹199 INR

export async function POST() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase not configured" },
      { status: 503 }
    );
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json(
      {
        error:
          "Razorpay keys not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.local and Vercel Environment Variables.",
        missingRazorpayKeys: true,
      },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Please sign in first before subscribing." },
      { status: 401 }
    );
  }

  if (isSupabaseAdminConfigured()) {
    await ensureUserProfile(createSupabaseAdminClient(), user);
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const receipt = `mango_${user.id.slice(0, 8)}_${Date.now()}`;

  const rpRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: PRO_AMOUNT_PAISE,
      currency: "INR",
      receipt,
      notes: {
        owner_id: user.id,
        plan: "mango_pro_199",
      },
    }),
  });

  const rpJson = await rpRes.json();
  if (!rpRes.ok || !rpJson?.id) {
    return NextResponse.json(
      {
        error:
          rpJson?.error?.description ?? "Failed to create Razorpay checkout order.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    orderId: rpJson.id,
    amount: PRO_AMOUNT_PAISE,
    currency: "INR",
    keyId,
    userEmail: user.email ?? "",
  });
}
