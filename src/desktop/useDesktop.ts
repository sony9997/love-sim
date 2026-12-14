import { useEffect, useState, useCallback } from "react";
import type { Action } from "./engine";
import { people, type Person } from "./story";

type Point = { x: number; y: number };
function clamp(p: Point): Point {
  return {
    x: Math.min(innerWidth - 93, Math.max(93, p.x)),
    y: Math.min(innerHeight - 75, Math.max(75, p.y)),
  };
}

export function useDesktop(native: boolean, compact: boolean, ready: boolean, shrink: (c: boolean) => void, dispatch: (a: Action) => void) {
  const [activityStep, step] = useState(0);
  const [petting, pet] = useState(false);
  const [travel, steer] = useState<"pick" | "move" | null>(null);
  const [position, place] = useState<Point | null>(null);
  const [duration, setDuration] = useState(0);
  const [arrival, mark] = useState(false);

  const start = useCallback(() => {
    if (!ready) return;
    shrink(true);
    steer("pick");
  }, [ready, shrink]);

  const arrive = useCallback((person?: Person) => {
    steer(null);
    dispatch({ type: "arrived" });
    if (person && people.includes(person)) dispatch({ type: "pass", person, direct: true });
    mark(true);
  }, [dispatch]);

  useEffect(() => {
    if (!compact || !ready) return;
    const id = window.setInterval(() => step(n => n + 1), 12500);
    return () => clearInterval(id);
  }, [compact, ready]);

  useEffect(() => {
    if (!petting && !arrival) return;
    const id = window.setTimeout(() => { pet(false); mark(false); }, 2800);
    return () => clearTimeout(id);
  }, [petting, arrival]);

  useEffect(() => {
    const cancel = () => steer(null);
    const petting = () => { if (ready) { shrink(true); pet(true); } };
    const moving = () => steer("move");
    const done = (event: Event) => arrive((event as CustomEvent<Person>).detail);
    const resize = () => place(p => p && clamp(p));
    window.addEventListener("fuguang-point", start);
    window.addEventListener("fuguang-pet", petting);
    window.addEventListener("fuguang-moving", moving);
    window.addEventListener("fuguang-arrival", done);
    window.addEventListener("fuguang-cancel", cancel);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("fuguang-point", start);
      window.removeEventListener("fuguang-pet", petting);
      window.removeEventListener("fuguang-moving", moving);
      window.removeEventListener("fuguang-arrival", done);
      window.removeEventListener("fuguang-cancel", cancel);
      window.removeEventListener("resize", resize);
    };
  }, [arrive, ready, shrink, start]);

  useEffect(() => {
    if (native || !travel) return;
    if (travel === "pick") {
      const timeout = window.setTimeout(() => steer(null), 12000);
      return () => clearTimeout(timeout);
    }
    const timer = window.setTimeout(() => {
      const near = Array.from(document.querySelectorAll<HTMLElement>(".fg-passer")).find(el => {
        const r = el.getBoundingClientRect();
        return position && Math.hypot(position.x - r.left - r.width/2, position.y - r.top - r.height/2) < 125;
      });
      arrive(near?.dataset.id as Person | undefined);
    }, duration);
    return () => clearTimeout(timer);
  }, [native, travel, duration, position, arrive]);

  function go(x: number, y: number) {
    if (!ready || !compact || native) return;
    const p = clamp({ x, y });
    const from = position ?? { x: innerWidth/2, y: innerHeight/2 };
    const distance = Math.hypot(p.x - from.x, p.y - from.y);
    setDuration(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : Math.min(6500, Math.max(550, distance * 7)));
    steer("move");
    place(p);
  }
  return { activityStep, travel, start, go, cancel: () => steer(null), petting, pet, arrival,
    style: native ? undefined : { position: "fixed" as const, left: position?.x ?? "50%", top: position?.y ?? "50%",
      transitionDuration: travel === "move" ? duration + "ms" : "0ms" } };
}
