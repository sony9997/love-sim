import { describe, it, expect } from "vitest";
import { advance, deadline, fresh, hasStory, lines, restore, type Action, type Pick } from "./engine";
import { chooseProfile, readProfiles } from "./profiles";
import { outingFor } from "./outings";
import { people, storiesFor, type Person } from "./story";
import { routeFor } from "./routes";
import { couple } from "./moments";
import { momentFor, nextMilestone } from "./romance";
import { behavior } from "./life";
import { cast, nextTime, venue } from "./world";
import { offlineReply, promptFor } from "./dialogue";

function journey(gender: "female" | "male" = "male") {
  let now = 0;
  let game = fresh(now, gender, "game");
  function act(action: Action) {
    if (action.type === "tick") now = deadline(game)!;
    game = advance(game, action, ++now);
    return game;
  }
  function exchange(person: Person, input: string, response = offlineReply(game, person, input)) {
    act({ type: "chat", person, input });
    act({ type: "receive", person, gender, response });
    return act({ type: "read", person });
  }
  function greet(person: Person, option: Pick = 0) {
    act({ type: "walk", person });
    const arrived = act({ type: "tick", random: 0.1 });
    expect(arrived.phase).toMatchObject({ kind: "meeting", person });
    const reply = act({ type: "answer", option });
    act({ type: "leave" });
    return reply;
  }
  return { act, greet, exchange, current: () => game };
}

