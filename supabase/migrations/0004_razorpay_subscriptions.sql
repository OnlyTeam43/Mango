-- Mango People Commercial Billing — ₹199/mo Razorpay Pro Subscription
-- Migration: 0004_razorpay_subscriptions.sql

create table if not exists public.mango_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  plan_id text not null default 'mango_pro_199',
  status text not null default 'free' check (status in ('free', 'active', 'cancelled', 'past_due')),
  amount_inr integer not null default 199,
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_mango_subscriptions_owner on public.mango_subscriptions(owner_id);

create trigger mango_subscriptions_updated_at
  before update on public.mango_subscriptions
  for each row execute function public.handle_updated_at();

alter table public.mango_subscriptions enable row level security;

-- Read-only to owner; only verified server endpoints (Service Role) can grant 'active' status.
create policy "mango_subscriptions_owner_select"
  on public.mango_subscriptions for select
  using (owner_id = auth.uid());
