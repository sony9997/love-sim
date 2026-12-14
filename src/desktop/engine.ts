import { type Gift, gifts, giftReaction, remember, together, visitor } from "./life";
import { afterWalk, beginLove, finishMoment, inTouch, meetLover, momentFor, newDay, restoreLove, type Love } from "./romance";
import { checkIn } from "./recall";
import { message, sendMessage } from "./messages";
import type { Gender } from "../lib/game-data/types";
import { people, places, storiesFor, type Person } from "./story";
import { routeFor } from "./routes";
import { outingFor } from "./outings";
import { localTime, sleeping, nextTime, venue } from "./world";

export type Pick = 0 | 1;
export type Bond = {
  love?: Love;
  giftDay?: number; coffeeDay?: number; walks?: number; walkedDay?: number;
  first: Pick; hearts: number; lastDay: number; photo: boolean; backdrop?: Person | null;
  trust: number; spark: number; chapter: number; ending?: "romance" | "friendship";
  outing?: { day: number; choice: Pick }; history: Pick[]; mood: "吃醋" | "想念" | "平静" | "开心" | "期待" | "害羞";
};
export type Chat = { notice?: string; from: "me" | "them"; text: string; day: number; minutes: number };
export type Thread = { messages: Chat[]; unread: boolean; note?: string; reminder?: { day: number; what: string } };
type Phase =
  | { kind: "idle" }
  | { kind: "walking"; person: Person; until: number }
  | { kind: "meeting"; person: Person; moment?: boolean; outing?: boolean; treat?: boolean; visit: boolean; until: number | null }
  | { kind: "reply"; person: Person; text: string; gain: number; photo: boolean; title?: string; guest?: Person; date?: boolean; moment?: boolean };

export type Game = {
  gender: Gender; version: 2; day: number; minutes: number; here: Person | null; phase: Phase;
  bonds: Partial<Record<Person, Bond>>;
  threads: Partial<Record<Person, Thread>>;
  log: string[]; auto: boolean; quiet: boolean; walkAt: number; visitAt: number;
  partner?: Person;
  lastVisitor: Person | null; wallDay?: number; manualClock?: true; solo?: boolean;
};
export type Action =
  | { type: "pass"; person: Person; direct?: boolean }
  | { type: "partner"; person: Person }
  | { type: "gift"; person: Person; gift: Gift }
  | { type: "moment" | "decline"; person: Person }
  | { type: "arrived" }
  | { type: "walk" | "date" | "approach" | "read"; person: Person }
  | { type: "chat"; person: Person; input: string }
  | { type: "receive"; person: Person; gender: Gender; response: string; notice?: string }
  | { type: "answer"; option: Pick }
  | { type: "tick"; random: number }
  | { type: "toggleAuto" | "toggleQuiet" | "leave" | "engage" | "reset" | "sleep" | "later" | "clockMode" | "solo" | "sync" };

export const walkDuration = 5000;
const strollDelay = 45000;
const visitDelay = 90000;
const defaults = (): Bond => ({
  first: 0, hearts: 0, lastDay: 0, photo: false, spark: 0, trust: 0,
  chapter: 0, history: [], mood: "平静",
});

export function fresh(now: number, gender: Gender = "male", mode: "local" | "game" = "local"): Game {
  const rate = mode === "local" ? 10 : 1;
  return {
    ...(mode === "local" ? localTime(now) : { manualClock: true as const, minutes: 480 }),
    gender, version: 2, day: 1, phase: { kind: "idle" }, here: null, threads: {},
    auto: false, quiet: false, log: [], bonds: {}, lastVisitor: null,
    walkAt: now + rate * strollDelay, visitAt: now + rate * visitDelay,
  };
}
export function clock(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, "0")).join(":");
}

function delay(game: Game, value: number) { return game.wallDay === undefined ? value : value * 10; }

function idle(game: Game, now: number): Game {
  return { ...game, phase: { kind: "idle" }, walkAt: now + delay(game, strollDelay) };
}
function walk(game: Game, person: Person, now: number): Game {
  return { ...game, phase: { kind: "walking", person, until: now + walkDuration } };
}

