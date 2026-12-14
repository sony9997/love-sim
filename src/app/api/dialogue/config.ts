// Server only. The page passes just the enabled flag to the client.
export function dialogueConfig() {
  if (process.env.NODE_ENV !== "development" || process.env.LOVE_SIM_AI_ENABLED !== "true") return null;
  const key = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  const base = process.env.OPENAI_BASE_URL?.trim();
  if (!key || !model || !base || ![key, model, base].every(s => /^[!-~]+$/.test(s)) ||
      /[\\?#]/.test(base) || !/^https?:\/\//.test(base) || !URL.canParse(base)) return null;
  const url = new URL(base);
  if (url.username || url.password || (url.protocol === "http:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) return null;
  url.pathname = url.pathname.replace(/\/+$/, "") + "/chat/completions";
  return { endpoint: url.href, key, model };
}
