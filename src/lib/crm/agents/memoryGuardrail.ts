import type {
  CrmBrandProfile,
  CrmChannelSource,
  CrmContact,
  CrmKnowledgeChunk,
  CrmKnowledgeDoc,
  CrmLeadMemory,
} from "@/types/crmPlatform";
import { cosineSimilarity, deterministicEmbed, generateWithLlm } from "./llmAdapter";

export function chunkText(text: string, maxChars = 420): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  const paragraphs = cleaned.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    const piece = para.trim();
    if (!piece) continue;
    if ((current + "\n\n" + piece).trim().length <= maxChars) {
      current = current ? `${current}\n\n${piece}` : piece;
    } else {
      if (current) chunks.push(current);
      if (piece.length <= maxChars) {
        current = piece;
      } else {
        for (let i = 0; i < piece.length; i += maxChars) {
          chunks.push(piece.slice(i, i + maxChars));
        }
        current = "";
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function buildKnowledgeChunks(docs: CrmKnowledgeDoc[]): CrmKnowledgeChunk[] {
  const chunks: CrmKnowledgeChunk[] = [];
  for (const doc of docs) {
    const pieces = chunkText(doc.content);
    pieces.forEach((content, idx) => {
      chunks.push({
        id: `${doc.id}_chk_${idx + 1}`,
        docId: doc.id,
        docTitle: doc.title,
        content,
        embedding: deterministicEmbed(content),
      });
    });
  }
  return chunks;
}

export function retrieveKnowledge(
  query: string,
  docs: CrmKnowledgeDoc[],
  topK = 3
): CrmKnowledgeChunk[] {
  const chunks = buildKnowledgeChunks(docs);
  if (chunks.length === 0) return [];
  const qVec = deterministicEmbed(query);
  const qWords = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scored = chunks.map((chunk) => {
    const vecScore = cosineSimilarity(qVec, chunk.embedding);
    const lc = chunk.content.toLowerCase();
    const lexicalHits = qWords.reduce(
      (sum, w) => sum + (lc.includes(w) ? 0.15 : 0),
      0
    );
    return {
      ...chunk,
      score: Number((vecScore + lexicalHits).toFixed(4)),
    };
  });

  return scored
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, topK)
    .filter((c) => (c.score ?? 0) > 0.05);
}

export function enforceBannedWords(
  text: string,
  bannedWords: string[]
): { sanitized: string; stripped: string[] } {
  let out = text;
  const stripped: string[] = [];
  for (const word of bannedWords) {
    const trimmed = word.trim();
    if (!trimmed) continue;
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    if (regex.test(out)) {
      stripped.push(trimmed);
      out = out.replace(regex, "").replace(/\s{2,}/g, " ").trim();
    }
  }
  return { sanitized: out, stripped };
}

export function buildHumanReplySystemPrompt(params: {
  brand: CrmBrandProfile;
  contact: CrmContact;
  channel: CrmChannelSource;
  knowledgeHits: CrmKnowledgeChunk[];
}): string {
  const { brand, contact, channel, knowledgeHits } = params;
  const channelNote =
    channel === "whatsapp" || channel === "instagram_dm" || channel === "instagram_comment"
      ? "Write like a real human on WhatsApp/Instagram: warm, crisp, 1-3 short sentences, natural phrasing, zero robotic bullet walls."
      : channel === "website_chat"
      ? "Write like a helpful human concierge in live chat: direct, concise, conversational, end with one helpful question."
      : "Write a clear, natural email/message matching our brand voice with our signature.";

  return [
    `You represent ${brand.companyName} (${brand.industry}).`,
    `BRAND VOICE: Tone=${brand.voice.tone}.`,
    `DOs: ${brand.voice.dos.join("; ")}`,
    `DON'Ts: ${brand.voice.donts.join("; ")}`,
    `BANNED WORDS (NEVER USE): ${brand.voice.bannedWords.join(", ") || "none"}`,
    `PRODUCTS/SERVICES: ${brand.productsServices.join(" | ")}`,
    `PRICING RULES: ${brand.pricingRules}`,
    `USPs: ${brand.usps.join(" | ")}`,
    `POLICIES: Refund=${brand.policies.refund} | Shipping=${brand.policies.shipping} | SLA=${brand.policies.sla}`,
    `FAQs: ${brand.faqs.map((f) => `Q:${f.q} -> A:${f.a}`).join(" || ")}`,
    `KNOWLEDGE BASE MATCHES: ${
      knowledgeHits.length > 0
        ? knowledgeHits.map((k) => `[${k.docTitle}] ${k.content}`).join("\n")
        : "No specific knowledge doc matched."
    }`,
    `LEAD MEMORY for ${contact.name} (${contact.company || "Individual"}, source=${contact.source}):`,
    `Summary: ${contact.memory.summary}`,
    `Preferences: ${contact.memory.preferences.join(", ") || "Unknown"}`,
    `Objections: ${contact.memory.objections.join(", ") || "None noted"}`,
    `Sentiment: ${contact.memory.sentiment}`,
    `STRICT GROUNDING RULE: Never invent pricing, timelines, discounts, or promises not present in Brand Memory, Knowledge Base, or Lead Memory above. If the user asks something not covered, explicitly say "I'll confirm and get back to you" and offer to check with the team.`,
    channelNote,
    brand.voice.signature && channel === "email"
      ? `Include signature: ${brand.voice.signature}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildFallbackHumanReply(params: {
  brand: CrmBrandProfile;
  contact: CrmContact;
  channel: CrmChannelSource;
  lastInbound: string;
  knowledgeHits: CrmKnowledgeChunk[];
}): { reply: string; usedMemoryFact: boolean } {
  const { brand, contact, channel, lastInbound, knowledgeHits } = params;
  const firstName = contact.name.split(" ")[0] || "there";
  const q = lastInbound.toLowerCase();

  // Check FAQs first
  const matchedFaq = brand.faqs.find((f) => {
    const words = f.q
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);
    return words.some((w) => q.includes(w));
  });

  let coreLine = "";
  let usedMemoryFact = false;

  if (matchedFaq) {
    coreLine = matchedFaq.a;
    usedMemoryFact = true;
  } else if (
    q.includes("price") ||
    q.includes("cost") ||
    q.includes("plan") ||
    q.includes("pricing") ||
    q.includes("budget")
  ) {
    const firstSentence = brand.pricingRules.split(/(?<=\.)\s+/)[0] || brand.pricingRules;
    coreLine = `${firstSentence} Which channel or team size are you planning for so I can recommend the right fit?`;
    usedMemoryFact = true;
  } else if (q.includes("refund") || q.includes("cancel")) {
    coreLine = brand.policies.refund;
    usedMemoryFact = true;
  } else if (knowledgeHits[0]) {
    coreLine = knowledgeHits[0].content;
    usedMemoryFact = true;
  } else if (
    q.includes("hi") ||
    q.includes("hello") ||
    q.includes("hey") ||
    q.includes("namaste")
  ) {
    coreLine = `Good to hear from you! How can we help you get started with ${brand.companyName} today?`;
    usedMemoryFact = true;
  } else if (
    q.includes("call") ||
    q.includes("demo") ||
    q.includes("meeting") ||
    q.includes("time")
  ) {
    coreLine =
      "Sure, happy to jump on a quick call and show you everything live. What time works best for you today or tomorrow?";
    usedMemoryFact = true;
  } else if (
    q.includes("custom") ||
    q.includes("enterprise") ||
    q.includes("guarantee") ||
    q.includes("discount")
  ) {
    coreLine =
      "I'll confirm and get back to you right after checking with our specialist team on the exact details.";
    usedMemoryFact = true;
  } else {
    coreLine = `Got your message — happy to help with "${lastInbound.slice(0, 70)}". Could you share a quick detail on what you're looking for so I give you the exact next step?`;
    usedMemoryFact = true;
  }

  const greeting =
    channel === "instagram_dm" || channel === "instagram_comment" || channel === "whatsapp"
      ? `Hey ${firstName}!`
      : `Hi ${firstName},`;

  const signOff =
    channel === "email" && brand.voice.signature
      ? `\n\n${brand.voice.signature}`
      : "";

  return {
    reply: `${greeting} ${coreLine}${signOff}`,
    usedMemoryFact,
  };
}

export async function generateGroundedHumanReply(params: {
  brand: CrmBrandProfile;
  contact: CrmContact;
  docs: CrmKnowledgeDoc[];
  channel?: CrmChannelSource;
  instruction?: string;
  overrideGeminiKey?: string;
}): Promise<{
  reply: string;
  providerUsed: string;
  knowledgeHits: CrmKnowledgeChunk[];
  strippedBannedWords: string[];
}> {
  const channel = params.channel ?? params.contact.source;
  const lastLeadMsg =
    [...params.contact.messages]
      .reverse()
      .find((m) => m.sender === "lead")?.text ||
    params.instruction ||
    "Follow up with the lead";

  const knowledgeHits = retrieveKnowledge(
    `${lastLeadMsg} ${params.contact.memory.summary}`,
    params.docs,
    3
  );

  const systemPrompt = buildHumanReplySystemPrompt({
    brand: params.brand,
    contact: params.contact,
    channel,
    knowledgeHits,
  });

  const recentTranscript = params.contact.messages
    .slice(-15)
    .map((m) =>
      `${m.sender === "lead" ? `${params.contact.name} (THEM)` : "MY TEAM (US)"}: ${m.text}`
    )
    .join("\n");

  const userPrompt = [
    `Channel: ${channel}`,
    recentTranscript ? `Recent conversation:\n${recentTranscript}` : "",
    params.instruction ? `Goal/Instruction: ${params.instruction}` : "",
    `CRITICAL PERSPECTIVE: Draft the NEXT outgoing reply FROM MY TEAM (US) TO ${params.contact.name} (THEM). Respond to what ${params.contact.name} just said from OUR side — never roleplay as ${params.contact.name}.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const llm = await generateWithLlm({
    systemPrompt,
    userPrompt,
    preferredProvider: "gemini",
    overrideGeminiKey: params.overrideGeminiKey,
    temperature: 0.4,
    maxTokens: 320,
  });

  const rawText =
    llm?.text ??
    buildFallbackHumanReply({
      brand: params.brand,
      contact: params.contact,
      channel,
      lastInbound: lastLeadMsg,
      knowledgeHits,
    }).reply;

  const { sanitized, stripped } = enforceBannedWords(
    rawText,
    params.brand.voice.bannedWords
  );

  return {
    reply: sanitized,
    providerUsed: llm ? `${llm.providerUsed} (${llm.modelUsed})` : "sandbox-memory",
    knowledgeHits,
    strippedBannedWords: stripped,
  };
}

export function refreshLeadMemoryFromMessage(
  existing: CrmLeadMemory,
  messageText: string,
  source: CrmChannelSource
): CrmLeadMemory {
  const lc = messageText.toLowerCase();
  const nextPrefs = new Set(existing.preferences);
  const nextObj = new Set(existing.objections);

  if (lc.includes("whatsapp")) nextPrefs.add("Prefers WhatsApp updates");
  if (lc.includes("instagram") || source === "instagram_dm")
    nextPrefs.add("Engaged via Instagram");
  if (lc.includes("demo") || lc.includes("call"))
    nextPrefs.add("Interested in live demo");
  if (lc.includes("price") || lc.includes("expensive") || lc.includes("cost"))
    nextObj.add("Asked about pricing / ROI");
  if (lc.includes("later") || lc.includes("next month") || lc.includes("busy"))
    nextObj.add("Timeline / bandwidth constraint");

  let sentiment: CrmLeadMemory["sentiment"] = existing.sentiment;
  if (lc.includes("urgent") || lc.includes("today") || lc.includes("asap")) {
    sentiment = "urgent";
  } else if (
    lc.includes("love") ||
    lc.includes("sounds good") ||
    lc.includes("yes") ||
    lc.includes("interested")
  ) {
    sentiment = "positive";
  } else if (lc.includes("not sure") || lc.includes("expensive") || lc.includes("wait")) {
    sentiment = "hesitant";
  }

  const trimmed = messageText.trim().slice(0, 140);
  const updatedSummary = existing.summary
    ? `${existing.summary.split(" | Latest:")[0]} | Latest (${source}): "${trimmed}"`
    : `Inbound via ${source}: "${trimmed}"`;

  return {
    ...existing,
    summary: updatedSummary.slice(0, 420),
    preferences: Array.from(nextPrefs),
    objections: Array.from(nextObj),
    sentiment,
    lastUpdatedAt: new Date().toISOString(),
  };
}
