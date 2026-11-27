import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET() {
  const razorpayConfigured = Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );

  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({
      authenticated: false,
      isPro: false,
      plan: "free",
      razorpayConfigured,
    });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({
      authenticated: false,
      isPro: false,
      plan: "free",
      razorpayConfigured,
    });
  }

  const { data, error } = await supabase
    .from("mango_subscriptions")
    .select("plan_id, status, amount_inr, current_period_end")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({
      authenticated: true,
      isPro: false,
      plan: "free",
      razorpayConfigured,
      migrationRequired: Boolean(
        error &&
          (error.code === "42P01" ||
            error.code === "PGRST205" ||
            error.message.includes("Could not find the table"))
      ),
    });
  }

  const notExpired =
    !data.current_period_end ||
    new Date(data.current_period_end).getTime() > Date.now();
  const isPro = data.status === "active" && notExpired;

  return NextResponse.json({
    authenticated: true,
    isPro,
    plan: isPro ? data.plan_id : "free",
    status: data.status,
    amountInr: data.amount_inr ?? 199,
    currentPeriodEnd: data.current_period_end ?? null,
    razorpayConfigured,
  });
}
