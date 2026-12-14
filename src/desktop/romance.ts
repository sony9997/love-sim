import type { Bond, Game, Pick } from "./engine";
import { remember } from "./life";
import { anniversary, couple, routine } from "./moments";
import { message } from "./messages";
import { people, storiesFor, type Person } from "./story";
import { sleeping } from "./world";

export type Love = {
  since: number;
  contact: number;
  count: number;
  last?: number;
  choice?: Pick;
  jealousy?: number;
  invitation?: "daily" | number;
  cards: { days: number; choice: Pick }[];
};

export function beginLove(day: number): Love {
  return { since: day, contact: day, count: 0, cards: [] };
}

function validDay(value: number | undefined, day: number): value is number {
  return value !== undefined && Number.isInteger(value) && value > 0 && value <= day;
}

// Pre-0.8 saves may still have the confession entry even if the last encounter was later.
export function restoreLove(game: Game, id: Person, bond: Bond) {
  if (bond.ending !== "romance" || !couple(game.gender, id)) {
    delete bond.love;
    return;
  }
  const love = bond.love;
  if (!love || !validDay(love.since, game.day)) {
    const marker = storiesFor(game.gender)[id].name + " · 恋人结局";
    const day = Number(game.log.find(entry => entry.includes(marker))?.match(/^第(\d+)天/)?.[1]);
    bond.love = beginLove(validDay(day, game.day) ? day : game.day);
    bond.love.contact = game.day;
    return;
  }
  const days = game.day - love.since + 1;
  if (!validDay(love.contact, game.day) || love.contact < love.since) love.contact = game.day;
  if (!Number.isInteger(love.count) || love.count < 0) love.count = 0;
  if (!validDay(love.last, game.day)) delete love.last;
  if (!validDay(love.jealousy, game.day)) delete love.jealousy;
  if (love.invitation !== "daily" && !isMilestone(love.invitation, days)) delete love.invitation;
  love.cards = Array.isArray(love.cards) ? love.cards.filter(c =>
    c && isMilestone(c.days, days) && [0, 1].includes(c.choice)) : [];
}

export function nextMilestone(days: number) {
  return [7, 30, 100].find(n => n > days) ?? (Math.floor(days / 365) + 1) * 365;
}
function isMilestone(value: number | undefined, days: number) {
  return validDay(value, days) && value === nextMilestone(value - 1);
}

export function momentFor(g: Game, id: Person) {
  const love = g.bonds[id]?.love;
  const c = couple(g.gender, id);
  if (!love || !c || love.last === g.day || love.since === g.day) return;
  return typeof love.invitation === "number" ? anniversary(c, love.invitation)
    : routine(c, love.count, love.choice);
}

function update(g: Game, id: Person, bond: Bond): Game {
  return { ...g, bonds: { ...g.bonds, [id]: bond } };
}

export function newDay(g: Game, id: Person): Game {
  const b = g.bonds[id];
  const c = couple(g.gender, id);
  if (!b?.love || !c) return g;
  const love = { ...b.love };
  const days = g.day - love.since + 1;
  const away = g.day - love.contact;
  if (love.invitation === "daily") delete love.invitation;
  let mood: Bond["mood"] = "平静";
  let text = "";
  if (isMilestone(days, days)) {
    love.invitation = days;
    text = anniversary(c, days).invite;
    mood = "期待";
  } else if (away >= 2) {
    mood = "想念";
    if (away === 2) text = c.miss;
  } else if (love.invitation) {
    mood = "期待";
  } else if ((days - 2) % 3 === 0) {
    love.invitation = "daily";
    text = routine(c, love.count, love.choice).invite;
    mood = "期待";
  }
  const next = update(g, id, { ...b, love, mood });
  return text ? message(next, id, text) : next;
}

export function inTouch(b: Bond, day: number): Bond {
  return b.love ? { ...b, love: { ...b.love, contact: day } } : b;
}

export function afterWalk(g: Game, companion: Person): Game {
  const id = people.find(p => g.bonds[p]?.love);
  if (!id || id === companion || !couple(g.gender, companion) || g.bonds[companion]?.ending === "friendship") return g;
  const b = g.bonds[id]!;
  const love = b.love!;
  if (g.day - (love.jealousy ?? -3) < 3 || typeof love.invitation === "number") return g;
  const next = update(g, id, { ...b, mood: "吃醋", love: { ...love, jealousy: g.day } });
  return message(next, id, couple(g.gender, id)!.jealous + "有点吃醋了。等你有空，想抱一下。");
}

export function meetLover(g: Game, id: Person, decline: boolean): Game {
  const b = g.bonds[id];
  const scene = momentFor(g, id);
  if (g.phase.kind !== "idle" || !scene || !b?.love || sleeping(g)) return g;
  if (decline) {
    if (!b.love.invitation) return g;
    const love = { ...b.love, last: g.day, contact: g.day };
    if (love.invitation === "daily") delete love.invitation;
    return message(update(g, id, { ...b, love, mood: "平静" }), id,
      "好，照顾好自己。等我们都有空，再一起出门。", "今天想歇一歇，改天再约吧。");
  }
  return { ...g, partner: undefined, auto: false, here: scene.venue,
    phase: { kind: "meeting", person: id, moment: true, visit: false, until: null } };
}

export function finishMoment(g: Game, id: Person, option: Pick): Game {
  const b = g.bonds[id];
  const scene = momentFor(g, id);
  if (!scene || !b?.love) return { ...g, phase: { kind: "idle" } };
  const love = { ...b.love, last: g.day, contact: g.day };
  const days = love.invitation;
  if (typeof days === "number") {
    love.cards = [...love.cards, { days, choice: option }];
  } else {
    love.count++;
    love.choice = option;
  }
  delete love.invitation;
  const [said, text] = option === 0 ? scene.trust : scene.spark;
  const next = update(g, id, { ...b, love, hearts: b.hearts + 1, mood: option === 0 ? "开心" : "害羞" });
  const name = storiesFor(g.gender)[id].name;
  return remember({ ...next, phase: { kind: "reply", person: id, text, photo: false, gain: 1,
    title: scene.title, moment: true } }, name + " · " + scene.title + "  " + said);
}

export function loveReply(g: Game, id: Person, input: string) {
  const bond = g.bonds[id];
  if (!bond?.love) return;
  const days = g.day - bond.love.since + 1;
  if (/纪念日|在一起.*(多久|几天|多少天)/.test(input)) {
    const invite = bond.love.invitation;
    return `今天是我们在一起的第 ${days} 天。` + (typeof invite === "number"
      ? `第 ${invite} 天的邀约我还留着，想和你一起补上。` : `下一次纪念日是第 ${nextMilestone(days)} 天。`);
  }
  if (bond.mood === "吃醋" && /抱|吃醋|喜欢你|爱你|想你|陪你|在乎/.test(input))
    return "嗯，抱一下就好了。刚才有点想独占你，现在想听听你们路上遇见了什么。";
  if (bond.mood === "想念" && /想你|想我|抱|在吗|好久/.test(input))
    return "等到你了。攒了好几件想跟你说的小事，先让我抱你一会儿。";
  if (/我也?想你|想我吗/.test(input)) return couple(g.gender, id)?.miss;
  if (/抱一?抱|抱抱|牵手/.test(input)) return "靠近一点。今天先不看时间，想牵多久都可以。";
}
