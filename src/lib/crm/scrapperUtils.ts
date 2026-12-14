import { generateId } from "@/lib/utils";
import type { CrmScrapedGroup, CrmScrapedMember } from "@/types/crmPlatform";

export function normalizeDigits(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

/**
 * Extracts unique phone numbers (and optional nearby display name) from copied WhatsApp group text,
 * CSV/chat exports, or accessibility screen dumps.
 */
export function extractPhoneNumbersFromText(
  rawText: string
): { phone: string; displayName?: string }[] {
  const seen = new Set<string>();
  const results: { phone: string; displayName?: string }[] = [];
  const phoneRegex = /\+?\d[\d\s().-]{6,18}\d/g;

  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const matches = line.match(phoneRegex);
    if (!matches) continue;

    for (const rawMatch of matches) {
      const cleaned = rawMatch.trim().replace(/\s+/g, " ");
      const digits = normalizeDigits(cleaned);
      // Skip likely YYYY-MM-DD / timestamp numbers and accept realistic phone lengths (8..15 digits)
      if (digits.length < 8 || digits.length > 15) continue;
      if (/^\d{4}[-/]\d{2}[-/]\d{2}$/.test(cleaned)) continue;
      if (seen.has(digits)) continue;
      seen.add(digits);

      const formatted = cleaned.startsWith("+")
        ? `+${digits}`
        : digits.length === 10
        ? `+91${digits}`
        : `+${digits}`;

      const remainder = line
        .replace(rawMatch, " ")
        .replace(/[~|,:;\-•]+/g, " ")
        .trim();
      const displayName =
        remainder.length >= 2 && remainder.length <= 48 && !/^\d+$/.test(remainder)
          ? remainder
          : undefined;

      results.push({ phone: formatted, displayName });
    }
  }

  return results;
}

export function mergeGroupScrape(
  existingGroups: CrmScrapedGroup[] | undefined,
  input: {
    groupName: string;
    source?: "whatsapp_group" | "text_import";
    members: { phone: string; displayName?: string }[];
  }
): { nextGroups: CrmScrapedGroup[]; group: CrmScrapedGroup; addedCount: number } {
  const now = new Date().toISOString();
  const groupName = input.groupName.trim() || "WhatsApp Group";
  const current = [...(existingGroups ?? [])];
  const idx = current.findIndex(
    (g) => g.groupName.trim().toLowerCase() === groupName.toLowerCase()
  );

  const existingMembers: CrmScrapedMember[] = idx >= 0 ? [...current[idx].members] : [];
  const byDigits = new Map<string, CrmScrapedMember>();
  for (const m of existingMembers) {
    const key = normalizeDigits(m.phone);
    if (key) byDigits.set(key, m);
  }

  let addedCount = 0;
  for (const item of input.members) {
    const digits = normalizeDigits(item.phone);
    if (digits.length < 8 || digits.length > 15) continue;
    const normalizedPhone = item.phone.trim().startsWith("+") ? `+${digits}` : item.phone.trim();
    const prev = byDigits.get(digits);
    if (!prev) {
      addedCount += 1;
      byDigits.set(digits, {
        phone: normalizedPhone,
        displayName: item.displayName?.trim() || undefined,
        capturedAt: now,
      });
    } else if (!prev.displayName && item.displayName?.trim()) {
      byDigits.set(digits, { ...prev, displayName: item.displayName.trim() });
    }
  }

  const updatedGroup: CrmScrapedGroup = {
    id: idx >= 0 ? current[idx].id : generateId("grp"),
    groupName,
    source: input.source ?? (idx >= 0 ? current[idx].source : "whatsapp_group"),
    members: Array.from(byDigits.values()),
    updatedAt: now,
  };

  const withoutExisting = idx >= 0 ? current.filter((_, i) => i !== idx) : current;
  return {
    nextGroups: [updatedGroup, ...withoutExisting],
    group: updatedGroup,
    addedCount,
  };
}