describe("校园日程与个人线", () => {
  for (const gender of ["male","female"] as const) for (const id of people) {
    const route = routeFor(id, gender);
    if (!route) continue;
    it.each([0, 1] as const)(gender + "/" + id + " reaches ending %i on the seventh day", option => {
      const { greet, act, current } = journey(gender);
      greet(id);
      greet(id);
      expect(hasStory(current(), id)).toBe(false);
      for (const [i, scene] of route.scenes.entries()) {
        act({ type: "sleep" });
        expect(lines(current(), id, false)).toMatchObject({ title: scene.title, guest: scene.guest });
        const reply = greet(id, i % 2 === 0 ? 0 : 1);
        expect(reply.phase).toMatchObject({ kind: "reply", title: scene.title });
        expect(greet(id).bonds[id]?.chapter).toBe(i + 1);
      }
      act({ type: "sleep" });
      const result = greet(id, option);
      const ending = option === 0 ? "romance" : "friendship";
      expect(result.day).toBe(7);
      expect(result.bonds[id]?.ending).toBe(ending);
      expect(result.phase).toMatchObject({ title: route[ending][0], text: route[ending][1] });
      expect(restore(JSON.stringify(result), 900000).bonds[id]).toEqual(result.bonds[id]);
      act({ type: "sleep" });
      if (option) {
        expect(current().bonds[id]?.love).toBeUndefined();
        expect(momentFor(current(), id)).toBeUndefined();
        return;
      }
      expect(current().bonds[id]?.love).toMatchObject({ since: 7, invitation: "daily" });
      const c = couple(gender, id)!;
      expect(current().threads[id]?.messages.at(-1)?.text).toBe(c.first.invite);
      act({ type: "moment", person: id });
      expect(lines(current(), id, false).title).toBe(c.first.title);
      act({ type: "leave" });
      expect(momentFor(current(), id)).toEqual(c.first);
      const saved = act({ type: "moment", person: id });
      expect(restore(JSON.stringify(saved), 999999).phase).toEqual(saved.phase);
      const reply = act({ type: "answer", option: 1 });
      expect(reply.phase).toMatchObject({ moment: true, text: c.first.spark[1] });
      expect(reply.bonds[id]?.hearts).toBe(result.bonds[id]!.hearts + 1);
      act({ type: "leave" });
      expect(momentFor(current(), id)).toBeUndefined();
      act({ type: "sleep" });
      expect(momentFor(current(), id)?.prompt).toContain("脸红");
      act({ type: "moment", person: id });
      act({ type: "answer", option: 0 });
      act({ type: "leave" });
      act({ type: "sleep" });
      expect(momentFor(current(), id)).toEqual(c.next);
    });
  }

  it("respects trust and prevents simultaneous romantic endings", () => {
    const { greet, act, current } = journey();
    for (const id of ["su_qingqian", "chen_siyao"] as const) {
      greet(id); greet(id);
      for (let i = 0; i < 6; i++) { act({ type: "sleep" }); greet(id); }
      expect(current().bonds[id]?.ending).toBeUndefined();
      act({ type: "sleep" });
      greet(id);
    }
    expect(current().bonds.su_qingqian?.ending).toBe("romance");
    expect(current().bonds.chen_siyao?.ending).toBeUndefined();
  });

  it("shows the person at their destination on arrival, including a time change", () => {
    const { greet, act, current } = journey();
    for (const id of people) greet(id);
    const g = current();
    expect(g.minutes).toBe(660);
    expect(venue(g, "su_qingqian", nextTime(g).minutes)).toBe("tao");
    const result = greet("su_qingqian");
    expect(result.here).toBe("tao");
    for (let i = 0; i < 4; i++) {
      const day = act({ type: "later" });
      expect(new Set(people.map(id => venue(day, id))).size).toBe(6);
      expect(new Set(cast(day)).size).toBe(2);
    }
  });

  it("migrates photos and first choices from the prototype", () => {
    const save = { ...fresh(0), version: 1, threads: undefined,
      bonds: { tao: { first: 1, hearts: 2, lastDay: 1, photo: true, backdrop: "tao" } } };
    const game = restore(JSON.stringify(save), 1);
    expect(game.bonds.tao).toMatchObject({ first: 1, photo: true, trust: 1, spark: 1, history: [] });
    expect(game.threads).toEqual({});
  });

  it("keeps a preference through questions and can forget it or cancel a reminder", () => {
    const { greet, act, current, exchange } = journey();
    const person = "tao";
    greet(person);
    const chat = (input: string) => exchange(person, input);
    chat("我最喜欢桂花");
    chat("你还记得我喜欢什么吗？");
    chat("我喜欢你");
    expect(current().threads.tao?.note).toBe("桂花");
    chat("明天有考试");
    chat("明天考试取消了");
    expect(current().threads.tao?.reminder).toBeUndefined();
    chat("忘掉我的喜好");
    expect(current().threads.tao?.note).toBeUndefined();
    expect(act({ type: "sleep" }).threads.tao?.unread).toBe(false);
  });

  it("bounds chat context and excludes unsuccessful replies and their diagnostics", () => {
    const { greet, current, act, exchange } = journey();
    const person = "su_qingqian";
    greet(person);
    for (let i = 0; i < 8; i++) exchange(person, "日落".repeat(80), "晚霞".repeat(80));
    act({ type: "chat", person, input: "窗台上有蓝色书签" });
    act({ type: "receive", person, gender: "male", response: "无关的离线回复", notice: "请求超时" });
    const prompt = promptFor(current(), person, "你记得什么颜色吗？");
    expect(prompt.length).toBeLessThan(700);
    expect(prompt).toContain("蓝色书签");
    expect(prompt).not.toMatch(/无关的离线回复|请求超时/);
    expect(prompt.endsWith("林轩：你记得什么颜色吗？")).toBe(true);
  });

  it("scopes memory to the selected contact, remembers preferences and checks in exactly once", () => {
    const { greet, act, current, exchange } = journey();
    greet("su_qingqian"); greet("zhou");
    const person = "su_qingqian";
    for (const input of ["我喜欢日落", "明天有面试"]) {
      exchange(person, input);
    }
    expect(offlineReply(current(), person, "你记得我喜欢什么吗")).toContain("日落");
    expect(promptFor(current(), person, "你好")).toContain("我喜欢日落");
    expect(promptFor(current(), "zhou", "你好")).not.toContain("日落");
    const next = act({ type: "sleep" });
    expect(next.threads[person]?.messages.at(-1)?.text).toContain("面试");
    expect(next.threads[person]?.unread).toBe(true);
    expect(act({ type: "read", person }).threads[person]?.unread).toBe(false);
    expect(act({ type: "sleep" }).threads[person]?.messages.length).toBe(5);
  });
});