function tomorrow(game: Game, minutes = 480): Game {
  let next: Game = { ...game, day: game.day + 1, minutes, here: null, partner: undefined };
  for (const person of people) {
    const thread = game.threads[person];
    const due = thread?.reminder;
    const bond = game.bonds[person];
    if (!bond) continue;
    if (due && due.day <= next.day) {
      next = message(next, person, checkIn(person, due.what));
      next.threads[person] = { ...next.threads[person]!, reminder: undefined };
    } else if (bond.lastDay === game.day && routeFor(person, game.gender) && !bond.ending) {
      const scene = routeFor(person, game.gender)?.scenes[bond.chapter];
      next = message(next, person, !bond.photo ? "昨天的事我还记得。下次见面，一起拍张照片吧？"
        : scene ? `今天有空吗？想和你聊聊「${scene.title}」。` : "有句话我想当面跟你说。今天见一面吧？");
    }
    if (bond.love) next = newDay(next, person);
  }
  return next;
}

export function deadline(game: Game): number | null {
  const phase = game.phase;
  if (phase.kind === "walking" || phase.kind === "meeting") return phase.until;
  if (phase.kind !== "idle" || sleeping(game)) return null;
  if (game.quiet || game.partner) return game.auto ? game.walkAt : null;
  return game.auto ? Math.min(game.walkAt, game.visitAt) : game.visitAt;
}

function tick(game: Game, now: number, random: number): Game {
  const at = deadline(game);
  if (at === null || now < at) return game;
  const phase = game.phase;
  if (phase.kind === "walking") {
    const time = nextTime(game);
    const arrived = { ...(time.day > game.day ? tomorrow(game) : game), ...time,
      here: venue(game, phase.person, time.minutes) };
    if ((game.quiet || sleeping(game)) && game.auto) return idle(arrived, now);
    return { ...arrived, phase: { kind: "meeting", person: phase.person, visit: false,
      until: game.auto ? now + 25000 : null } };
  }
  if (phase.kind === "meeting") {
    const b = game.bonds[phase.person];
    if (phase.treat && b && b.coffeeDay !== game.day) {
      const name = storiesFor(game.gender)[phase.person].name;
      const next = message(game, phase.person, "看你在忙，咖啡放在桌边了。凉了就喊我，陪你去换一杯。");
      next.bonds = { ...game.bonds, [phase.person]: { ...b, coffeeDay: game.day } };
      return idle(remember(next, name + "悄悄留下一杯咖啡"), now);
    }
    return idle(game, now);
  }
  const choose = (ids: Person[]) => ids[Math.floor(random * ids.length)];
  if (!game.quiet && !game.partner && game.visitAt <= now) {
    const visitors = people.filter(id => storiesFor(game.gender)[id].visit && id !== game.lastVisitor);
    const known = visitors.filter(id => game.bonds[id]);
    const close = known.filter(id => game.bonds[id]?.ending === "romance" || (game.bonds[id]?.spark ?? 0) >= 2);
    const person = choose(close.length ? close : known.length ? known : visitors);
    return visitor(game, person, now, 45000);
  }
  return walk(game, choose(people.filter(id => venue(game, id, nextTime(game).minutes) !== game.here)), now);
}

export function stage(b: Bond) {
  return b.ending === "romance" ? "恋人" : b.ending === "friendship" ? "挚友"
    : b.spark >= 2 && b.trust >= 2 ? "心动" : b.photo ? "朋友" : "相识";
}
export function hasStory(game: Game, id: Person) {
  const bond = game.bonds[id];
  return !!(bond?.photo && !bond.ending && bond.lastDay < game.day && routeFor(id, game.gender));
}
function romance(game: Game, bond: Bond) {
  return bond.trust >= 2 && bond.spark >= 2 && !people.some(id => game.bonds[id]?.ending === "romance");
}
export type Dialogue = { prompt: string; choices: string[]; title?: string; guest?: Person };
export function canDate(game: Game, person: Person) {
  const b = game.bonds[person];
  return !!(game.phase.kind === "idle" && b?.photo && !b.outing && !b.ending && outingFor(person, game.gender)
    && !people.some(id => game.bonds[id]?.ending === "romance"));
}

