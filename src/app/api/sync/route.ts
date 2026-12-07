import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSupabaseAdminClient,
  ensureUserProfile,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import {
  CalendarEventSchema,
  CrmAutomationRuleSchema,
  CrmRecordSchema,
  CrmTeamMemberSchema,
  PillarPlanSchema,
  SharedFileItemSchema,
  WorkspaceDocSchema,
} from "@/types/workspace";

const SyncPayloadSchema = z.object({
  crmRecords: z.array(CrmRecordSchema).optional(),
  docs: z.array(WorkspaceDocSchema).optional(),
  plans: z.array(PillarPlanSchema).optional(),
  calendarEvents: z.array(CalendarEventSchema).optional(),
  sharedFiles: z.array(SharedFileItemSchema).optional(),
  teamMembers: z.array(CrmTeamMemberSchema).optional(),
  automations: z.array(CrmAutomationRuleSchema).optional(),
});

function isMissingRelationError(err: { code?: string; message?: string } | null) {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    (err.message ?? "").includes("Could not find the table")
  );
}

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase not configured" },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isSupabaseAdminConfigured()) {
    await ensureUserProfile(createSupabaseAdminClient(), user);
  }

  const [crmRes, docsRes, plansRes, calRes, filesRes, teamRes, autoRes] =
    await Promise.all([
      supabase
        .from("mango_crm_leads")
        .select("*")
        .eq("owner_id", user.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("mango_notes_docs")
        .select("*")
        .eq("owner_id", user.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("mango_pillar_plans")
        .select("*")
        .eq("owner_id", user.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("mango_calendar_events")
        .select("*")
        .eq("owner_id", user.id)
        .order("event_date", { ascending: true }),
      supabase
        .from("mango_shared_files")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("crm_team_members")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("crm_automations")
        .select("*")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  if (
    isMissingRelationError(crmRes.error) ||
    isMissingRelationError(docsRes.error)
  ) {
    return NextResponse.json({
      migrationRequired: true,
      crmRecords: [],
      docs: [],
      plans: [],
      calendarEvents: [],
      sharedFiles: [],
    });
  }

  const crmRecords = (crmRes.data ?? []).map((row) => ({
    id: row.client_id,
    folder: row.folder,
    track: row.track,
    kind: row.kind,
    name: row.name,
    company: row.company ?? "",
    role: row.role ?? "",
    stage: row.stage,
    priority: row.priority,
    estimatedValue: row.estimated_value ?? "",
    dealValueNumeric: Number(row.deal_value_numeric ?? 0) || 0,
    probability: Number(row.probability ?? 25) || 25,
    propertyType: row.property_type ?? "Land & Plots",
    followUpDate: row.follow_up_date ?? "",
    expectedCloseDate: row.expected_close_date ?? "",
    siteVisitDate: row.site_visit_date ?? "",
    assignedTo: row.assigned_to ?? "Owner",
    audienceSegment: row.audience_segment ?? "",
    industry: row.industry ?? "",
    persona: row.persona ?? "",
    location: row.location ?? "",
    painPoints: row.pain_points ?? "",
    pitchAngle: row.pitch_angle ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    whatsappNumber: row.whatsapp_number ?? "",
    website: row.website ?? "",
    socialHandle: row.social_handle ?? "",
    notes: row.notes ?? "",
    tags: Array.isArray(row.tags) ? row.tags : [],
    customFields: Array.isArray(row.custom_fields) ? row.custom_fields : [],
    interactions: Array.isArray(row.interactions) ? row.interactions : [],
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const docs = (docsRes.data ?? []).map((row) => ({
    id: row.client_id,
    parentId: row.parent_id ?? null,
    folder: row.folder ?? "general",
    title: row.title,
    content: row.content ?? "",
    checklist: Array.isArray(row.checklist) ? row.checklist : [],
    tags: Array.isArray(row.tags) ? row.tags : [],
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const plans = (plansRes.data ?? []).map((row) => ({
    id: row.client_id,
    folder: row.folder,
    title: row.title,
    milestone: row.milestone ?? "",
    targetDate: row.target_date ?? "",
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const calendarEvents = (calRes.data ?? []).map((row) => ({
    id: row.client_id,
    title: row.title,
    date: row.event_date,
    time: row.event_time ?? "10:00",
    category: row.category ?? "meeting",
    folder: row.folder ?? "general",
    notes: row.notes ?? "",
    completed: Boolean(row.completed),
    createdAt: row.created_at,
  }));

  const sharedFiles = (filesRes.data ?? []).map((row) => ({
    id: row.client_id,
    name: row.name,
    category: row.category ?? "Docs",
    mimeType: row.mime_type ?? "text/plain",
    sizeLabel: row.size_label ?? "Remote",
    externalUrl: row.external_url || undefined,
    folder: row.folder ?? "general",
    notes: row.notes ?? "",
    createdAt: row.created_at,
  }));

  const teamMembers =
    !teamRes.error && Array.isArray(teamRes.data)
      ? teamRes.data.map((row) => ({
          id: row.id,
          memberEmail: row.member_email,
          memberName: row.member_name ?? "",
          role: row.role ?? "broker",
          status: row.status ?? "invited",
          createdAt: row.created_at,
        }))
      : [];

  const automations =
    !autoRes.error && Array.isArray(autoRes.data)
      ? autoRes.data.map((row) => ({
          id: row.client_id,
          name: row.name,
          triggerEvent: row.trigger_event,
          triggerValue: row.trigger_value ?? "",
          actionType: row.action_type,
          actionValue: row.action_value ?? "",
          enabled: Boolean(row.enabled),
          runsCount: Number(row.runs_count ?? 0) || 0,
          createdAt: row.created_at,
        }))
      : [];

  return NextResponse.json({
    migrationRequired: false,
    crmRecords,
    docs,
    plans,
    calendarEvents,
    sharedFiles,
    teamMembers,
    automations,
  });
}

export async function POST(request: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase not configured" },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = SyncPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (isSupabaseAdminConfigured()) {
    await ensureUserProfile(createSupabaseAdminClient(), user);
  }

  const {
    crmRecords,
    docs,
    plans,
    calendarEvents,
    sharedFiles,
    teamMembers,
    automations,
  } = parsed.data;
  const errors: string[] = [];

  if (crmRecords && crmRecords.length > 0) {
    const baseRows = crmRecords.map((r) => ({
      owner_id: user.id,
      client_id: r.id,
      folder: r.folder,
      track: r.track,
      kind: r.kind,
      name: r.name,
      company: r.company,
      role: r.role,
      stage: r.stage,
      priority: r.priority,
      estimated_value: r.estimatedValue,
      follow_up_date: r.followUpDate,
      audience_segment: r.audienceSegment,
      industry: r.industry,
      persona: r.persona,
      location: r.location,
      pain_points: r.painPoints,
      pitch_angle: r.pitchAngle,
      email: r.email,
      phone: r.phone,
      website: r.website,
      social_handle: r.socialHandle,
      notes: r.notes,
      tags: r.tags,
      custom_fields: r.customFields,
      interactions: r.interactions,
      pinned: r.pinned,
      source: "web",
    }));
    const extendedRows = crmRecords.map((r, i) => ({
      ...baseRows[i],
      deal_value_numeric: r.dealValueNumeric ?? 0,
      probability: r.probability ?? 25,
      property_type: r.propertyType ?? "Land & Plots",
      whatsapp_number: r.whatsappNumber ?? "",
      expected_close_date: r.expectedCloseDate ?? "",
      site_visit_date: r.siteVisitDate ?? "",
      assigned_to: r.assignedTo ?? "Owner",
    }));
    const { error: extError } = await supabase
      .from("mango_crm_leads")
      .upsert(extendedRows, { onConflict: "owner_id,client_id" });
    if (extError) {
      if (isMissingRelationError(extError)) {
        return NextResponse.json({ migrationRequired: true, ok: false });
      }
      // Graceful fallback if 0005 columns are not migrated yet
      if (extError.message.includes("column")) {
        const { error: baseError } = await supabase
          .from("mango_crm_leads")
          .upsert(baseRows, { onConflict: "owner_id,client_id" });
        if (baseError) errors.push(baseError.message);
      } else {
        errors.push(extError.message);
      }
    }
  }

  if (docs && docs.length > 0) {
    const rows = docs.map((d) => ({
      owner_id: user.id,
      client_id: d.id,
      parent_id: d.parentId,
      folder: d.folder,
      title: d.title,
      content: d.content,
      checklist: d.checklist,
      tags: d.tags,
      pinned: d.pinned,
      source: "web",
    }));
    const { error } = await supabase
      .from("mango_notes_docs")
      .upsert(rows, { onConflict: "owner_id,client_id" });
    if (error) errors.push(error.message);
  }

  if (plans && plans.length > 0) {
    const rows = plans.map((p) => ({
      owner_id: user.id,
      client_id: p.id,
      folder: p.folder,
      title: p.title,
      milestone: p.milestone,
      target_date: p.targetDate,
      status: p.status,
    }));
    const { error } = await supabase
      .from("mango_pillar_plans")
      .upsert(rows, { onConflict: "owner_id,client_id" });
    if (error) errors.push(error.message);
  }

  if (calendarEvents && calendarEvents.length > 0) {
    const rows = calendarEvents.map((e) => ({
      owner_id: user.id,
      client_id: e.id,
      title: e.title,
      event_date: e.date,
      event_time: e.time,
      category: e.category,
      folder: e.folder,
      notes: e.notes,
      completed: e.completed,
    }));
    const { error } = await supabase
      .from("mango_calendar_events")
      .upsert(rows, { onConflict: "owner_id,client_id" });
    if (error) errors.push(error.message);
  }

  if (sharedFiles && sharedFiles.length > 0) {
    const rows = sharedFiles.map((f) => ({
      owner_id: user.id,
      client_id: f.id,
      name: f.name,
      category: f.category,
      mime_type: f.mimeType,
      size_label: f.sizeLabel,
      external_url: f.externalUrl ?? "",
      folder: f.folder,
      notes: f.notes,
    }));
    const { error } = await supabase
      .from("mango_shared_files")
      .upsert(rows, { onConflict: "owner_id,client_id" });
    if (error) errors.push(error.message);
  }

  if (teamMembers && teamMembers.length > 0) {
    const rows = teamMembers.map((m) => ({
      owner_id: user.id,
      member_email: m.memberEmail,
      member_name: m.memberName,
      role: m.role,
      status: m.status,
    }));
    await supabase
      .from("crm_team_members")
      .upsert(rows, { onConflict: "owner_id,member_email" });
  }

  if (automations && automations.length > 0) {
    const rows = automations.map((a) => ({
      owner_id: user.id,
      client_id: a.id,
      name: a.name,
      trigger_event: a.triggerEvent,
      trigger_value: a.triggerValue,
      action_type: a.actionType,
      action_value: a.actionValue,
      enabled: a.enabled,
      runs_count: a.runsCount,
    }));
    await supabase
      .from("crm_automations")
      .upsert(rows, { onConflict: "owner_id,client_id" });
  }

  if (errors.length > 0) {
    return NextResponse.json(
      { ok: false, error: errors.join("; ") },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, migrationRequired: false });
}