describe("约会", () => {
  for (const gender of ["male","female"] as const) for (const person of people.filter(id => routeFor(id))) {
    it(`${gender}/${person} unlocks a single date after the photo, independent of daily story`, () => {
      const { act, greet } = journey(gender);
      greet(person);
      expect(act({ type: "date", person }).phase.kind).toBe("idle");
      greet(person);
      act({ type: "sleep" });
      const date = act({ type: "date", person });
      expect(date.phase).toMatchObject({ kind: "meeting", outing: true, person });
      expect(restore(JSON.stringify(date), 100).phase).toEqual(date.phase);
      const reply = act({ type: "answer", option: 1 });
      expect(reply.phase).toMatchObject({ date: true, title: outingFor(person, gender)!.title });
      expect(reply.bonds[person]?.spark).toBe(2);
      act({ type: "leave" });
      expect(act({ type: "date", person }).phase.kind).toBe("idle");
      expect(greet(person).bonds[person]?.chapter).toBe(1);
    });
  }
});


describe("电脑时间", () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
  it("migrates old virtual saves once and remembers an explicit return to game time", () => {
    const { greet } = journey("female");
    const legacy = { ...greet("tao"), manualClock: undefined };
    const local = restore(JSON.stringify(legacy), at(13, 23, 51));
    expect(local).toMatchObject({ minutes: 1431, day: legacy.day });
    expect(local.bonds).toEqual(legacy.bonds);
    expect(local.phase).toEqual(legacy.phase);
    const idle = advance(local, { type: "leave" }, at(13, 23, 51));
    const manual = advance(idle, { type: "clockMode" }, at(13, 23, 51));
    expect(restore(JSON.stringify(manual), at(14, 15, 20))).toMatchObject({ manualClock: true, minutes: 480 });
    const sync = advance(manual, { type: "clockMode" }, at(14, 15, 20));
    expect(sync.minutes).toBe(920);
    expect(advance(sync, { type: "reset" }, at(14, 15, 23)).minutes).toBe(923);
  });

  it("uses local minutes for travel, open choices and chat across midnight", () => {
    const person = "tao";
    const start = fresh(at(13, 23, 58), "female");
    const walk = advance(start, { type: "walk", person }, at(13, 23, 58));
    const meeting = advance(walk, { type: "tick", random: 0 }, at(13, 23, 59));
    expect(meeting.minutes).toBe(1439);
    const midnight = advance(meeting, { type: "sync" }, at(14, 0, 1));
    expect(midnight.minutes).toBe(1);
    expect(lines(midnight, person, false)).toEqual(lines(meeting, person, false));
    const done = advance(midnight, { type: "answer", option: 0 }, at(14, 0, 2));
    expect(done).toMatchObject({ minutes: 2, day: 2, phase: { kind: "reply" } });
    const sent = advance(done, { type: "chat", person, input: "你好" }, at(14, 0, 6));
    expect(sent.threads[person]?.messages.at(-1)).toMatchObject({ from: "me", minutes: 6 });
    const chat = advance(sent, { type: "receive", person, gender: sent.gender, response: "你好呀" }, at(14, 0, 7));
    expect(chat.threads[person]?.messages.at(-1)).toMatchObject({ minutes: 7, day: 2 });
    const back = advance(chat, { type: "sync" }, at(13, 23, 19));
    expect(back.minutes).toBe(1399);
    expect(advance(back, { type: "sync" }, at(14, 0, 10)).day).toBe(2);
  });

  it("syncs local clock, keeps walk time real, pauses at night and resumes without a backlog", () => {
    const noon = fresh(at(12, 12, 17));
    expect(noon.minutes).toBe(737);
    expect(nextTime(noon).minutes).toBe(737);
    const night = advance(noon, {type:"sync"}, at(12, 22));
    expect(deadline(night)).toBeNull();
    const restored = restore(JSON.stringify(night), at(15, 7));
    const morning = advance(restored, {type:"sync"}, at(15, 8));
    expect(morning.day).toBe(2);
    expect(morning.minutes).toBe(480);
    expect(deadline(morning)).toBeGreaterThan(at(15, 8));
    const virtual = advance(morning, {type:"clockMode"}, at(15, 8));
    expect(virtual.wallDay).toBeUndefined();
    expect(nextTime(virtual).minutes).toBe(510);
  });
});

