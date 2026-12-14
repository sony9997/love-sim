import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Companion from "./Companion";
import { advance, fresh, type Game } from "./engine";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const input = () => screen.getByRole("textbox");
const typing = () => screen.queryByText("正在输入…");

async function openChat(model?: (prompt: string, id: string) => Promise<string | {error: string}>) {
  vi.useFakeTimers();
  const start = fresh(0, "female", "game");
  const walk = advance(start, { type: "walk", person: "su_qingqian" }, 1);
  const meeting = advance(walk, { type: "tick", random: 0 }, 5001);
  let game = advance(meeting, { type: "answer", option: 0 }, 5002);
  vi.stubGlobal("fuguangSave", JSON.stringify({ game }));
  vi.stubGlobal("webkit", { messageHandlers: {
    companion: { postMessage(data: { save?: string }) {
      if (data.save) game = JSON.parse(data.save).game as Game;
    } },
    dialogue: { postMessage: async (request: "" | { prompt: string; id: string }) => {
      if (!request || !model) return model ? "AI 对话" : "离线短句";
      const result = await model(request.prompt, request.id);
      return typeof result === "string" ? { text: result } : result;
    } },
  } });
  render(<Companion native/>);
  await act(async () => { click("再聊聊"); });
  fireEvent.change(input(), { target: { value: "晚安" } });
  click("发送");
  expect(input()).toHaveValue("");
  expect(screen.getByText("晚安")).toHaveClass("me");
  expect(typing()).toBeNull();
  const thread = () => game.threads.su_qingqian!;
  expect(thread().messages).toMatchObject([{ from: "me", text: "晚安" }]);
  return thread;
}

it("shows a thinking pause before typing an offline reply", async () => {
  const thread = await openChat();
  await wait(400);
  expect(typing()).toBeNull();
  await wait(500);
  expect(typing()).toBeVisible();
  expect(thread().messages).toHaveLength(1);
  await wait(4200);
  expect(typing()).toBeNull();
  expect(screen.getByText(/晚安，林夏/)).toHaveClass("them");
  expect(thread().unread).toBe(false);
});

it("saves the sent bubble before a slow AI reply and preserves the next draft", async () => {
  const model = vi.fn<(prompt: string) => Promise<string>>(() => new Promise<string>(resolve => setTimeout(() => resolve("做个好梦。"), 3000)));
  const thread = await openChat(model);
  expect(model.mock.calls[0][0].match(/林夏：晚安/g)).toHaveLength(1);
  await wait(300);
  expect(typing()).toBeVisible();
  fireEvent.change(input(), { target: { value: "明天见" } });
  expect(screen.getByRole("button", { name: "发送" })).toBeDisabled();
  await wait(2710);
  expect(typing()).toBeNull();
  expect(screen.getByText("做个好梦。")).toHaveClass("them");
  expect(input()).toHaveValue("明天见");
  expect(thread().messages).toHaveLength(2);
});

it("keeps the typing state visible even on an instant AI reply", async () => {
  const thread = await openChat(async () => "明早见。");
  await wait(300);
  expect(typing()).toBeVisible();
  expect(thread().messages).toHaveLength(1);
  await wait(500);
  expect(typing()).toBeNull();
  expect(screen.getByText("明早见。")).toBeVisible();
});

it("uses a single offline fallback on timeout and ignores late responses", async () => {
  const thread = await openChat(() => new Promise(resolve => setTimeout(() => resolve("迟到的回复"), 62000)));
  await wait(19000);
  expect(typing()).toBeVisible();
  await wait(41010);
  expect(screen.getByText(/AI 回复超时/)).toBeVisible();
  expect(typing()).toBeNull();
  await wait(3000);
  expect(thread().messages).toHaveLength(2);
  expect(thread().messages[1].text).toContain("晚安，林夏");
});

it("delivers an in-flight reply only to the profile that sent the message", async () => {
  const thread = await openChat(async () => "林夏，明早见。");
  click("手帐");
  click("切换主角");
  click(/林轩 · 男生/);
  await wait(1000);
  expect(thread()).toBeUndefined();
  click("手帐");
  click("切换主角");
  click(/林夏 · 女生/);
  expect(thread().unread).toBe(true);
  expect(thread().messages.at(-1)?.text).toBe("林夏，明早见。");
});

it("updates one live bubble after the old timeout and commits only the finished reply", async () => {
  const thread = await openChat((_, id) => new Promise(resolve => {
    const push = (id: string, text: string) => window.dispatchEvent(new CustomEvent("fuguang-stream", { detail: { id, text } }));
    setTimeout(() => push("another", "其他人"), 1000);
    setTimeout(() => push(id, "明早"), 20000);
    setTimeout(() => push(id, "明早见"), 20500);
    setTimeout(() => resolve("明早见。"), 21000);
  }));
  await wait(1200);
  expect(screen.queryByText("其他人")).toBeNull();
  await wait(19000);
  expect(screen.getByText("明早")).toHaveAttribute("aria-busy", "true");
  expect(thread().messages).toHaveLength(1);
  await wait(500);
  expect(screen.getByText("明早见")).toBeVisible();
  expect(typing()).toBeNull();
  await wait(500);
  expect(thread().messages.map(m => m.text)).toEqual(["晚安", "明早见。"]);
  expect(screen.getByText("明早见。")).not.toHaveAttribute("aria-busy");
});

it("preserves partial content and reports the cause if the connection drops", async () => {
  const thread = await openChat((_, id) => new Promise(resolve => {
    setTimeout(() => window.dispatchEvent(new CustomEvent("fuguang-stream", { detail: { id, text: "早点休息" } })), 1000);
    setTimeout(() => resolve({ error: "连接中断" }), 1200);
  }));
  await wait(2000);
  expect(thread().messages[1]).toMatchObject({ text: "早点休息", notice: "连接中断，仅收到部分回复" });
  expect(screen.getByText(/仅收到部分/)).toBeVisible();
});
