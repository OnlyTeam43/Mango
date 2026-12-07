import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
  parseSafeRemoteUrl,
  sha256Hex,
} from "@/lib/supabase/admin";
import { generateId } from "@/lib/utils";

export interface McpAuthContext {
  ownerId: string;
  tokenId: string;
  scopes: string[];
  admin: SupabaseClient;
}

export async function authenticateMcpBearer(
  request: Request
): Promise<McpAuthContext | null> {
  if (!isSupabaseAdminConfigured()) return null;

  const authHeader = request.headers.get("authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(mango_mcp_[a-f0-9]+)$/i);
  if (!match) return null;

  const rawToken = match[1];
  const tokenHash = sha256Hex(rawToken);
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("mcp_tokens")
    .select("id, owner_id, scopes, revoked_at")
    .eq("token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();

  if (error || !data) return null;

  await admin
    .from("mcp_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", data.id);

  return {
    ownerId: data.owner_id,
    tokenId: data.id,
    scopes: Array.isArray(data.scopes) ? data.scopes : ["read", "write"],
    admin,
  };
}

export const SaveResearchNoteArgs = z.object({
  title: z.string().trim().min(1).max(160),
  content: z.string().max(40000),
  folder: z.enum(["general", "empire", "cashflow"]).default("general"),
  tags: z.array(z.string().max(40)).default([]),
  checklistItems: z.array(z.string().min(1).max(240)).default([]),
  source: z.enum(["mcp", "n8n", "slack"]).default("mcp"),
  pinned: z.boolean().default(false),
});

export const ListNotesArgs = z.object({
  folder: z.enum(["all", "general", "empire", "cashflow"]).default("all"),
  query: z.string().max(120).optional(),
  limit: z.number().int().min(1).max(25).default(10),
});

export const CreateLeadArgs = z.object({
  folder: z.enum(["empire", "cashflow"]).default("empire"),
  track: z.string().max(80).default("General"),
  kind: z.enum(["contact", "audience", "opportunity"]).default("contact"),
  name: z.string().trim().min(1).max(160),
  company: z.string().max(160).default(""),
  role: z.string().max(160).default(""),
  stage: z
    .enum([
      "lead",
      "researching",
      "contacted",
      "qualified",
      "proposal",
      "won",
      "on-hold",
    ])
    .default("lead"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  estimatedValue: z.string().max(80).default(""),
  dealValueNumeric: z.number().min(0).default(0),
  probability: z.number().int().min(0).max(100).default(25),
  propertyType: z.string().max(80).default("Land & Plots"),
  whatsappNumber: z.string().max(60).default(""),
  siteVisitDate: z.string().max(32).default(""),
  assignedTo: z.string().max(120).default("Owner"),
  followUpDate: z.string().max(40).default(""),
  audienceSegment: z.string().max(240).default(""),
  painPoints: z.string().max(2000).default(""),
  pitchAngle: z.string().max(2000).default(""),
  website: z.string().max(240).default(""),
  notes: z.string().max(4000).default(""),
  tags: z.array(z.string().max(40)).default([]),
  source: z.enum(["mcp", "n8n", "slack"]).default("mcp"),
});

export const LogOutreachArgs = z.object({
  recordId: z.string().max(120).optional(),
  leadName: z.string().max(160).optional(),
  channel: z
    .enum(["note", "call", "email", "dm", "whatsapp", "meeting"])
    .default("whatsapp"),
  note: z.string().trim().min(1).max(1000),
});

export const EnrichLeadArgs = z.object({
  rawText: z.string().trim().min(4).max(6000),
  folder: z.enum(["empire", "cashflow"]).default("empire"),
});

export const ListLeadsArgs = z.object({
  folder: z.enum(["all", "empire", "cashflow"]).default("all"),
  stage: z.string().max(40).optional(),
  query: z.string().max(120).optional(),
  limit: z.number().int().min(1).max(25).default(10),
});

export const SaveFileOrImageArgs = z.object({
  name: z.string().trim().min(1).max(160),
  url: z.string().trim().min(1).max(2000),
  folder: z.enum(["general", "empire", "cashflow"]).default("general"),
  category: z
    .enum(["Images", "Docs", "Scripts", "Contracts", "Other"])
    .default("Images"),
  notes: z.string().max(600).default(""),
  mode: z.enum(["mirror", "link"]).default("mirror"),
  attachToNoteTitle: z.string().max(160).optional(),
});

export const AddPlanOrEventArgs = z.object({
  kind: z.enum(["plan", "event"]),
  title: z.string().trim().min(1).max(160),
  folder: z.enum(["general", "empire", "cashflow"]).default("empire"),
  date: z.string().max(40).default(""),
  time: z.string().max(20).default("10:00"),
  milestoneOrNotes: z.string().max(800).default(""),
  category: z
    .enum(["meeting", "deadline", "shoot", "follow-up"])
    .default("meeting"),
});

export const MANGO_MCP_TOOLS = [
  {
    name: "mango_save_research_note",
    description:
      "Save AI-generated research, product comparisons, Markdown tables, image embeds, and action checklists directly into Mango People Notes & Docs.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Title of the note or research page" },
        content: {
          type: "string",
          description: "Markdown content (supports headings, tables, lists, links, and images)",
        },
        folder: {
          type: "string",
          enum: ["general", "empire", "cashflow"],
          description: "Target workspace pillar folder",
        },
        tags: { type: "array", items: { type: "string" } },
        checklistItems: { type: "array", items: { type: "string" } },
        pinned: { type: "boolean" },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "mango_list_notes",
    description: "Search and list saved Notes & Docs in Mango People.",
    inputSchema: {
      type: "object",
      properties: {
        folder: { type: "string", enum: ["all", "general", "empire", "cashflow"] },
        query: { type: "string" },
        limit: { type: "number" },
      },
    },
  },
  {
    name: "mango_create_lead",
    description:
      "Add a researched contact, target audience segment, company, or deal into Mango Space CRM & Funnel.",
    inputSchema: {
      type: "object",
      properties: {
        folder: { type: "string", enum: ["empire", "cashflow"] },
        track: { type: "string" },
        kind: { type: "string", enum: ["contact", "audience", "opportunity"] },
        name: { type: "string" },
        company: { type: "string" },
        role: { type: "string" },
        stage: {
          type: "string",
          enum: [
            "lead",
            "researching",
            "contacted",
            "qualified",
            "proposal",
            "won",
            "on-hold",
          ],
        },
        priority: { type: "string", enum: ["low", "medium", "high"] },
        estimatedValue: { type: "string" },
        dealValueNumeric: { type: "number" },
        probability: { type: "number" },
        propertyType: { type: "string" },
        whatsappNumber: { type: "string" },
        siteVisitDate: { type: "string" },
        assignedTo: { type: "string" },
        audienceSegment: { type: "string" },
        painPoints: { type: "string" },
        pitchAngle: { type: "string" },
        website: { type: "string" },
        notes: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["name"],
    },
  },
  {
    name: "mango_log_outreach",
    description:
      "Log a WhatsApp, email, call, or meeting outreach update onto an existing Mango CRM lead.",
    inputSchema: {
      type: "object",
      properties: {
        recordId: { type: "string" },
        leadName: { type: "string" },
        channel: {
          type: "string",
          enum: ["note", "call", "email", "dm", "whatsapp", "meeting"],
        },
        note: { type: "string" },
      },
      required: ["note"],
    },
  },
  {
    name: "mango_enrich_and_import_lead",
    description:
      "Extract Real Estate / Builder / Investor lead fields from raw research text and insert straight into Mango Space CRM.",
    inputSchema: {
      type: "object",
      properties: {
        rawText: { type: "string" },
        folder: { type: "string", enum: ["empire", "cashflow"] },
      },
      required: ["rawText"],
    },
  },
  {
    name: "mango_list_leads",
    description: "Search and filter leads inside Mango Space CRM.",
    inputSchema: {
      type: "object",
      properties: {
        folder: { type: "string", enum: ["all", "empire", "cashflow"] },
        stage: { type: "string" },
        query: { type: "string" },
        limit: { type: "number" },
      },
    },
  },
  {
    name: "mango_save_file_or_image",
    description:
      "Ingest a safe HTTPS image/file URL into Mango Shared Files Vault (private Supabase Storage) and optionally append it to a new or matching Note.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "File name, e.g. comparison-chart.png" },
        url: { type: "string", description: "HTTPS URL to mirror or link" },
        folder: { type: "string", enum: ["general", "empire", "cashflow"] },
        category: {
          type: "string",
          enum: ["Images", "Docs", "Scripts", "Contracts", "Other"],
        },
        mode: { type: "string", enum: ["mirror", "link"] },
        notes: { type: "string" },
        attachToNoteTitle: { type: "string" },
      },
      required: ["name", "url"],
    },
  },
  {
    name: "mango_add_plan_or_event",
    description:
      "Create a strategic Pillar Plan milestone (Long-Term Empire / Short-Term Cashflow) or schedule an event on Calendar & Files.",
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["plan", "event"] },
        title: { type: "string" },
        folder: { type: "string", enum: ["general", "empire", "cashflow"] },
        date: { type: "string", description: "YYYY-MM-DD" },
        time: { type: "string", description: "HH:MM (for events)" },
        milestoneOrNotes: { type: "string" },
        category: {
          type: "string",
          enum: ["meeting", "deadline", "shoot", "follow-up"],
        },
      },
      required: ["kind", "title"],
    },
  },
] as const;

