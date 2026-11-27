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
  CrmRecordSchema,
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

  const [crmRes, docsRes, plansRes, calRes, filesRes] = await Promise.all([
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
    followUpDate: row.follow_up_date ?? "",
    audienceSegment: row.audience_segment ?? "",
    industry: row.industry ?? "",
    persona: row.persona ?? "",
    location: row.location ?? "",
    painPoints: row.pain_points ?? "",
    pitchAngle: row.pitch_angle ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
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

  return NextResponse.json({
    migrationRequired: false,
    crmRecords,
    docs,
    plans,
    calendarEvents,
    sharedFiles,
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

  const { crmRecords, docs, plans, calendarEvents, sharedFiles } = parsed.data;
  const errors: string[] = [];

  if (crmRecords && crmRecords.length > 0) {
    const rows = crmRecords.map((r) => ({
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
    const { error } = await supabase
      .from("mango_crm_leads")
      .upsert(rows, { onConflict: "owner_id,client_id" });
    if (error) {
      if (isMissingRelationError(error)) {
        return NextResponse.json({ migrationRequired: true, ok: false });
      }
      errors.push(error.message);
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

  if (errors.length > 0) {
    return NextResponse.json(
      { ok: false, error: errors.join("; ") },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, migrationRequired: false });
}