export function lines(game: Game, person: Person, visit: boolean): Dialogue {
  const story = storiesFor(game.gender)[person];
  const bond = game.bonds[person];
  if (game.phase.kind === "meeting" && game.phase.moment) {
    const scene = momentFor(game, person);
    if (scene) return { title: scene.title, prompt: scene.prompt, choices: [scene.trust[0], scene.spark[0]] };
  }
  const date = game.phase.kind === "meeting" && game.phase.outing && outingFor(person, game.gender);
  if (date) return { title: date.title, prompt: date.prompt, choices: [date.trust[0], date.spark[0]] };
  if (!bond && visit) return {
    prompt: `你好，我是${story.name}。我正要去${places[story.place]}，你也顺路吗？`,
    choices: ["好啊，一起走。", "我还有点事，改天吧。"],
  };
  if (!bond) return { prompt: story.greeting, choices: story.options.map(o => o.say) };
  if (game.phase.kind === "meeting" && game.phase.treat) {
    return { prompt: (story.visit ?? "刚好路过。") + " 我买了两杯咖啡。", choices: ["谢谢你，坐下来一起喝吧。", "是咖啡想见我，还是你？"] };
  }
  const route = routeFor(person, game.gender);
  if (route && hasStory(game, person)) {
    const scene = route.scenes[bond.chapter];
    if (scene) return { title: scene.title, guest: scene.guest, prompt: scene.prompt,
      choices: [scene.trust[0], scene.spark[0]] };
    return { title: "最后一帧", prompt: route.confession,
      choices: [romance(game, bond) ? "我喜欢你。愿意和我在一起吗？" : "我还想再了解你一些。", "我想做你一辈子的朋友。"] };
  }
  if (bond.love) {
    const prompt = bond.mood === "吃醋" ? "刚才有一点点吃醋。说出来好多了，能抱抱我吗？"
      : bond.mood === "想念" ? "见到你真好。原本攒了好多话，现在只想靠着你。"
      : bond.love.invitation && bond.love.last !== game.day ? "发给你的邀请看到了吗？我把细节写在来信里了。"
      : game.minutes >= 1080 ? "忙完了吗？今天最后一点时间，想和你一起过。"
      : "今天有什么值得拍下来的小事吗？我想听你说。";
    return { title: "在一起的第 " + (game.day - bond.love.since + 1) + " 天", prompt,
      choices: ["来，抱一会儿。", "牵着手，慢慢聊吧。"] };
  }
  const recall = story.options[bond.first].recall;
  const prompt = bond.ending && route ? route[bond.ending][1] : visit && story.visit ? story.visit : recall;
  return { prompt, choices: [bond.photo ? "再一起散一会儿步吧。" : "一起拍张纪念照吧。", "那天的事，我也还记得。"] };
}

