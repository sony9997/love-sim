import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, ChevronRight, Heart, MapPin, Send } from "lucide-react";
import { type Action, type Game, clock, hasStory, stage, canDate } from "./engine";
import type { useReplies } from "./useReplies";
import { storiesFor, places, people, type Person } from "./story";
import { momentFor } from "./romance";
import { gifts, type Gift } from "./life";
import { nextTime, venue, sleeping } from "./world";
import { outingFor } from "./outings";
import { routeFor } from "./routes";
import Portrait from "./Portrait";

type Props = {
  replies: ReturnType<typeof useReplies>;
  game: Game; join: (id: Person) => void; dispatch: (a: Action) => void; contact: Person | null;
  open: (id: Person | null) => void; close: () => void; native: boolean;
};

export function Phone(props: Props) {
  const { game, contact, close, open } = props;
  const stories = storiesFor(game.gender);
  if (contact && game.bonds[contact]) return <Conversation {...props} id={contact} key={contact}/>;
  const known = people.filter(id => game.bonds[id]);
  return <section className="fg-journal fg-phone">
    <h2><button className="fg-icon" aria-label="返回" onClick={close}><ArrowLeft/></button>雾大来信</h2>
    {known.length === 0 && <div className="fg-empty"><Camera/><p>还没有联系人。<br/>去校园散步，认识新朋友吧。</p></div>}
    {known.map(id => <button key={id} className="fg-contact" onClick={() => open(id)}>
      <Portrait gender={game.gender} native={props.native} id={id}/><span><b>{stories[id].name}</b> · {stage(game.bonds[id]!)}
        {game.bonds[id]?.love?.invitation && momentFor(game, id) && <em className="fg-tag">有邀约</em>}
        <small>{game.threads[id]?.messages.at(-1)?.text ?? "你们已经交换了联系方式。"}</small>
      </span>{game.threads[id]?.unread && <i/>}<ChevronRight size={16}/>
    </button>)}
  </section>;
}

function Conversation({ game, replies, id, dispatch, open, close, native, join }: Props & { id: Person }) {
  const stories = storiesFor(game.gender);
  const [giving, give] = useState(false);
  const [value, write] = useState("");
  const status = replies.status(id);
  const busy = !!status;
  const [mode, setMode] = useState("离线短句");
  const box = useRef<HTMLDivElement>(null);
  const model = native ? window.webkit?.messageHandlers?.dialogue : undefined;
  const thread = game.threads[id];
  const bond = game.bonds[id]!;
  const route = routeFor(id, game.gender);
  const place = places[stories[venue(game, id, nextTime(game).minutes)].place];

  useEffect(() => {
    const refresh = () => model?.postMessage("").then(setMode).catch(() => setMode("离线短句"));
    refresh();
    window.addEventListener("fuguang-mode", refresh);
    return () => window.removeEventListener("fuguang-mode", refresh);
  }, [model]);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [thread, status, giving]);

  useEffect(() => {
    if (thread?.unread) dispatch({ type: "read", person: id });
  }, [dispatch, id, thread?.unread]);

  function send() {
    const input = value.trim();
    if (!input || busy) return;
    write("");
    replies.send(id, input, mode === "AI 对话");
  }

  const date = outingFor(id, game.gender);
  const love = bond.love;
  const moment = game.phase.kind === "idle" && !sleeping(game) && momentFor(game, id);
  const comfort = love && (bond.mood === "想念" || bond.mood === "吃醋") && (bond.mood === "想念" ? "我也想你，抱抱。" : "来，抱抱你。");
  const hint = love ? "在一起第 " + (game.day - love.since + 1) + " 天" : !route ? "校园好友" : bond.ending ? route[bond.ending][0]
    : !bond.photo ? "再次见面拍合影" : hasStory(game, id) ? "今日新剧情" : "明天再见面";
  return <section className="fg-chat">
    <h2><button className="fg-icon" aria-label="返回来信" onClick={() => open(null)}><ArrowLeft/></button>
      <Portrait gender={game.gender} native={native} id={id}/>{stories[id].name}<small>{bond.mood} · {stage(bond)}</small>
    </h2>
    <div className="fg-meters">好感 {bond.hearts}　信任 {bond.trust}　心动 {bond.spark}
      <span>{hint}</span></div>
    <div className="fg-messages" ref={box} aria-live="polite">
      <small>第 {game.day} 天 · {mode}</small>
      {!thread?.messages.length && <p>{stories[id].options[bond.first].recall}</p>}
      {thread?.messages.map((m,i) => <Fragment key={i}>
        <p className={m.from} title={`第${m.day}天 ${clock(m.minutes)}`}>{m.text}</p>
        {m.notice && <small>{m.notice}</small>}
      </Fragment>)}
      {status?.phase === "typing" && (status.partial
        ? <p className="them" aria-busy="true">{status.partial}</p>
        : <small className="fg-typing" role="status">正在输入…</small>)}
    </div>
    {comfort && <button className="fg-invite" disabled={busy} onClick={() =>
      replies.send(id, comfort, false)
    }><Heart size={13}/>{comfort}</button>}
    {moment && <div className="fg-tryst">
      <button disabled={busy} onClick={() => { dispatch({ type: "moment", person: id }); close(); }}>
        <Heart size={14} fill="currentColor"/>{love?.invitation ? "接受邀约" : "恋人日常"} · {moment.title}<ChevronRight size={13}/>
      </button>
      {love?.invitation && <button disabled={busy} onClick={() => dispatch({ type: "decline", person: id })}>改天吧</button>}
    </div>}
    {game.phase.kind === "idle" && <div className="fg-social">
      <button disabled={busy || sleeping(game)} onClick={() => join(id)}>
        {game.partner === id ? "结束同行" : sleeping(game) ? "明早再约" : game.partner ? "换个同伴" : "结伴散步"}
      </button>
      <button disabled={busy || bond.giftDay === game.day} aria-expanded={giving} onClick={() => give(!giving)}>
        {bond.giftDay === game.day ? "今日已送 · 好感 +1" : giving ? "收起礼物" : "送小礼物"}
      </button>
    </div>}
    {giving && game.phase.kind === "idle" && <div className="fg-social fg-gifts">
      {(Object.keys(gifts) as Gift[]).map(gift => <button key={gift} disabled={busy} onClick={() => {
        dispatch({ type: "gift", person: id, gift }); give(false);
      }}>{gifts[gift]}</button>)}
    </div>}
    {canDate(game, id) && date && <button className="fg-invite" disabled={busy} onClick={() => {
      dispatch({ type: "date", person: id }); close();
    }}>♡ 发起约会 · {game.wallDay === undefined ? (date.hour * 60 < game.minutes ? "明天" : "今天") + date.hour + ":00" : "现在"} · {date.invitation}</button>}
    {game.phase.kind === "idle" && <button className="fg-invite" disabled={busy} onClick={() => {
      dispatch({ type: "walk", person: id }); close();
    }}><MapPin size={14}/> 去{place}见面 <ChevronRight size={14}/></button>}
    <form onSubmit={e => { e.preventDefault(); send(); }}>
      <input aria-label="消息" maxLength={240} value={value} onChange={e => write(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault(); }}
        placeholder={love ? "发消息，例如「还记得纪念日吗」" : "发消息，例如「明天有考试」"}/>
      <button type="submit" aria-label="发送" disabled={!value.trim() || busy}><Send size={17}/></button>
    </form>
  </section>;
}
