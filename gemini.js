import { lines } from "./chat-stream.js";
const endpoint = "https://generativelanguage.googleapis.com/v1beta/models";
export const preferredModel = () =>
  (process.env.GEMINI_MODEL || "gemini-flash-latest").replace(/^models\//, "");
export function chatModel(id) {
  return (
    typeof id === "string" &&
    /^(?:gemini-[0-9][a-z0-9.-]{0,90}|gemini-(?:flash|flash-lite|pro)-latest)$/.test(
      id,
    ) &&
    !/(?:tts|image|audio|live|robotics|embedding|computer-use|deep-research)/.test(
      id,
    )
  );
}
export function apiError(status, automatic = false) {
  if (status === 401 || status === 403)
    return "Gemini denied access. Check your API key and permissions in Settings.";
  if (status === 429)
    return "Gemini quota or rate limit reached. Try another model or try again later.";
  if (status === 404 && automatic)
    return "No Gemini model responded in Auto. Test the API key in Settings or retry later.";
  if (status === 404)
    return "This model is unavailable. Choose Auto or another Gemini model.";
  if (status === 400)
    return "Gemini rejected this request. Check the key, model and attachment type.";
  if (!status) return "Gemini did not respond. Check the connection and retry.";
  return "Gemini is temporarily unavailable. Please try again.";
}
export async function availableModels(key, fetcher = fetch) {
  const response = await fetcher(endpoint + "?pageSize=1000", {
    headers: { "x-goog-api-key": key },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!response?.ok)
    throw Object.assign(Error(apiError(response?.status)), { status: 502 });
  const { models = [] } = await response.json();
  const items = models
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""))
    .filter(chatModel);
  const stable = (id) => !/(preview|exp|experimental)/.test(id);
  const best =
    items.find((id) => id === preferredModel()) ||
    items.find((id) => stable(id) && id.endsWith("-flash")) ||
    items.find(stable) ||
    items[0];
  if (!best)
    throw Object.assign(
      Error("No Gemini chat models available for this key."),
      { status: 502 },
    );
  return [best, ...items.filter((id) => id !== best)];
}
// Keep automatic routing separate from an explicit model choice. A model
// can still appear in ListModels after its generation endpoint stops working.
export async function generate(
  key,
  choice,
  payload,
  fetcher = fetch,
  stream = false,
) {
  const automatic = !choice || choice === "auto";
  const candidates = [automatic ? preferredModel() : choice];
  const body = JSON.stringify(payload);
  const deadline = AbortSignal.timeout(45000);
  let response, id;
  for (let i = 0; i < Math.min(4, candidates.length); i++) {
    id = candidates[i];
    response = await fetcher(
      endpoint +
        "/" +
        encodeURIComponent(id) +
        (stream ? ":streamGenerateContent?alt=sse" : ":generateContent"),
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body,
        redirect: "error",
        signal: deadline,
      },
    ).catch(() => null);
    if (
      !automatic ||
      ![404, 502, 503, 504].includes(response?.status) ||
      deadline.aborted
    )
      break;
    if (i === 0) {
      const listed = await availableModels(key, fetcher).catch(() => []);
      const rank = (name) =>
        (name.includes("flash") ? 0 : 4) +
        (/preview|exp/.test(name) ? 2 : 0) +
        (name.includes("lite") ? 1 : 0);
      const alternatives = new Set([
        ...listed.sort((a, b) => rank(a) - rank(b)),
        "gemini-flash-latest",
        "gemini-flash-lite-latest",
      ]);
      alternatives.delete(id);
      candidates.push(...alternatives);
    }
    if (i + 1 < Math.min(4, candidates.length))
      await response.body?.cancel().catch(() => {});
  }
  return { id, response };
}

export function replyText(out) {
  return visibleText(out).trim();
}
function visibleText(out) {
  return (out.candidates?.[0]?.content?.parts || [])
    .filter((x) => !x.thought && x.text)
    .map((x) => x.text)
    .join("");
}

export async function readGeminiStream(body, onText) {
  let answer = "",
    usageMetadata;
  for await (const row of lines(body)) {
    if (!row.startsWith("data:")) continue;
    const data = row.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    const event = JSON.parse(data);
    if (event.error) throw Error("Gemini reply interrupted. Please retry.");
    usageMetadata = event.usageMetadata || usageMetadata;
    const text = visibleText(event);
    if (text) {
      answer += text;
      onText(text);
    }
  }
  return {
    candidates: [{ content: { parts: [{ text: answer }] } }],
    usageMetadata,
  };
}