function answer(game: Game, option: Pick, now: number): Game {
  if (game.phase.kind !== "meeting") return game;
  const { person, visit } = game.phase;
  const story = storiesFor(game.gender)[person];
  const prev = game.bonds[person];
  if (game.phase.moment) return finishMoment(game, person, option);
  if (visit && !prev) return option === 0 ? walk({ ...game, auto: false }, person, now) : idle(game, now);
  if (game.phase.treat && prev && prev.coffeeDay !== game.day) {
    const text = option === 0 ? "好。我把手机也收起来了。就陪你坐到杯底的冰块融化吧。" :
      prev.ending === "friendship" ? "我呀。老朋友一起喝杯咖啡，还得找理由吗？" : "……是我。出门的时候就想好了，要找什么借口来见你。";
    const updated: Bond = { ...inTouch(prev, game.day), coffeeDay: game.day, mood: option === 0 ? "开心" : "害羞" };
    return remember({ ...game, bonds: { ...game.bonds, [person]: updated },
      phase: { kind: "reply", person, text, photo: false, gain: 0 } }, "和" + story.name + "分享了咖啡");
  }
  const gain = prev?.lastDay === game.day ? 0 : 1;
  const photo = !!prev && !prev.photo && option === 0;
  const bond: Bond = { ...(prev ?? defaults()), first: prev?.first ?? option, lastDay: game.day,
    hearts: (prev?.hearts ?? 0) + gain, photo: !!prev?.photo || photo,
    backdrop: photo ? game.here : prev?.backdrop, mood: photo ? "害羞" : "开心" };
  let text: string, memory: string;
  let title: string | undefined, guest: Person | undefined;
  const route = routeFor(person, game.gender);
  const date = game.phase.outing && outingFor(person, game.gender);
  if (date && prev) {
    const scene = option === 0 ? date.trust : date.spark;
    const updated: Bond = { ...prev, outing: { day: game.day, choice: option },
      trust: prev.trust + Number(option === 0), spark: prev.spark + Number(option === 1),
      mood: option === 0 ? "开心" : "害羞" };
    return { ...game, bonds: { ...game.bonds, [person]: updated },
      phase: { kind: "reply", person, text: scene[1], gain: 0, photo: false, title: date.title, date: true },
      log: [`第${game.day}天 · ${clock(game.minutes)}  和${story.name}约会「${date.title}」`, ...game.log].slice(0,30),
      visitAt: now + visitDelay };
  }
  if (!prev) {
    text = story.options[option].reply;
    memory = story.options[option].memory;
    bond.trust = 1;
  } else if (photo) {
    text = "那就靠近一点吧。这次，你也要在照片里。";
    memory = "拍下了「" + story.photo + "」";
    bond.spark++;
  } else if (route && hasStory(game, person)) {
    const scene = route.scenes[prev.chapter];
    if (scene) {
      title = scene.title;
      guest = scene.guest;
      const [said, reply] = option === 0 ? scene.trust : scene.spark;
      text = reply;
      memory = story.name + " · " + title + "  " + said;
      bond.history = [...prev.history, option];
      bond.chapter++;
      if (option === 0) bond.trust++;
      else { bond.spark++; bond.mood = "害羞"; }
    } else if (option === 0 && !romance(game, prev)) {
      bond.trust++;
      bond.spark++;
      text = "好。我们再用一天想清楚吧。";
      memory = "和" + story.name + "约定改天再聊";
    } else {
      bond.ending = option === 0 ? "romance" : "friendship";
      if (bond.ending === "romance") bond.love = beginLove(game.day);
      [title, text] = route[bond.ending];
      memory = story.name + " · " + stage(bond) + "结局「" + title + "」";
    }
  } else if (prev.love) {
    bond.love = { ...prev.love, contact: game.day };
    text = option === 0 ? "嗯。刚才还有点冷，现在正好。再多抱五秒吧。" : "好。你说慢一点，我想把这条路走久一点。";
    memory = "和" + story.name + (option === 0 ? "交换了一个拥抱" : "牵着手说悄悄话");
  } else {
    text = option === 1 ? story.options[prev.first].recall
      : "好啊。今天的风很舒服，慢一点走吧。";
    memory = "和" + story.name + "聊了会儿天";
  }
  return { ...game, bonds: { ...game.bonds, [person]: bond },
    phase: { kind: "reply", person, text, gain, photo, title, guest },
    log: [`第${game.day}天 · ${clock(game.minutes)}  ${memory}`, ...game.log].slice(0, 30),
    visitAt: Math.max(game.visitAt, now + delay(game, visitDelay)) };
}

function switchToLocalTime(game: Game, now: number): Game {
  return { ...game, manualClock: undefined, ...localTime(now),
    visitAt: now + 10 * visitDelay, walkAt: now + 10 * strollDelay };
}

function syncClock(game: Game, now: number): Game {
  if (game.wallDay === undefined) return game;
  const { minutes, wallDay } = localTime(now);
  // Never replace a choice the player is reading. Its scene ends before daily events roll over.
  const rollover = wallDay > game.wallDay && game.phase.kind !== "meeting";
  if (!rollover && minutes === game.minutes) return game;
  const next = rollover ? tomorrow(game, minutes) : game;
  const woke = sleeping(game) && minutes >= 480 && minutes < 1320;
  return { ...next, minutes, wallDay: rollover ? wallDay : game.wallDay,
    here: game.phase.kind === "reply" ? game.here : next.here,
    visitAt: woke ? now + delay(game, visitDelay) : next.visitAt };
}

export function advance(game: Game, action: Action, now: number): Game {
  const current = syncClock(game, now);
  const next = reduce(current, action, now);
  return current.phase.kind === "meeting" && next.phase.kind !== "meeting" ? syncClock(next, now) : next;
}