export async function executeMangoTool(
  ctx: McpAuthContext,
  toolName: string,
  rawArgs: unknown
): Promise<{ ok: boolean; data?: unknown; text: string }> {
  const { admin, ownerId } = ctx;

  if (toolName === "mango_save_research_note") {
    const parsed = SaveResearchNoteArgs.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, text: `Invalid arguments: ${parsed.error.message}` };
    }
    const arg = parsed.data;
    const clientId = generateId("doc");
    const checklist = arg.checklistItems.map((text) => ({
      id: generateId("chk"),
      text,
      done: false,
    }));

    const { error } = await admin.from("mango_notes_docs").insert({
      owner_id: ownerId,
      client_id: clientId,
      parent_id: null,
      folder: arg.folder,
      title: arg.title,
      content: arg.content,
      checklist,
      tags: arg.tags,
      pinned: arg.pinned,
      source: arg.source,
    });

    if (error) {
      return { ok: false, text: `Database error: ${error.message}` };
    }

    return {
      ok: true,
      data: { id: clientId, title: arg.title, folder: arg.folder },
      text: `Saved research note "${arg.title}" (${clientId}) in ${arg.folder} folder.`,
    };
  }

  if (toolName === "mango_list_notes") {
    const parsed = ListNotesArgs.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, text: `Invalid arguments: ${parsed.error.message}` };
    }
    const { folder, query, limit } = parsed.data;
    let q = admin
      .from("mango_notes_docs")
      .select("client_id, folder, title, tags, updated_at, source")
      .eq("owner_id", ownerId)
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (folder !== "all") q = q.eq("folder", folder);

    const { data, error } = await q;
    if (error) return { ok: false, text: `Database error: ${error.message}` };

    const needle = query?.trim().toLowerCase();
    const filtered = (data ?? []).filter((item) =>
      needle
        ? `${item.title} ${(item.tags ?? []).join(" ")}`.toLowerCase().includes(needle)
        : true
    );

    return {
      ok: true,
      data: filtered,
      text: JSON.stringify(filtered, null, 2),
    };
  }

  if (toolName === "mango_create_lead") {
    const parsed = CreateLeadArgs.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, text: `Invalid arguments: ${parsed.error.message}` };
    }
    const arg = parsed.data;
    const clientId = generateId("crm");

    const { error } = await admin.from("mango_crm_leads").insert({
      owner_id: ownerId,
      client_id: clientId,
      folder: arg.folder,
      track: arg.track,
      kind: arg.kind,
      name: arg.name,
      company: arg.company,
      role: arg.role,
      stage: arg.stage,
      priority: arg.priority,
      estimated_value: arg.estimatedValue,
      follow_up_date: arg.followUpDate,
      audience_segment: arg.audienceSegment,
      pain_points: arg.painPoints,
      pitch_angle: arg.pitchAngle,
      website: arg.website,
      notes: arg.notes,
      tags: arg.tags,
      source: arg.source,
    });

    if (error) {
      return { ok: false, text: `Database error: ${error.message}` };
    }

    return {
      ok: true,
      data: { id: clientId, name: arg.name, folder: arg.folder, stage: arg.stage },
      text: `Created Mango lead "${arg.name}" (${clientId}) in ${arg.folder} at stage "${arg.stage}".`,
    };
  }

  if (toolName === "mango_list_leads") {
    const parsed = ListLeadsArgs.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, text: `Invalid arguments: ${parsed.error.message}` };
    }
    const { folder, stage, query, limit } = parsed.data;
    let q = admin
      .from("mango_crm_leads")
      .select("client_id, folder, track, name, company, stage, priority, estimated_value")
      .eq("owner_id", ownerId)
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (folder !== "all") q = q.eq("folder", folder);
    if (stage) q = q.eq("stage", stage);

    const { data, error } = await q;
    if (error) return { ok: false, text: `Database error: ${error.message}` };

    const needle = query?.trim().toLowerCase();
    const filtered = (data ?? []).filter((item) =>
      needle
        ? `${item.name} ${item.company} ${item.track}`.toLowerCase().includes(needle)
        : true
    );

    return {
      ok: true,
      data: filtered,
      text: JSON.stringify(filtered, null, 2),
    };
  }

  if (toolName === "mango_save_file_or_image") {
    const parsed = SaveFileOrImageArgs.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, text: `Invalid arguments: ${parsed.error.message}` };
    }
    const arg = parsed.data;
    const safeUrl = parseSafeRemoteUrl(arg.url);
    if (!safeUrl) {
      return {
        ok: false,
        text: "Rejected URL: only public HTTPS URLs are allowed (SSRF protection).",
      };
    }

    const clientId = generateId("file");
    let storagePath = "";
    let mimeType = "text/uri-list";
    let sizeLabel = "Link";
    let externalUrl = safeUrl.toString();

    if (arg.mode === "mirror") {
      try {
        const res = await fetch(safeUrl.toString(), {
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) {
          return {
            ok: false,
            text: `Failed to fetch remote asset (${res.status}). Try mode: "link" instead.`,
          };
        }
        const bytes = await res.arrayBuffer();
        if (bytes.byteLength > 4 * 1024 * 1024) {
          return {
            ok: false,
            text: "Asset exceeds 4 MB ingest limit. Try mode: \"link\" instead.",
          };
        }
        const rawMime =
          res.headers.get("content-type")?.split(";")[0]?.trim() ??
          "application/octet-stream";
        const cleanName = arg.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        storagePath = `${ownerId}/${clientId}-${cleanName}`;
        const { error: upErr } = await admin.storage
          .from("mango-vault")
          .upload(storagePath, bytes, { contentType: rawMime, upsert: true });

        if (!upErr) {
          mimeType = rawMime;
          sizeLabel =
            bytes.byteLength < 1024 * 1024
              ? `${Math.max(1, Math.round(bytes.byteLength / 1024))} KB`
              : `${(bytes.byteLength / (1024 * 1024)).toFixed(1)} MB`;
          const { data: signed } = await admin.storage
            .from("mango-vault")
            .createSignedUrl(storagePath, 60 * 60 * 24 * 7);
          if (signed?.signedUrl) externalUrl = signed.signedUrl;
        }
      } catch (err) {
        return {
          ok: false,
          text: `Asset download error: ${err instanceof Error ? err.message : "unknown"}`,
        };
      }
    }

    const { error } = await admin.from("mango_shared_files").insert({
      owner_id: ownerId,
      client_id: clientId,
      name: arg.name,
      category: arg.category,
      mime_type: mimeType,
      size_label: sizeLabel,
      storage_path: storagePath,
      external_url: externalUrl,
      folder: arg.folder,
      notes: arg.notes || `Ingested via MCP (${arg.mode})`,
    });

    if (error) {
      return { ok: false, text: `Database error: ${error.message}` };
    }

    if (arg.attachToNoteTitle) {
      const noteId = generateId("doc");
      const mdEmbed = arg.category === "Images"
        ? `![${arg.name}](${externalUrl})`
        : `[${arg.name}](${externalUrl})`;
      await admin.from("mango_notes_docs").insert({
        owner_id: ownerId,
        client_id: noteId,
        folder: arg.folder,
        title: arg.attachToNoteTitle,
        content: `${mdEmbed}\n\n${arg.notes}`.trim(),
        source: "mcp",
      });
    }

    return {
      ok: true,
      data: { id: clientId, name: arg.name, url: externalUrl, storagePath },
      text: `Saved "${arg.name}" (${sizeLabel}) to Shared Files Vault.`,
    };
  }

  if (toolName === "mango_add_plan_or_event") {
    const parsed = AddPlanOrEventArgs.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, text: `Invalid arguments: ${parsed.error.message}` };
    }
    const arg = parsed.data;

    if (arg.kind === "plan") {
      const clientId = generateId("plan");
      const folder = arg.folder === "cashflow" ? "cashflow" : "empire";
      const { error } = await admin.from("mango_pillar_plans").insert({
        owner_id: ownerId,
        client_id: clientId,
        folder,
        title: arg.title,
        milestone: arg.milestoneOrNotes,
        target_date: arg.date,
        status: "planned",
      });
      if (error) return { ok: false, text: `Database error: ${error.message}` };
      return {
        ok: true,
        data: { id: clientId, folder, title: arg.title },
        text: `Added pillar plan "${arg.title}" to ${folder}.`,
      };
    }

    const clientId = generateId("evt");
    const eventDate =
      /^\d{4}-\d{2}-\d{2}$/.test(arg.date)
        ? arg.date
        : new Date().toISOString().slice(0, 10);
    const { error } = await admin.from("mango_calendar_events").insert({
      owner_id: ownerId,
      client_id: clientId,
      title: arg.title,
      event_date: eventDate,
      event_time: arg.time || "10:00",
      category: arg.category,
      folder: arg.folder,
      notes: arg.milestoneOrNotes,
      completed: false,
    });
    if (error) return { ok: false, text: `Database error: ${error.message}` };
    return {
      ok: true,
      data: { id: clientId, date: eventDate, title: arg.title },
      text: `Scheduled "${arg.title}" on ${eventDate} at ${arg.time}.`,
    };
  }

  if (toolName === "mango_log_outreach") {
    const parsed = LogOutreachArgs.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, text: `Invalid arguments: ${parsed.error.message}` };
    }
    const arg = parsed.data;
    const { data: rows } = await admin
      .from("mango_crm_leads")
      .select("client_id, name, interactions")
      .eq("owner_id", ownerId)
      .limit(40);

    const match = (rows ?? []).find((r) =>
      arg.recordId
        ? r.client_id === arg.recordId
        : arg.leadName
        ? r.name.toLowerCase().includes(arg.leadName.toLowerCase())
        : false
    );

    if (!match) {
      return { ok: false, text: "Matching CRM lead not found." };
    }

    const nextInteractions = [
      {
        id: generateId("int"),
        channel: arg.channel,
        note: arg.note,
        createdAt: new Date().toISOString(),
      },
      ...(Array.isArray(match.interactions) ? match.interactions : []),
    ];

    const { error } = await admin
      .from("mango_crm_leads")
      .update({ interactions: nextInteractions })
      .eq("owner_id", ownerId)
      .eq("client_id", match.client_id);

    if (error) return { ok: false, text: `Database error: ${error.message}` };

    return {
      ok: true,
      data: { id: match.client_id, name: match.name, channel: arg.channel },
      text: `Logged ${arg.channel} outreach on "${match.name}".`,
    };
  }

  if (toolName === "mango_enrich_and_import_lead") {
    const parsed = EnrichLeadArgs.safeParse(rawArgs ?? {});
    if (!parsed.success) {
      return { ok: false, text: `Invalid arguments: ${parsed.error.message}` };
    }
    const { rawText, folder } = parsed.data;
    const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s-]?)?\d{5}[\s-]?\d{5}/);
    const nameGuess =
      rawText.split(/[-–—,|(\n]/)[0]?.trim().slice(0, 60) || "Enriched Lead";
    const clientId = generateId("crm");

    const { error } = await admin.from("mango_crm_leads").insert({
      owner_id: ownerId,
      client_id: clientId,
      folder,
      track: folder === "empire" ? "Builders & Owners" : "Web App / Vibecoding",
      kind: "contact",
      name: nameGuess,
      stage: "researching",
      priority: "medium",
      email: emailMatch ? emailMatch[0] : "",
      phone: phoneMatch ? phoneMatch[0] : "",
      notes: rawText,
      tags: ["MCP Enriched"],
      source: "mcp",
    });

    if (error) return { ok: false, text: `Database error: ${error.message}` };

    return {
      ok: true,
      data: { id: clientId, name: nameGuess, folder },
      text: `Enriched and imported "${nameGuess}" (${clientId}) into Mango CRM.`,
    };
  }

  return { ok: false, text: `Unknown tool: ${toolName}` };
}
