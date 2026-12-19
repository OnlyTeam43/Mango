export function greeting(text) {
  const match =
    /^(hi+|hello+|hey+|namaste|नमस्ते|नमस्कार|हाय|हैलो|हेलो|👋)(?:[ ,]+(?:monga|मोंगा|मौंगा))?[\s.!?,।👋]*$/iu.exec(
      text.trim(),
    );
  if (!match) return "";
  return /^([नह]|namaste)/i.test(match[1])
    ? "नमस्ते! आज मैं आपकी क्या मदद कर सकता हूँ?"
    : "Hi! How can I help you today?";
}
