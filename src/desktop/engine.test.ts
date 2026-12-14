import { describe, it, expect } from "vitest";
import { advance, clock, deadline, fresh, lines, restore, walkDuration, type Game } from "./engine";
import { people, stories, type Person } from "./story";

const storyStart = () => fresh(0, "male", "game");
const tick = (g: Game, time = deadline(g)!, random = 0) => advance(g, { type: "tick", random }, time);
const meet = (g: Game, person: Person = "su_qingqian") => tick(advance(g, { type: "walk", person }, 0));
const answer = (g: Game) => advance(g, { type: "answer", option: 0 }, walkDuration);
const leave = (g: Game) => advance(g, { type: "leave" }, walkDuration);
const auto = (g: Game) => advance(g, { type: "toggleAuto" }, 0);

describe("桌面散步", () => {
  it.each(people)("each destination has a persistent first choice and a later photo: %s", id => {
    const first = meet(storyStart(), id);
    expect(first.phase).toMatchObject({ kind: "meeting", person: id, visit: false });
    expect(deadline(first)).toBeNull();
    const result = answer(first);
    expect(result.phase).toMatchObject({ kind: "reply", text: stories[id].options[0].reply, gain: 1 });
    const save = restore(JSON.stringify(result), 10000);
    expect(save.phase).toEqual(result.phase);
    const again = meet(leave(save), id);
    expect(lines(again, id, false).prompt).toBe(stories[id].options[0].recall);
    const photo = answer(again);
    expect(photo.bonds[id]).toMatchObject({ photo: true, hearts: 1, backdrop: id });
    expect(photo.log).toHaveLength(2);
    expect(answer(photo)).toBe(photo);
  });

  it("remembers the other branch too", () => {
    const g = advance(meet(storyStart()), { type: "answer", option: 1 }, 6000);
    expect(lines(g, "su_qingqian", false).prompt).toBe(stories.su_qingqian.options[1].recall);
  });

  it("keeps a 30-minute clock and rolls into the next day", () => {
    expect(clock(meet(storyStart()).minutes)).toBe("08:30");
    expect(meet({ ...storyStart(), minutes: 1290 })).toMatchObject({ day: 2, minutes: 480 });
  });

  it("can cancel an automatic walk before arrival", () => {
    const walking = tick(auto(storyStart()));
    expect(tick(walking, 4000)).toBe(walking);
    expect(auto(walking)).toMatchObject({ auto: false, here: null, phase: { kind: "idle" } });
  });

  it("waits when engaged and otherwise moves on without a penalty", () => {
    const meeting = tick(tick(auto(storyStart())));
    const engaged = advance(meeting, { type: "engage" }, 8000);
    expect(deadline(engaged)).toBeNull();
    expect(tick(engaged, 999999)).toBe(engaged);
    const unattended = tick(meeting);
    expect(unattended.bonds).toEqual({});
    expect(tick(unattended).phase).toMatchObject({ kind: "walking", person: "chen_siyao" });
  });

  it("handles a first invitation, then prioritizes a known heroine", () => {
    const first = tick(storyStart());
    expect(first.phase).toMatchObject({ kind: "meeting", visit: true });
    expect(advance(first, { type: "answer", option: 1 }, 91000).bonds).toEqual({});
    expect(advance(first, { type: "answer", option: 0 }, 91000).phase.kind).toBe("walking");
    const known = leave(answer(meet(storyStart(), "ling_ruoyu")));
    const visit = tick(known);
    expect(visit.phase).toMatchObject({ person: "ling_ruoyu", visit: true });
    expect(tick(tick(visit)).phase).not.toMatchObject({ person: "ling_ruoyu" });
  });

  it("quiet mode suppresses visits and automatic encounters, not manual walks", () => {
    const quiet = advance(storyStart(), { type: "toggleQuiet" }, 0);
    expect(deadline(quiet)).toBeNull();
    expect(tick(tick(auto(quiet))).phase.kind).toBe("idle");
    expect(meet(quiet).phase.kind).toBe("meeting");
  });

  it("recovers from bad saves, and reset removes earlier progress", () => {
    expect(restore("{", 1)).toEqual(fresh(1));
    expect(restore(JSON.stringify({ ...storyStart(), here: "unknown" }), 1)).toEqual(fresh(1));
    expect(advance(answer(meet(storyStart())), { type: "reset" }, 100)).toEqual(fresh(100, "male", "game"));
  });
});
