import { type Game, clock, stage } from "./engine";
import { places, storiesFor, malePersonas, protagonists, type Person } from "./story";
import { outingFor } from "./outings";
import { routeFor } from "./routes";
import { venue } from "./world";
import { loveReply } from "./romance";
import { recall } from "./recall";
import { localLine, topicFor } from "../lib/local-dialogue";

const personas: Record<Person, string> = {
  su_qingqian: "学生会长，法学生，简洁克制，习惯用安排时间表达在意。",
  chen_siyao: "隐藏身份的偶像，俏皮乐观，喜欢写歌。",
  ling_ruoyu: "物理研究者，温柔严谨，喜欢观察星星，偶尔迷路。",
  lu_jiaxin: "爱骑车的驻唱歌手，直爽洒脱，嘴硬心软。",
  zhou: "摄影社的朋友，耐心、有点爱开玩笑。",
  tao: "甜品社的朋友，活泼体贴，常用食物表达关心。",
};
const friends = {
  zhou: ["暗房还空着。来洗照片吗？","先把相机放下，我给你端杯茶。","哈哈，拍照的时候可要保持这个表情。"],
  tao: ["今天出了新口味，来尝一口？","糖水给你留了一份。要聊聊今天的事吗？","我就当你在夸我啦，今天多送你一勺糖。"],
};

export function promptFor(g: Game, id: Person, input: string) {
  const stories = storiesFor(g.gender);
  const player = protagonists[g.gender];
  const b = g.bonds[id]!;
  const t = g.threads[id];
  const story = stories[id];
  const location = places[stories[venue(g, id)].place];
  // Keep the latest messages in order, excluding failed AI turns and partial replies.
  const recent: string[] = [];
  let budget = 420;
  for (const m of (t?.messages ?? []).slice(-8).reverse()) {
    if (m.notice) continue;
    const line = (m.from === "me" ? player : story.name) + "：" + m.text.replace(/\s+/g, " ");
    if (recent.length >= 6 || line.length > budget) break;
    recent.unshift(line);
    budget -= line.length;
  }
  const route = routeFor(id, g.gender);
  const memory = b.history.map((choice, i) => route?.scenes[i]?.[choice === 0 ? "trust" : "spark"][0])
    .slice(-2).join("、");
  const persona = g.gender === "female" && id !== "tao" && id !== "zhou" ? "男，" + malePersonas[id] : personas[id];
  return [
    `你是雾城大学的${story.name}，${persona}和摄影爱好者${player}聊天。`,
    `第${g.day}天 ${clock(g.minutes)}，${location}，${b.mood}，${stage(b)}。`,
    `共同回忆：${memory || story.options[b.first].say}`,
    b.outing ? "约会：" + outingFor(id, g.gender)?.title : "",
    b.photo ? "合照：" + story.photo : "",
    t?.note ? player + "喜欢" + t.note : "",
    t?.reminder ? `第${t.reminder.day}天${player}有${t.reminder.what}` : "",
    "直接回复最后一条消息，按当前关系写一两句简短中文短信。只写正文，不加姓名、旁白，不替对方行动或改变剧情。",
    ...recent, player + "：" + input,
  ].filter(Boolean).join("\n");
}

export function offlineReply(g: Game, id: Person, input: string) {
  const t = g.threads[id];
  const stories = storiesFor(g.gender);
  const player = protagonists[g.gender];
  const b = g.bonds[id]!;
  const previous = t?.messages.filter(m => m.from === "me").at(-1);
  const { event, cancel, preference, forget } = recall(input);
  if (forget) return "好，喜好那一栏已经划掉了。";
  if (cancel && t?.reminder) return "好，明天就不提醒你了。";
  if (event) return "记下了。明天我会发消息给你。";
  const warm = loveReply(g, id, input);
  if (warm) return warm;
  if (/记得|我(?:最)?喜欢(什么|谁|哪)/.test(input)) return t?.note ? `我记得，你喜欢${t.note}。这次答对了吧？` : stories[id].options[b.first].recall;
  if (/在哪|哪里|见面/.test(input)) return "我在" + places[stories[venue(g, id)].place] + "。要过来吗？";
  const npc = id === "zhou" || id === "tao";
  const last = t?.messages.at(-1)?.text;
  const topic = topicFor(input);
  if (topic === "tired" || topic === "warm") {
    return npc ? friends[id][topic === "tired" ? 1 : 2] : localLine(id, input, "zh", last, g.gender);
  }
  if (/晚安|睡觉/.test(input)) return `晚安，${player}。愿你明天醒来，窗外正好有适合拍照的光。`;
  if (preference) return "嗯，我记住了。是什么时候开始喜欢的？";
  if (topic === "photo") {
    if (b.photo) return `「${stories[id].photo}」那张合照我还留着呢。`;
    return npc ? "下次见面我们一起拍吧。" : localLine(id, input, "zh", last, g.gender);
  }
  if (previous && /然后|还有|对呀|嗯嗯|接着/.test(input)) return `你刚才说「${previous.text.slice(0, 24)}」，我还想听你往下讲。`;
  const greeting = npc ? friends[id][0] : localLine(id, input, "zh", undefined, g.gender);
  if (last === greeting) return stories[id].options[b.first].recall;
  return greeting;
}
