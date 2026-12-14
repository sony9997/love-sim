import { useEffect, useRef, useState } from "react";
import { offlineReply, promptFor } from "./dialogue";
import type { Action, Game } from "./engine";
import type { Person } from "./story";

type Status = { phase: "thinking" | "typing"; partial?: string } | undefined;

let sequence = 0;

// Keep each conversation alive when the player closes the phone or changes profiles.
export function useReplies(game: Game, dispatch: (action: Action) => void) {
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const jobs = useRef(new Map<string, () => void>());
  const prefix = game.gender + "/";
  useEffect(() => {
    const pending = jobs.current;
    return () => {
      pending.forEach(cancel => cancel());
      pending.clear();
    };
  }, []);

  function reset() {
    for (const [key, cancel] of jobs.current) {
      if (!key.startsWith(prefix)) continue;
      cancel();
      jobs.current.delete(key);
    }
    setStatuses(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => !key.startsWith(prefix))));
  }

  function send(person: Person, input: string, ai: boolean) {
    const key = prefix + person;
    if (!input.trim() || jobs.current.has(key)) return;
    const status = (value: Status) => setStatuses(previous => ({ ...previous, [key]: value }));
    // Use the pre-send snapshot for context so the prompt includes this turn just once.
    dispatch({ type: "chat", person, input });
    status({ phase: "thinking" });
    const id = String(++sequence);
    const start = performance.now();
    const thinking = ai ? 250 : 450 + Math.min(input.length * 12, 350) + Math.random() * 250;
    const typing = window.setTimeout(() => status({ phase: "typing" }), thinking);
    let partial = "";
    const reveal = ai ? window.setTimeout(() => {
      if (partial && !settled) status({ phase: "typing", partial });
    }, 500) : undefined;
    let timer: number;
    let settled = false;

    function stream(event: Event) {
      const detail = (event as CustomEvent<{ id: string; text: string }>).detail;
      if (detail?.id !== id || settled || typeof detail.text !== "string") return;
      partial = detail.text.trim();
      if (partial && performance.now() - start >= 500) status({ phase: "typing", partial });
    }
    const cancel = () => {
      window.clearTimeout(typing);
      window.clearTimeout(reveal);
      window.clearTimeout(timer);
      window.removeEventListener("fuguang-stream", stream);
    };
    jobs.current.set(key, cancel);

    function finish({ text, error }: { text?: string; error?: string }) {
      if (settled || jobs.current.get(key) !== cancel) return;
      settled = true;
      window.removeEventListener("fuguang-stream", stream);
      window.clearTimeout(timer);
      const answer = text?.trim();
      const response = answer || partial || offlineReply(game, person, input);
      const notice = !ai || answer ? undefined : (error || "模型未返回有效文本")
        + (partial ? "，仅收到部分回复" : "，本次已用离线短句回复");
      const writing = answer || partial ? 500 : Math.min(3200, 650 + response.length * 65 + Math.random() * 350);
      const remaining = thinking + writing - (performance.now() - start);
      timer = window.setTimeout(() => {
        cancel();
        jobs.current.delete(key);
        dispatch({ type: "receive", person, gender: game.gender, response, notice });
        status(undefined);
      }, Math.max(0, remaining));
    }

    if (!ai) {
      finish({});
      return;
    }
    window.addEventListener("fuguang-stream", stream);
    timer = window.setTimeout(() => finish({ error: "AI 回复超时（60 秒）" }), 60000);
    const model = window.webkit?.messageHandlers?.dialogue;
    const unavailable = () => finish({ error: "无法连接游戏的 AI 服务" });
    try {
      if (model) void model.postMessage({ id, prompt: promptFor(game, person, input) }).then(finish, unavailable);
      else unavailable();
    } catch { unavailable(); }
  }

  return { send, reset, status: (person: Person) => statuses[prefix + person] };
}
