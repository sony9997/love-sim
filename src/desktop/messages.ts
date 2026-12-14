import type { Chat, Game, Thread } from "./engine";
import type { Person } from "./story";
import { recall } from "./recall";

export function sendMessage(game: Game, person: Person, input: string): Game {
  const thread = game.threads[person];
  const sent: Chat = { day: game.day, minutes: game.minutes, from: "me", text: input };
  const { event, cancel, preference, forget } = recall(input);
  const next: Thread = { ...thread, messages: [...(thread?.messages ?? []), sent].slice(-36), unread: false,
    note: forget ? undefined : preference ?? thread?.note,
    reminder: cancel ? undefined : event ? { day: game.day + 1, what: event } : thread?.reminder };
  return { ...game, threads: { ...game.threads, [person]: next } };
}

export function message(game: Game, person: Person, text: string, input?: string, notice?: string): Game {
  const updated = input ? sendMessage(game, person, input) : game;
  const thread = updated.threads[person];
  const received: Chat = { day: game.day, minutes: game.minutes, from: "them", text, ...(notice && { notice }) };
  const next: Thread = { ...thread, messages: [...(thread?.messages ?? []), received].slice(-36), unread: !input };
  return { ...updated, threads: { ...updated.threads, [person]: next } };
}