function reduce(game: Game, action: Action, now: number): Game {
  switch (action.type) {
    case "reset": return { ...fresh(now, game.gender, game.manualClock ? "game" : "local"), quiet: game.quiet, ...(game.solo ? {solo:true} : {}) };
    case "solo": return { ...game, solo: !game.solo, partner: undefined };
    case "partner": return together(game, action.person, now);
    case "moment":
    case "decline": return meetLover(game, action.person, action.type === "decline");
    case "arrived": {
      const id = game.partner;
      if (!id || game.phase.kind !== "idle" || sleeping(game)) return game;
      const b = game.bonds[id];
      if (!b || b.walkedDay === game.day) return game;
      const updated: Bond = { ...inTouch(b, game.day), walkedDay: game.day, walks: (b.walks ?? 0) + 1, hearts: b.hearts + 1, mood: "开心" };
      return afterWalk(remember({ ...game, bonds: { ...game.bonds, [id]: updated } },
        "和" + storiesFor(game.gender)[id].name + "走到约好的地方 · 好感 +1"), id);
    }
    case "gift": {
      const { person, gift } = action;
      const b = game.bonds[person];
      if (!b || b.giftDay === game.day || game.phase.kind !== "idle") return game;
      const updated: Bond = { ...inTouch(b, game.day), giftDay: game.day, hearts: b.hearts + 1, mood: "开心" };
      const next = message(game, person, giftReaction(game, person, gift), "送你一份「" + gifts[gift] + "」。");
      return remember({ ...next, bonds: { ...game.bonds, [person]: updated } },
        "送给" + storiesFor(game.gender)[person].name + "一份" + gifts[gift] + " · 好感 +1");
    }
    case "clockMode": {
      if (game.phase.kind !== "idle") return game;
      if (game.wallDay !== undefined) return { ...game, wallDay: undefined, manualClock: true,
        minutes: sleeping(game) ? 480 : Math.floor(game.minutes / 30) * 30,
        visitAt: now + visitDelay, walkAt: now + strollDelay };
      return switchToLocalTime(game, now);
    }
    case "sync": return game;
    case "tick": return tick(game, now, action.random);
    case "sleep": return game.wallDay !== undefined || game.phase.kind !== "idle" ? game : idle({ ...tomorrow(game), visitAt: now + visitDelay }, now);
    case "later": return game.wallDay !== undefined || game.phase.kind !== "idle" ? game : idle(game.minutes >= 1080 ? tomorrow(game)
      : { ...game, minutes: [690, 840, 1080].find(t => t > game.minutes)! }, now);
    case "date": {
      const date = outingFor(action.person, game.gender);
      if (!date || !canDate(game, action.person)) return game;
      const minutes = game.wallDay === undefined ? date.hour * 60 : game.minutes;
      const day = minutes < game.minutes ? tomorrow(game) : game;
      return { ...day, partner: undefined, here: date.venue, auto: false, minutes,
        phase: { kind: "meeting", person: action.person, visit: false, outing: true, until: null } };
    }
    case "walk": return game.phase.kind === "idle" ? walk({ ...game, auto: false }, action.person, now) : game;
    case "pass": return game.phase.kind !== "idle" || game.quiet || sleeping(game) || game.solo || game.partner === action.person
      || (!action.direct && (game.partner || game.visitAt > now + 45000))
      ? game : visitor(game, action.person, now, 25000);
    case "approach": return game.phase.kind !== "idle" ? game : { ...game,
      phase: { kind: "meeting", person: action.person, visit: true, until: null } };
    case "chat": {
      const bond = game.bonds[action.person];
      if (!bond || !action.input.trim()) return game;
      const updated = sendMessage(game, action.person, action.input.trim());
      return { ...updated, bonds: { ...updated.bonds, [action.person]: {
        ...inTouch(bond, game.day), mood: /明天|期待|约/.test(action.input) ? "期待" : /喜欢|想你/.test(action.input) ? "害羞" : "开心",
      } } };
    }
    case "receive":
      return action.gender === game.gender && game.bonds[action.person] && action.response.trim()
        ? message(game, action.person, action.response.trim(), undefined, action.notice) : game;
    case "read": {
      const thread = game.threads[action.person];
      return !thread?.unread ? game : { ...game,
        threads: { ...game.threads, [action.person]: { ...thread, unread: false } } };
    }
    case "answer": return answer(game, action.option, now);
    case "leave": return idle(game, now);
    case "engage": return game.phase.kind === "meeting" && game.phase.until !== null
      ? { ...game, phase: { ...game.phase, until: null } } : game;
    case "toggleAuto":
      if (game.auto && game.phase.kind === "walking") return idle({ ...game, auto: false }, now);
      return { ...game, auto: !game.auto, walkAt: now,
        phase: game.phase.kind === "meeting" && game.auto ? { ...game.phase, until: null } : game.phase };
    case "toggleQuiet": {
      const next = { ...game, quiet: !game.quiet, visitAt: now + delay(game, visitDelay) };
      return next.quiet && game.phase.kind === "meeting" && game.phase.until !== null ? idle(next, now) : next;
    }
  }
}