describe("双主角存档", () => {
  it("opens the chooser only for a new player and preserves separate progress and reset", () => {
    const empty = readProfiles(null, 0);
    expect(empty.choosing).toBe("first");
    const first = chooseProfile(empty, "female", 50);
    expect(first.game.gender).toBe("female");
    expect(first.other).toBeUndefined();
    const started = { ...first, game: advance(first.game, { type: "sync" }, 86400050) };
    const male = chooseProfile(started, "male", 110);
    expect(male.game.day).toBe(1);
    const saved = readProfiles(JSON.stringify(male), 130);
    const resumed = chooseProfile(saved, "female", 150);
    expect(resumed.game).toMatchObject({ gender: "female", day: 2 });
    expect(advance(resumed.game, { type: "reset" }, 200)).toMatchObject({ gender: "female", day: 1 });
    expect(resumed.other?.gender).toBe("male");
  });
  it("migrates an existing single profile without losing its photo", () => {
    const { greet } = journey();
    greet("chen_siyao");
    const old = { ...greet("chen_siyao"), gender: undefined };
    const loaded = readProfiles(JSON.stringify(old), 60000);
    expect(loaded.game.gender).toBe("male");
    expect(loaded.choosing).toBe(false);
    expect(loaded.game.bonds.chen_siyao?.photo).toBe(true);
    const other = chooseProfile(loaded, "female", 70000);
    expect(other.game.bonds).toEqual({});
    expect(other.other?.log).toEqual(old.log);
  });
  it.each(people)("uses the right name, greeting and memory for %s", id => {
    const { greet, current } = journey("female");
    const story = storiesFor("female")[id];
    const meeting = lines(current(), id, true);
    expect(meeting.prompt).toContain(story.name);
    greet(id);
    expect(lines(current(), id, false).prompt).toBe(story.options[0].recall);
    expect(offlineReply(current(), id, "晚安")).toContain("林夏");
    const prompt = promptFor(current(), id, "你好");
    expect(prompt).toContain(story.name);
    expect(prompt).toContain("林夏");
    expect(prompt).not.toMatch(/林轩|苏清浅|陈思瑶|凌若羽|陆嘉欣/);
  });
});

