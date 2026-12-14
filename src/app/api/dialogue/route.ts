import { dialogueConfig } from "./config";

export async function POST(request: Request) {
  const config = dialogueConfig();
  const origin = request.headers.get("origin");
  if (!config || !origin || !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
      new URL(origin).host !== request.headers.get("host")) {
    return new Response(null, { status: 403 });
  }
  const data = await request.json().catch(() => null);
  if (typeof data?.prompt !== "string" || !data.prompt.trim() || data.prompt.length > 16000) {
    return new Response(null, { status: 400 });
  }
  try {
    const result = await fetch(config.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + config.key },
      body: JSON.stringify({
        model: config.model,
        messages: [{ role: "user", content: data.prompt }],
        stream: false,
      }),
      redirect: "error", signal: AbortSignal.timeout(15000),
    });
    if (result.ok) {
      const answer = (await result.json()).choices?.[0]?.message?.content;
      if (typeof answer === "string" && answer.trim()) {
        return Response.json({ text: Array.from(answer.trim()).slice(0, 240).join("") });
      }
    }
  } catch { /* Never forward provider errors to the browser. */ }
  return new Response(null, { status: 502 });
}