export function restore(raw: string | null, now: number): Game {
  if (!raw) return fresh(now);
  try {
    const g: Game = JSON.parse(raw);
    const phase = g.phase;
    if (![1, 2].includes(g.version) || !Number.isInteger(g.day) || g.day < 1 || !Number.isInteger(g.minutes)
      || (g.wallDay === undefined ? (g.minutes < 480 || g.minutes >= 1320)
        : (!Number.isInteger(g.wallDay) || g.minutes < 0 || g.minutes >= 1440)) || !Number.isFinite(g.walkAt) || !Number.isFinite(g.visitAt)
      || typeof g.auto !== "boolean" || typeof g.quiet !== "boolean" || !g.bonds
      || !Array.isArray(g.log) || !g.log.every(entry => typeof entry === "string")
      || (g.here !== null && !people.includes(g.here))
      || !["idle", "walking", "meeting", "reply"].includes(phase.kind)
      || (phase.kind !== "idle" && !people.includes(phase.person))
      || (phase.kind === "reply" && (typeof phase.text !== "string" || (phase.guest && !people.includes(phase.guest))))
      || (phase.kind === "walking" && !Number.isFinite(phase.until))
      || (phase.kind === "meeting" && phase.until !== null && !Number.isFinite(phase.until))) return fresh(now);
    g.gender = g.gender === "female" ? "female" : "male";
    g.threads ??= {};
    for (const id of people) {
      const b = g.bonds[id];
      if (b) {
        if (![0, 1].includes(b.first) || !Number.isFinite(b.hearts) || (b.backdrop != null && !people.includes(b.backdrop))
          || (b.ending && !["friendship", "romance"].includes(b.ending))) return fresh(now);
        g.bonds[id] = { ...defaults(), ...b, trust: b.trust ?? 1, spark: b.spark ?? (b.photo ? 1 : 0) };
        const bond = g.bonds[id];
        restoreLove(g, id, bond);
        if (!Array.isArray(bond.history) || !Number.isInteger(bond.chapter)
          || bond.chapter < 0 || bond.chapter > 5 || !Number.isFinite(bond.trust) || !Number.isFinite(bond.spark)
          || (bond.outing && !Number.isInteger(bond.outing.day))) return fresh(now);
      }
      const t = g.threads[id];
      if (t && (!Array.isArray(t.messages) || !t.messages.every(m => typeof m.text === "string" && (m.notice == null || typeof m.notice === "string"))
        || (t.note != null && typeof t.note !== "string"))) delete g.threads[id];
    }
    if (phase.kind === "meeting" && phase.moment && !momentFor(g, phase.person)) g.phase = { kind: "idle" };
    if (!g.partner || g.solo || !people.includes(g.partner) || !g.bonds[g.partner]) delete g.partner;
    g.version = 2;
    // Older saves used the story clock implicitly. Preserve explicit opt-outs from this version on.
    if (g.wallDay === undefined && g.manualClock !== true) return switchToLocalTime(g, now);
    if (g.wallDay !== undefined) delete g.manualClock;
    return syncClock({ ...g, walkAt: Math.max(g.walkAt, now + 5000), visitAt: Math.max(g.visitAt, now + 15000) }, now);
  } catch { return fresh(now); }
}
