import type { SupabaseClient } from "@supabase/supabase-js";
import { authenticateMcpBearer } from "@/lib/mcp/mangoMcpService";
import { cloneStarterCrmState } from "@/lib/crm/seedData";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { CrmPlatformState } from "@/types/crmPlatform";

export interface ResolvedCrmWorkspaceContext {
  ownerId: string;
  admin: SupabaseClient;
  authMode: "bearer" | "session";
}

export async function resolveCrmWorkspaceContext(
  request: Request
): Promise<ResolvedCrmWorkspaceContext | null> {
  // 1) Bearer pairing token (`mango_mcp_...`) for Android App, Chrome Extension & Webhooks
  const bearer = await authenticateMcpBearer(request);
  if (bearer) {
    return {
      ownerId: bearer.ownerId,
      admin: bearer.admin,
      authMode: "bearer",
    };
  }

  // 2) Logged-in Web Workspace session
  if (!isSupabaseServerConfigured() || !isSupabaseAdminConfigured()) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;
    return {
      ownerId: user.id,
      admin: createSupabaseAdminClient(),
      authMode: "session",
    };
  } catch {
    return null;
  }
}

function isMissingTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    (err.message ?? "").includes("Could not find the table")
  );
}

export async function loadCloudCrmState(
  ctx: ResolvedCrmWorkspaceContext
): Promise<{ state: CrmPlatformState; persisted: boolean; migrationRequired?: boolean }> {
  const { data, error } = await ctx.admin
    .from("mango_crm_platform_state")
    .select("state")
    .eq("owner_id", ctx.ownerId)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error)) {
      return {
        state: cloneStarterCrmState(),
        persisted: false,
        migrationRequired: true,
      };
    }
    return { state: cloneStarterCrmState(), persisted: false };
  }

  if (data?.state && typeof data.state === "object" && "brandProfile" in data.state) {
    return {
      state: {
        ...cloneStarterCrmState(),
        ...(data.state as Partial<CrmPlatformState>),
      },
      persisted: true,
    };
  }

  return { state: cloneStarterCrmState(), persisted: true };
}

export async function saveCloudCrmState(
  ctx: ResolvedCrmWorkspaceContext,
  state: CrmPlatformState
): Promise<{ ok: boolean; migrationRequired?: boolean }> {
  const { error } = await ctx.admin.from("mango_crm_platform_state").upsert(
    {
      owner_id: ctx.ownerId,
      state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "owner_id" }
  );

  if (error) {
    return { ok: false, migrationRequired: isMissingTable(error) };
  }
  return { ok: true };
}
