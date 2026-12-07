import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { generateId } from "@/lib/utils";
import type { CrmRecord } from "@/types/workspace";

const EnrichSchema = z.object({
  rawText: z.string().trim().min(4).max(6000),
  folder: z.enum(["empire", "cashflow"]).default("empire"),
});

const KNOWN_CITIES = [
  "Hyderabad",
  "Bengaluru",
  "Bangalore",
  "Mumbai",
  "Delhi",
  "NCR",
  "Pune",
  "Chennai",
  "Ahmedabad",
  "Kolkata",
  "Jaipur",
  "Kochi",
  "Chandigarh",
  "Gurgaon",
  "Noida",
];

function extractNumericDealValue(text: string): {
  numeric: number;
  label: string;
} {
  const crMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:cr|crore|crores)\b/i);
  if (crMatch) {
    const num = Math.round(parseFloat(crMatch[1]) * 10_000_000);
    return { numeric: num, label: `₹${crMatch[1]} Cr` };
  }
  const lakhMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:l|lac|lakh|lakhs)\b/i);
  if (lakhMatch) {
    const num = Math.round(parseFloat(lakhMatch[1]) * 100_000);
    return { numeric: num, label: `₹${lakhMatch[1]} L` };
  }
  const inrMatch = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+)/i);
  if (inrMatch) {
    const num = Number(inrMatch[1].replace(/,/g, "")) || 0;
    return { numeric: num, label: num > 0 ? `₹${inrMatch[1]}` : "" };
  }
  return { numeric: 0, label: "" };
}

function inferPropertyType(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("villa")) return "Luxury Villas";
  if (lower.includes("plot") || lower.includes("land") || lower.includes("acre")) {
    return "Land & Plots";
  }
  if (lower.includes("commercial") || lower.includes("office") || lower.includes("retail")) {
    return "Commercial";
  }
  if (lower.includes("warehouse") || lower.includes("industrial")) {
    return "Industrial / Warehouse";
  }
  if (lower.includes("apartment") || lower.includes("flat") || lower.includes("residential")) {
    return "Residential Project";
  }
  return "Land & Plots";
}

export async function POST(request: Request) {
  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = EnrichSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide raw lead text (min 4 chars)." },
      { status: 400 }
    );
  }

  const { rawText, folder } = parsed.data;
  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s-]?)?\d{5}[\s-]?\d{5}/);
  const urlMatch = rawText.match(/https?:\/\/[^\s,]+/i);

  const city =
    KNOWN_CITIES.find((c) =>
      new RegExp(`\\b${c}\\b`, "i").test(rawText)
    ) ?? "";

  const companyMatch = rawText.match(
    /([A-Z][A-Za-z0-9&\s]{2,40}?(?:Developers|Builders|Infra|Properties|Realty|Landholdings|Capital|Ventures|Homes|Estates|Logistics))/
  );

  // First 2–4 capitalized words at start of snippet typically denote contact name
  const firstSegment = rawText.split(/[-–—,|(\n]/)[0]?.trim() ?? "";
  const cleanName =
    firstSegment.length >= 2 && firstSegment.length <= 60
      ? firstSegment
      : companyMatch?.[1]?.trim() || "Enriched Lead";

  const { numeric, label } = extractNumericDealValue(rawText);
  const propertyType = inferPropertyType(rawText);
  const phone = phoneMatch ? phoneMatch[0].trim() : "";
  const now = new Date().toISOString();

  const record: CrmRecord = {
    id: generateId("crm"),
    folder,
    track:
      folder === "empire"
        ? rawText.toLowerCase().includes("investor")
          ? "Investors & Partners"
          : "Builders & Owners"
        : "Web App / Vibecoding",
    kind: "contact",
    name: cleanName,
    company: companyMatch?.[1]?.trim() ?? "",
    role: rawText.toLowerCase().includes("investor")
      ? "Investor / Partner"
      : "Founder / Builder",
    stage: "researching",
    priority: numeric >= 5_000_000 ? "high" : "medium",
    estimatedValue: label,
    dealValueNumeric: numeric,
    probability: 25,
    propertyType,
    followUpDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    expectedCloseDate: "",
    siteVisitDate: "",
    assignedTo: "Owner",
    audienceSegment: `${propertyType} Decision Maker`,
    industry: "Real Estate Development",
    persona: "",
    location: city,
    painPoints: "",
    pitchAngle: `Offer structured showcase & deal memo for ${propertyType} in ${city || "target market"}.`,
    email: emailMatch ? emailMatch[0] : "",
    phone,
    whatsappNumber: phone.replace(/[^\d]/g, ""),
    website: urlMatch ? urlMatch[0] : "",
    socialHandle: "",
    notes: rawText,
    tags: ["AI Enriched", propertyType],
    customFields: [],
    interactions: [],
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };

  return NextResponse.json({ record });
}