describe("桌面生活", () => {
  const person = "su_qingqian";
  for (const gender of ["male","female"] as const) {
    it(gender + " keeps a single walking partner and awards one walk and one gift per day", () => {
      const { greet, act, current } = journey(gender);
      expect(act({ type: "partner", person }).partner).toBeUndefined();
      expect(act({ type: "gift", person, gift: "star" }).threads).toEqual({});
      greet(person);
      act({ type: "solo" });
      act({ type: "toggleAuto" });
      expect(act({ type: "partner", person })).toMatchObject({ partner: person, solo: false, auto: false });
      expect(deadline(current())).toBeNull();
      expect(cast(current())).not.toContain(person);
      expect(act({ type: "arrived" }).bonds[person]).toMatchObject({ hearts: 2, walks: 1 });
      expect(act({ type: "arrived" }).bonds[person]?.hearts).toBe(2);
      const gifted = act({ type: "gift", person, gift: "star" });
      expect(gifted.threads[person]?.messages.at(-1)?.text).toContain(gender === "female" ? "速写本" : "会议纪要");
      expect(act({ type: "gift", person, gift: "print" })).toBe(gifted);
      expect(restore(JSON.stringify(gifted), 12345).partner).toBe(person);
      expect(act({ type: "sleep" }).partner).toBeUndefined();
      expect(act({ type: "gift", person, gift: "print" }).bonds[person]?.hearts).toBe(4);
      act({ type: "partner", person });
      expect(act({ type: "solo" }).partner).toBeUndefined();
    });
    it(gender + " leaves coffee once if busy, keeps story progress and allows a reply instead", () => {
      const { greet, act } = journey(gender);
      greet(person); greet(person);
      const visit = act({ type: "tick", random: 0 });
      expect(visit.phase).toMatchObject({ kind:"meeting", treat:true, person });
      const answer = advance(visit, { type:"answer", option:1 }, 100000);
      expect(answer.phase).toMatchObject({ kind:"reply", text:expect.stringContaining("是我") });
      expect(answer.bonds[person]?.chapter).toBe(0);
      const left = act({ type: "tick", random: 0 });
      expect(left.threads[person]?.unread).toBe(true);
      expect(left.threads[person]?.messages.at(-1)?.text).toContain("咖啡");
      expect(left.bonds[person]?.hearts).toBe(visit.bonds[person]?.hearts);
      expect(act({ type:"pass", person, direct:true }).phase).toMatchObject({ treat:false });
      act({ type:"leave" });
      expect(hasStory(act({ type:"sleep" }),person)).toBe(true);
    });
  }
  it("restricts spontaneous encounters, hand holding and hugs to eligible characters", () => {
    const { greet, act, current } = journey();
    greet(person);
    act({ type: "partner", person });
    expect(behavior(current(), 1)).toBe("sit");
    const lover = { ...current(), bonds: { [person]: { ...current().bonds[person]!, ending:"romance" as const } } };
    expect(behavior(lover, 0)).toBe("hold");
    expect(behavior(lover, 1)).toBe("hug");
    expect(behavior({ ...lover, day:3 }, 1)).toBe("hold");
    expect(behavior({ ...lover, minutes:1360, wallDay:2 }, 0)).toBe("sleep");
    expect(act({ type:"pass", person, direct:true }).phase.kind).toBe("idle");
    act({ type:"partner", person });
    act({ type:"toggleQuiet" });
    expect(act({ type:"pass", person, direct:true }).phase.kind).toBe("idle");
    act({ type:"toggleQuiet" });
    expect(act({ type:"pass", person, direct:true }).phase.kind).toBe("meeting");
  });
});

