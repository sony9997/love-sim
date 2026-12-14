import type { Game } from "./engine";
import { storiesFor, type Person } from "./story";
import { rainy, sleeping } from "./world";

export const gifts = {
  print: "手洗照片", cocoa: "热可可", star: "星星书签",
};
export type Gift = keyof typeof gifts;
export type Activity = "idle" | "read" | "coffee" | "phone" | "shoot" | "sit" | "wave" | "sleep" | "blush" | "hug" | "hold";

const favorites: Record<Person, [Gift, string, string]> = {
  su_qingqian: ["star", "今天的会议纪要，破例夹一颗星星。", "把它夹进速写本，以后翻到这一页就能想起你。"],
  chen_siyao: ["cocoa", "捧着它暖暖手，今天高音一定稳！", "等会儿录歌，第一句就唱给送可可的人听。"],
  ling_ruoyu: ["star", "今晚就算阴天，我也有星星看了。", "新发现的小行星。命名权交给你，好吗？"],
  lu_jiaxin: ["print", "太会挑了。这张，我要贴在琴盒里。", "队长要是看见了，肯定又要给它盖个爪印。"],
  zhou: ["print", "这张曝光刚好！下次换我给你拍。", "这张曝光刚好！下次换我给你拍。"],
  tao: ["cocoa", "可可配我做的曲奇，咱们一人一半！", "可可配我做的曲奇，咱们一人一半！"],
};
export function giftReaction(g: Game, id: Person, gift: Gift) {
  const [favorite, female, male] = favorites[id];
  if (favorite === gift) return g.gender === "female" ? male : female;
  return { print: "谢谢！我要把这张贴在手帐第一页。", cocoa: "还是热的。一起坐一会儿吧？", star: "好小的一颗星星，我会好好收着。" }[gift];
}

export function remember(g: Game, text: string): Game {
  return { ...g, log: [`第${g.day}天 · ${String(Math.floor(g.minutes / 60)).padStart(2, "0")}:${String(g.minutes % 60).padStart(2, "0")}  ${text}`, ...g.log].slice(0,30) };
}

export function together(g: Game, person: Person, now: number): Game {
  if (!g.bonds[person] || g.phase.kind !== "idle" || sleeping(g)) return g;
  if (g.partner === person) return { ...g, partner: undefined, visitAt: now + (g.wallDay === undefined ? 90000 : 900000) };
  const name = storiesFor(g.gender)[person].name;
  return remember({ ...g, partner: person, solo: false, auto: false },
    rainy(g) ? `和${name}撑着一把伞走过校园` : `邀请${name}在桌面结伴散步`);
}

export const activities: Record<Activity, string> = {
  idle: "看风景", read: "读一页书", coffee: "喝点咖啡", phone: "翻看消息",
  shoot: "寻找好光线", sit: "坐着歇会儿", wave: "嗨，看到你啦", sleep: "睡着了…",
  blush: "头发都乱啦", hug: "抱一会儿", hold: "手牵手散步",
};
const day: Activity[] = ["idle","read","coffee","shoot","sit","phone","wave"];
const night: Activity[] = ["sit","phone","read","idle","coffee"];
export function behavior(g: Game, step: number): Activity {
  if (sleeping(g)) return "sleep";
  if (g.quiet) return "read";
  if (g.partner) {
    if (rainy(g)) return g.bonds[g.partner]?.ending === "romance" ? "hold" : "idle";
    const pair: Activity[] = g.bonds[g.partner]?.ending === "romance"
      ? ["hold", "hug", "sit", "coffee", "hold", "blush"] : ["wave","sit","coffee","shoot","read"];
    return pair[step % pair.length];
  }
  const sequence = g.minutes >= 1080 ? night : day;
  return sequence[step % sequence.length];
}

export function visitor(g: Game, person: Person, now: number, duration: number): Game {
  const b = g.bonds[person];
  const treat = !!(b?.photo && b.coffeeDay !== g.day && (b.lastDay === g.day || b.ending));
  return { ...g, lastVisitor: person, visitAt: now + (g.wallDay === undefined ? 240000 : 2400000),
    phase: { kind: "meeting", person, visit: true, treat, until: now + duration } };
}

export const smallTalk: Record<Person, [string, string]> = {
  su_qingqian: ["西窗还有空位。","一起看书吗？"],
  chen_siyao: ["听听这段旋律！","好想去唱歌。"],
  ling_ruoyu: ["今晚会有流星。","一起看星星？"],
  lu_jiaxin: ["今晚来听歌？","新曲写完啦。"],
  zhou: ["带上相机吧！","我来拍照！"],
  tao: ["我带蛋糕来！","给你留一份。"],
};
