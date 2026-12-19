const endpoint = "https://generativelanguage.googleapis.com/v1beta/models";
export const preferredModel = () =>
  (process.env.GEMINI_MODEL || "gemini-2.5-flash").replace(/^models\//, "");
export function chatModel(id) {
  return (
    typeof id === "string" &&
    /^gemini-[0-9][a-z0-9.\-]{0,90}$/.test(id) &&
    !/(?:tts|image|audio|live|robotics|embedding|computer-use|deep-research)/.test(
      id,
    )
  );
}
export function apiError(status) {
  if (status === 401 || status === 403)
    return "Gemini denied access. Check your API key and permissions in Settings.";
  if (status === 429)
    return "Gemini quota or rate limit reached. Try another model or try again later.";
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
export async function generate(key, choice, payload, fetcher) {
  let id = choice || preferredModel();
  const send = () =>
    fetcher(endpoint + "/" + encodeURIComponent(id) + ":generateContent", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(45000),
    }).catch(() => null);
  let response = await send();
  if (!choice && response?.status === 404) {
    const ids = await availableModels(key, fetcher).catch(() => []);
    if (ids.length && ids[0] !== id) {
      id = ids[0];
      response = await send();
    }
  }
  return { id, response };
}