describe("告白以后", () => {
  const person = "su_qingqian";
  function coupleJourney() {
    const j = journey("female");
    j.greet(person);
    j.greet(person);
    for (let i = 0; i < 6; i++) {
      j.act({ type: "sleep" });
      j.greet(person, i === 1 ? 1 : 0);
    }
    return j;
  }

  it("preserves reminders, only sends one missing-you note and supports a gentle reply", () => {
    const { current, act, exchange } = coupleJourney();
    exchange(person, "明天有考试", "好");
    act({ type: "sleep" });
    const t = current().threads[person]!;
    expect(t.messages.at(-2)?.text).toContain("考试");
    expect(t.messages.at(-1)?.text).toContain("西窗");
    act({ type: "sleep" });
    expect(current().bonds[person]?.mood).toBe("想念");
    expect(current().bonds[person]?.love?.invitation).toBeUndefined();
    act({ type: "sleep" });
    expect(current().threads[person]?.messages).toHaveLength(t.messages.length + 1);
    const input = "我也想你，抱抱。";
    const response = offlineReply(current(), person, input);
    expect(response).toContain("等到你了");
    exchange(person, input, response);
    expect(current().bonds[person]?.love?.contact).toBe(10);
    act({ type: "sleep" });
    expect(current().bonds[person]?.mood).toBe("期待");
  });

  it("keeps friendly walks neutral, cools jealousy down and never subtracts affection", () => {
    const { current, act, greet, exchange } = coupleJourney();
    const hearts = current().bonds[person]!.hearts;
    const walk = (id: Person) => {
      if (!current().bonds[id]) greet(id);
      act({ type: "partner", person: id });
      act({ type: "arrived" });
    };
    walk("tao");
    expect(current().bonds[person]?.mood).not.toBe("吃醋");
    walk("chen_siyao");
    expect(current().bonds[person]?.mood).toBe("吃醋");
    expect(current().threads[person]?.unread).toBe(true);
    const input = "来，抱抱你。";
    const response = offlineReply(current(), person, input);
    expect(response).toContain("抱一下");
    exchange(person, input, response);
    walk("ling_ruoyu");
    expect(current().bonds[person]?.mood).toBe("开心");
    expect(current().bonds[person]?.hearts).toBe(hearts);
    act({ type: "sleep" });
    walk("chen_siyao");
    expect(current().bonds[person]?.mood).not.toBe("吃醋");
    act({ type: "sleep" });
    act({ type: "sleep" });
    walk("chen_siyao");
    expect(current().bonds[person]?.mood).toBe("吃醋");
    act({ type: "sleep" });
    expect(current().bonds[person]?.mood).not.toBe("吃醋");
  });

  it("allows declining, deferring a milestone, collecting it once and reviewing it after restore", () => {
    const { current, act } = coupleJourney();
    act({ type: "sleep" });
    const hearts = current().bonds[person]!.hearts;
    act({ type: "decline", person });
    expect(momentFor(current(), person)).toBeUndefined();
    expect(current().bonds[person]!.hearts).toBe(hearts);
    for (let i = 0; i < 5; i++) act({ type: "sleep" });
    expect(current().day).toBe(13);
    expect(offlineReply(current(), person, "还记得纪念日吗")).toContain("第 7 天");
    act({ type: "decline", person });
    expect(momentFor(current(), person)).toBeUndefined();
    act({ type: "sleep" });
    expect(momentFor(current(), person)?.title).toBe("7 天纪念日");
    act({ type: "moment", person });
    act({ type: "answer", option: 1 });
    act({ type: "leave" });
    expect(act({ type: "moment", person }).phase.kind).toBe("idle");
    expect(current().bonds[person]!.hearts).toBe(hearts + 1);
    const saved = restore(JSON.stringify(current()), 100000);
    expect(saved.bonds[person]?.love?.cards).toEqual([{days: 7, choice: 1}]);
    for (const n of [30,100,365,730]) {
      while (current().day < n + 6) act({ type: "sleep" });
      expect(current().bonds[person]?.love?.invitation).toBe(n);
      expect(nextMilestone(n - 1)).toBe(n);
      act({ type: "moment", person });
      act({ type: "answer", option: 0 });
      act({ type: "leave" });
    }
    expect(current().bonds[person]?.love?.cards.map(c => c.days)).toEqual([7,30,100,365,730]);
  });

  it("recovers the confession date from an old journal and safely handles missing history", () => {
    const { current, act } = coupleJourney();
    act({ type: "sleep" });
    const legacy = structuredClone(current());
    delete legacy.bonds[person]!.love;
    const migrated = restore(JSON.stringify(legacy), 0);
    expect(migrated.bonds[person]?.love?.since).toBe(7);
    legacy.log = [];
    expect(restore(JSON.stringify(legacy), 0).bonds[person]?.love?.since).toBe(8);
    expect(migrated.bonds[person]?.ending).toBe("romance");
  });

  it("counts wall time once after several days away and respects quiet hours", () => {
    const { current } = coupleJourney();
    const evening = new Date(2026, 11, 13, 20).getTime();
    const night = new Date(2026, 11, 16, 4).getTime();
    const sync = advance(current(), { type: "clockMode" }, evening);
    const back = advance(sync, { type:"sync" }, night);
    expect(back.day).toBe(8);
    expect(advance(back, { type: "moment", person }, night)).toBe(back);
    const awake = advance(back, { type: "sync" }, night + 5*3600000);
    expect(awake.threads[person]?.messages).toEqual(back.threads[person]?.messages);
    expect(advance(awake, { type: "moment", person }, night + 5*3600000).phase.kind).toBe("meeting");
  });
});
