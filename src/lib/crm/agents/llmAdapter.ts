import type { LlmProviderName } from "@/types/crmPlatform";

export interface LlmGenerateRequest {
  systemPrompt: string;
  userPrompt: string;
  preferredProvider?: LlmProviderName;
  overrideGeminiKey?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LlmGenerateResponse {
  text: string;
  providerUsed: LlmProviderName;
  modelUsed: string;
}

function detectAvailableProvider(
  preferred?: LlmProviderName
): LlmProviderName {
  if (preferred === "gemini" && process.env.GEMINI_API_KEY) return "gemini";
  if (preferred === "openai" && process.env.OPENAI_API_KEY) return "openai";
  if (preferred === "anthropic" && process.env.ANTHROPIC_API_KEY)
    return "anthropic";

  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "sandbox";
}

export function getConfiguredProviders(): {
  activeDefault: LlmProviderName;
  configured: Record<Exclude<LlmProviderName, "sandbox">, boolean>;
} {
  return {
    activeDefault: detectAvailableProvider("gemini"),
    configured: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      openai: Boolean(process.env.OPENAI_API_KEY),
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    },
  };
}

async function callGemini(
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.45,
  maxTokens = 700,
  overrideKey?: string
): Promise<LlmGenerateResponse | null> {
  const apiKey = overrideKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const candidateModels = Array.from(
    new Set([
      process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
      "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
      "gemini-3-flash-preview",
      "gemini-2.5-flash",
    ])
  );

  for (const model of candidateModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
          },
        }),
      });

      if (!res.ok) {
        // Try next available Gemini model on 404/unsupported model errors
        if (res.status === 404 || res.status === 400) continue;
        return null;
      }

      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("")
        .trim();

      if (text) {
        return { text, providerUsed: "gemini", modelUsed: model };
      }
    } catch {
      continue;
    }
  }

  return null;
}

async function callOpenAi(
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.45,
  maxTokens = 700
): Promise<LlmGenerateResponse | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!res.ok) return null;
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) return null;
  return { text, providerUsed: "openai", modelUsed: model };
}

async function callAnthropic(
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.45,
  maxTokens = 700
): Promise<LlmGenerateResponse | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  const model = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest";

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      temperature,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!res.ok) return null;
  const json = (await res.json()) as {
    content?: { type?: string; text?: string }[];
  };
  const text = json.content
    ?.map((c) => (c.type === "text" ? c.text ?? "" : ""))
    .join("")
    .trim();
  if (!text) return null;
  return { text, providerUsed: "anthropic", modelUsed: model };
}

export async function generateWithLlm(
  req: LlmGenerateRequest
): Promise<LlmGenerateResponse | null> {
  const chosen = req.overrideGeminiKey?.trim()
    ? "gemini"
    : detectAvailableProvider(req.preferredProvider);
  try {
    if (chosen === "gemini") {
      const out = await callGemini(
        req.systemPrompt,
        req.userPrompt,
        req.temperature,
        req.maxTokens,
        req.overrideGeminiKey
      );
      if (out) return out;
    }
    if (chosen === "openai") {
      const out = await callOpenAi(
        req.systemPrompt,
        req.userPrompt,
        req.temperature,
        req.maxTokens
      );
      if (out) return out;
    }
    if (chosen === "anthropic") {
      const out = await callAnthropic(
        req.systemPrompt,
        req.userPrompt,
        req.temperature,
        req.maxTokens
      );
      if (out) return out;
    }
  } catch {
    return null;
  }
  return null;
}

/** Deterministic 64-dim fallback embedding + Gemini text-embedding-004 support */
export function deterministicEmbed(text: string, dims = 64): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  for (const tok of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < tok.length; i += 1) {
      hash ^= tok.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dims;
    vec[idx] += 1;
  }

  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(5)));
}

export async function embedText(text: string): Promise<number[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "models/text-embedding-004",
            content: { parts: [{ text: text.slice(0, 4000) }] },
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as { embedding?: { values?: number[] } };
        if (Array.isArray(json.embedding?.values) && json.embedding.values.length > 0) {
          return json.embedding.values;
        }
      }
    } catch {
      // Fall back to local vector
    }
  }
  return deterministicEmbed(text);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 0 ? dot / denom : 0;
}
