export const actions = ["connect", "status", "disconnect", "send"];
export const uuid = value => typeof value === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
export function validContent({text, image}) {
  if (typeof text !== "string" || text.length > (image ? 1024 : 4000)) return false;
  if (image == null) return !!text.trim();
  if (typeof image.data !== "string" || image.data.length > 2796204 ||
      !/^[a-zA-Z0-9+/]+={0,2}$/.test(image.data)) return false;
  const bytes = Buffer.from(image.data, "base64");
  if (bytes.length > 2*1024*1024 || bytes.length < 16) return false;
  return (image.mime === "image/png" && bytes.subarray(0,8).toString("hex") === "89504e470d0a1a0a") ||
    (image.mime === "image/jpeg" && bytes.subarray(0,3).toString("hex") === "ffd8ff");
}
