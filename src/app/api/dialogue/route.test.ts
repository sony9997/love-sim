import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { dialogueConfig } from "./config";

const settings = {
  LOVE_SIM_AI_ENABLED: "true",
  OPENAI_API_KEY: "test-only==",
  OPENAI_BASE_URL: "https://gateway.invalid/api/v1/",
  OPENAI_MODEL: "demo/model",
};
const send = (origin = "http://localhost:3000") => POST(new Request("http://localhost:3000/api/dialogue", {
  method: "POST", headers: { host: "localhost:3000", origin }, body: JSON.stringify({ prompt: "你好" }),
}));

describe("optional chat completions", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock.mockReset());
    vi.stubEnv("NODE_ENV", "development");
    for (const [field, value] of Object.entries(settings)) vi.stubEnv(field, value);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it.each(Object.keys(settings))("stays offline without %s", async field => {
    vi.stubEnv(field, " ");
    expect(dialogueConfig()).toBeNull();
    expect((await send()).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects disabled, cross-origin and production use", async () => {
    expect((await send("http://localhost:4000")).status).toBe(403);
    vi.stubEnv("LOVE_SIM_AI_ENABLED", "false");
    expect((await send()).status).toBe(403);
    vi.stubEnv("LOVE_SIM_AI_ENABLED", "true");
    vi.stubEnv("NODE_ENV", "production");
    expect((await send()).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts local endpoints but rejects unsafe remote URLs", () => {
    for (const base of ["http://gateway.invalid", "https://a:b@gateway.invalid", "https://gateway.invalid/?query"]) {
      vi.stubEnv("OPENAI_BASE_URL", base);
      expect(dialogueConfig()).toBeNull();
    }
    vi.stubEnv("OPENAI_BASE_URL", "http://127.0.0.1:8989/v1");
    expect(dialogueConfig()?.endpoint).toBe("http://127.0.0.1:8989/v1/chat/completions");
  });

  it("sends a non-streaming request and returns just the text", async () => {
    fetchMock.mockResolvedValue(Response.json({ choices: [{ message: { content: "  你好  " } }] }));
    expect(await (await send()).json()).toEqual({ text: "你好" });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://gateway.invalid/api/v1/chat/completions");
    expect(options.headers.authorization).toBe("Bearer test-only==");
    expect(options.redirect).toBe("error");
    expect(JSON.parse(options.body)).toEqual({
      model: "demo/model", messages: [{ role: "user", content: "你好" }], stream: false,
    });
  });

  it("does not expose provider errors or accept empty replies", async () => {
    fetchMock.mockResolvedValueOnce(new Response("sensitive", { status: 401 }))
      .mockResolvedValueOnce(Response.json({ choices: [] }))
      .mockRejectedValueOnce(new Error("timeout"));
    for (let i = 0; i < 3; i++) {
      const reply = await send();
      expect(reply.status).toBe(502);
      expect(await reply.text()).toBe("");
    }
  });
});
