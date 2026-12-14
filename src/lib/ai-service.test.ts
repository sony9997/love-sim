import { afterEach, expect, it, vi } from "vitest";
import { AIService } from "./ai-service";
import { useGameStore } from "./store";

afterEach(() => {
    vi.unstubAllGlobals();
    AIService.resetConversationContext("su_qingqian");
});

it("answers locally without even contacting the developer route", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const state = useGameStore.getState();
    expect(await AIService.getAgentResponse("su_qingqian", "好累", { ...state, language: "zh" })).toContain("慢慢讲");
    expect(await AIService.getAgentResponse("su_qingqian", "Hi", { ...state, language: "en" })).toContain("window");
    expect(fetchMock).not.toHaveBeenCalled();
});

it("falls back to a local character line if the configured service fails", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    const state = { ...useGameStore.getState(), language: "zh" as const };
    expect(await AIService.getAgentResponse("su_qingqian", "拍照", state, true)).toContain("证件照");
    expect(fetchMock).toHaveBeenCalledTimes(1);
});
