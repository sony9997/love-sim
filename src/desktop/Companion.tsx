"use client";

import { useEffect, useState, useCallback } from "react";
import { ArrowLeft, Bell, BellOff, BookMarked, BookOpen, Camera, ChevronRight, MessagesSquare, MoonStar, Sunset, Clock3, Coffee,
  Footprints, Heart, MapPin, Minus, Music2, Pause, RotateCcw, Store, Telescope, X } from "lucide-react";
import Portrait, { EndingArt } from "./Portrait";
import { activities, behavior, smallTalk } from "./life";
import { useDesktop } from "./useDesktop";
import { chooseProfile, readProfiles, type Profiles } from "./profiles";
import Chibi, { Umbrella } from "./Chibi";
import { advance, clock, deadline, lines, hasStory, stage, type Action, type Game } from "./engine";
import { people, storiesFor, protagonists, places, type Person } from "./story";
import { Phone } from "./Phone";
import { useReplies } from "./useReplies";
import { cast, nextTime, period, venue, sleeping, rainy } from "./world";
import { anniversary, couple } from "./moments";
import { momentFor, nextMilestone } from "./romance";
import { outingFor } from "./outings";
import { routeFor } from "./routes";
import "./companion.css";

const key = "fuguang-desktop-v1";
type NativeMessage = { settings: true } | { save: string } | { compact: boolean; walking: boolean; quiet: boolean; auto: boolean; walkers: string[]; typing: boolean; ready: boolean; travel: string };
declare global {
  interface Window {
    fuguangSave?: string;
    webkit?: { messageHandlers?: { dialogue?: {
      postMessage(text: ""): Promise<string>;
      postMessage(request: { id: string; prompt: string }): Promise<{ text?: string; error?: string }>;
    }; companion?: { postMessage: (message: NativeMessage) => void } } };
  }
}
const icons = { library: BookOpen, city_map: Store, lab: Telescope, bar: Music2, classroom: Camera, cafeteria: Coffee };

function read() {
  try {
    return readProfiles(window.fuguangSave ?? localStorage.getItem(key), Date.now());
  } catch {
    return readProfiles(null, Date.now());
  }
}

export default function Companion({ native = false }: { native?: boolean }) {
  const [profiles, update] = useState<Profiles>(read);
  const { game, choosing } = profiles;
  const gender = game.gender;
  const stories = storiesFor(gender);
  const player = protagonists[gender];
  const [compact, shrink] = useState(false);
  const [journal, showJournal] = useState(false);
  const [phone, showPhone] = useState(false);
  const [contact, select] = useState<Person | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [unsaved, warn] = useState(false);
  const { phase, auto, quiet } = game;
  const walking = phase.kind === "walking";
  const idle = phase.kind === "idle";
  const overlay = phone || journal || !!choosing;
  const unread = people.some(id => game.threads[id]?.unread);
  const lover = people.find(id => game.bonds[id]?.love);
  const love = lover && game.bonds[lover]!.love;
  const invitation = lover && love?.invitation && momentFor(game, lover);
  const days = love ? game.day - love.since + 1 : 0;
  const realtime = game.wallDay !== undefined;
  const resting = sleeping(game);
  const ready = idle && !overlay && !resting;
  const dispatch = useCallback((action: Action) => {
    const now = Date.now();
    update(p => {
      if (action.type === "receive" && action.gender !== p.game.gender) {
        return p.other?.gender === action.gender ? { ...p, other: advance(p.other, action, now) } : p;
      }
      if (p.choosing && action.type !== "receive") return p;
      return { ...p, game: advance(p.game, action, now) };
    });
  }, []);

  const replies = useReplies(game, dispatch);
  const desktop = useDesktop(native, compact, ready, shrink, dispatch);
  const travel = desktop.travel;
  const shift = Math.floor(desktop.activityStep / (realtime ? 60 : 6));
  const walkers = compact && !quiet && ready && !game.solo ? cast(game, shift) : [];
  useEffect(() => {
    if (choosing) return;
    const save = JSON.stringify({ game, other: profiles.other });
    try {
      if (native) window.webkit!.messageHandlers!.companion!.postMessage({ save });
      else localStorage.setItem(key, save);
    } catch { queueMicrotask(() => warn(true)); }
  }, [game, native, profiles.other, choosing]);

  useEffect(() => {
    if (native) window.webkit?.messageHandlers?.companion?.postMessage({
      compact, walking, quiet, auto, ready, travel: compact && ready ? travel ?? "" : "",
      walkers: compact && !quiet && ready && !game.solo ? cast(game, shift).map(id => gender + "_" + id) : [],
      typing: phone && !!contact && !compact,
    });
  }, [native, compact, walking, quiet, auto, game, phone, contact, ready, travel, gender, shift]);

  useEffect(() => {
    if (!realtime || choosing) return;
    let timer: number;
    function sync() {
      clearTimeout(timer);
      dispatch({ type: "sync" });
      timer = window.setTimeout(sync, 60000 - Date.now() % 60000);
    }
    sync();
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("fuguang-clock", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("fuguang-clock", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [realtime, choosing, dispatch]);

  useEffect(() => {
    const at = deadline(game);
    if (at === null || overlay || travel) return;
    const timer = window.setTimeout(() => dispatch({ type: "tick", random: Math.random() }), Math.max(0, at - Date.now()));
    return () => window.clearTimeout(timer);
  }, [game, overlay, travel, dispatch]);

  useEffect(() => {
    function open() { window.dispatchEvent(new Event("fuguang-cancel")); shrink(false); dispatch({ type: "engage" }); }
    function approach(e: Event) {
      const person = (e as CustomEvent<Person>).detail;
      if (!travel && people.includes(person)) { dispatch({ type: "approach", person }); shrink(false); }
    }
    function pass(e: Event) {
      const person = (e as CustomEvent<Person>).detail;
      if (!travel && compact && people.includes(person)) dispatch({ type: "pass", person });
    }
    function mute() { dispatch({ type: "toggleQuiet" }); }
    function roam() { window.dispatchEvent(new Event("fuguang-cancel")); dispatch({ type: "toggleAuto" }); }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || choosing === "first") return;
      if (travel) { window.dispatchEvent(new Event("fuguang-cancel")); return; }
      if (choosing) { update(p => ({ ...p, choosing: false })); return; }
      if (confirm) setConfirm(false);
      else if (phone) showPhone(false);
      else if (journal) showJournal(false);
      else { showPhone(false); showJournal(false); shrink(c => !c); }
    }
    window.addEventListener("fuguang-pass", pass);
    window.addEventListener("fuguang-approach", approach);
    window.addEventListener("fuguang-open", open);
    window.addEventListener("fuguang-mute", mute);
    window.addEventListener("fuguang-auto", roam);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("fuguang-pass", pass);
      window.removeEventListener("fuguang-approach", approach);
      window.removeEventListener("fuguang-open", open);
      window.removeEventListener("fuguang-mute", mute);
      window.removeEventListener("fuguang-auto", roam);
      window.removeEventListener("keydown", escape);
    };
  }, [confirm, journal, phone, compact, dispatch, choosing, travel]);

  const here = game.here ? stories[game.here].place : "campus_map";
  const background = (place: keyof typeof places) => ({
    backgroundImage: `url(${native ? "." : ""}/assets/backgrounds/${place === "campus_map" ? "spring" : place}.png)`,
  });
  const friend = phase.kind === "meeting" || phase.kind === "reply" ? phase.person : null;
  const guest = phase.kind === "reply" ? phase.guest : phase.kind === "meeting" ? lines(game, phase.person, phase.visit).guest : undefined;
  const destination = walking ? places[stories[venue(game, phase.person, nextTime(game).minutes)].place] : "";
  const companion = friend ?? (!resting ? game.partner : undefined);
  const moving = walking || travel === "move";
  const shared = !!game.partner && !friend && !resting;
  const lovers = shared && game.bonds[game.partner!]?.ending === "romance";
  const activity = desktop.petting && ready ? "blush" : behavior(game, desktop.activityStep);
  const umbrella = rainy(game) && !friend && !resting;
  const bubble = travel === "pick" ? "点选目的地 · 右键取消" : travel === "move" ? shared ? "一起走吧" : "这就过去…" :
    friend ? stories[friend].name + (phase.kind === "meeting" && phase.visit ? " 来找你啦" : " · 聊一聊")
    : walking ? "前往" + destination + "…" : resting ? player + " · 睡着了…" : desktop.petting ? "头发都乱啦！" : desktop.arrival ? "到啦！" :
    quiet ? "专注中" : shared ? stories[game.partner!].name + " · " + (umbrella ? "一起躲雨" : activities[activity]) :
    invitation && lover ? stories[lover].name + (love?.invitation === "daily" ? " 约你出门" : " · 纪念日") :
    unread ? "有新消息" : auto ? "自在闲逛中" : player + " · " + activities[activity];
  const ending = phase.kind === "reply" && !phase.moment && phase.title && game.bonds[phase.person]?.ending;
  const smile = phase.kind === "reply" && (!!ending || !!phase.moment || !!phase.date || phase.photo || !phase.title || game.bonds[phase.person]?.mood === "害羞");
  const pose = moving ? lovers ? "hold" : "idle" : friend ? phase.kind === "meeting" && phase.treat ? "coffee" : "wave"
    : umbrella && activity !== "blush" ? lovers ? "hold" : "idle" : activity;
  const pair = <div className={`fg-pair ${companion ? "duo" : ""} pose-${pose} ${umbrella ? "shelter" : ""}`}>
    {compact || walking ? <>
      {umbrella && <Umbrella pair={shared}/>}
      <Chibi native={native} gender={gender} id="lin" walking={moving} happy={smile} activity={pose}/>
      {companion && <Chibi native={native} gender={gender} key={companion} id={companion} walking={moving} happy={smile} activity={pose} second/>}
    </> : <>
      <Portrait gender={gender} native={native} id="lin" smile={smile}/>
      {companion && <Portrait gender={gender} native={native} id={companion} smile={smile}/>}
      {guest && <Portrait gender={gender} native={native} id={guest}/>}
    </>}
  </div>;
  const icon = (label: string, child: React.ReactNode, run: () => void, active?: boolean) =>
    <button type="button" className="fg-icon" title={label} aria-label={label} aria-pressed={active} onClick={run}>{child}</button>;
  function openJournal(value: boolean) {
    showPhone(false);
    showJournal(value);
    setConfirm(false);
    if (value) dispatch({ type: "engage" });
  }
  function openContact(id: Person | null) {
    showJournal(false);
    showPhone(true);
    select(id);
    dispatch({ type: "engage" });
    if (id) dispatch({ type: "read", person: id });
  }
  function join(id: Person) {
    dispatch({ type: "partner", person: id });
    openJournal(false);
    if (id !== game.partner) shrink(true);
  }
  const slot = period(game.minutes);
  if (choosing) return <div className={`fg-root ${native ? "native" : "preview"}`}>
    <section className="fg-card fg-select" aria-label="选择主角">
      <header><Camera size={21}/><strong>浮光恋曲</strong>
        {choosing === "switch" && icon("返回", <X/>, () => update(p => ({ ...p, choosing: false })))}
      </header>
      <h2>这次，想以谁的身份相遇？</h2>
      <p>雾城大学 · 摄影社新生</p>
      <div className="fg-profiles">
        {(["male", "female"] as const).map(value => {
          const current = choosing !== "first" && (gender === value ? game : profiles.other);
          return <button key={value} className={value} onClick={() => {
            const now = Date.now();
            update(p => chooseProfile(p, value, now));
            openJournal(false); select(null);
          }}>
            <span className="fg-cover" style={background(value === "male" ? "campus_map" : "city_map")}>
              <Portrait gender={value} native={native} id="lin"/>
            </span>
            <b>{protagonists[value]} · {value === "male" ? "男生" : "女生"}</b>
            <small>{value === "male" ? "邂逅四位女生" : "邂逅四位男生"}</small>
            <em>{current ? "继续第 " + current.day + " 天" : "开始故事"} <ChevronRight size={14}/></em>
          </button>;
        })}
      </div>
      <p>两位主角分别存档，可在手帐中切换。</p>
    </section>
  </div>;
  return <div className={`fg-root ${native ? "native" : "preview"} ${compact ? "compact" : ""} ${travel === "pick" ? "aiming" : ""}`}
    onClick={event => { if (event.target === event.currentTarget) desktop.go(event.clientX, event.clientY); }}
    onContextMenu={event => { if (travel) { event.preventDefault(); desktop.cancel(); } }}>
    {!native && walkers.map(id => <button className={desktop.activityStep % 6 === 3 ? "fg-passer chatting" : "fg-passer"} data-id={id} aria-label={stories[id].name} key={id} onClick={() => {
      desktop.cancel();
      dispatch({ type: "approach", person: id }); shrink(false);
    }}><Chibi native={native} gender={gender} id={id} walking={desktop.activityStep % 6 !== 3}/>{desktop.activityStep % 6 === 3 ? smallTalk[id][id === "tao" || id === "zhou" ? 1 : 0] : stories[id].name}</button>)}
    {compact && !native && ready && <div className="fg-tips">点空白处走过去 · 按住 ⇧ 点主角摸头</div>}
    {compact ? <button className="fg-pet" style={desktop.style} title="点击展开 · 拖动可换位置" onClick={event => {
      desktop.cancel();
      if (event.shiftKey) { desktop.pet(true); return; }
      shrink(false); dispatch({ type: "engage" });
    }}>
      <span className="fg-bubble">{friend ? <Heart size={14} fill="currentColor"/> : <MapPin size={13}/>}{bubble}</span>
      {pair}
    </button> : <section className="fg-card" aria-label="浮光恋曲">
      <header title="拖动标题栏移动窗口">
        <Camera size={21}/><strong>浮光恋曲</strong>
        <span>{realtime && "同步 · "}第 {game.day} 天</span><Clock3 size={14}/><time>{clock(game.minutes)}</time>
        {icon("收起到桌面", <Minus/>, () => { openJournal(false); shrink(true); })}
      </header>
      {phone ? <Phone replies={replies} game={game} join={join} dispatch={dispatch} native={native} contact={contact} open={openContact} close={() => showPhone(false)}/>
      : journal ? <section className="fg-journal">
        <h2>{icon("返回", <ArrowLeft/>, () => openJournal(false))}相遇手帐
          {native && <button className="fg-ai-settings" onClick={() => window.webkit?.messageHandlers?.companion?.postMessage({ settings: true })}>
            <MessagesSquare size={15}/> AI 设置
          </button>}
          {icon("重新开始", <RotateCcw/>, () => setConfirm(true))}</h2>
        {confirm && <div className="fg-confirm">清空{player}的相遇记录和照片？
          <button onClick={() => setConfirm(false)}>取消</button>
          <button onClick={() => { replies.reset(); dispatch({ type: "reset" }); setConfirm(false); showJournal(false); }}>清空并重开</button>
        </div>}
        <div className="fg-settings">
          <button aria-label="切换主角" onClick={() => { setConfirm(false); update(p => ({ ...p, choosing: "switch" })); }}>
            {player} · 切换
          </button>
          <button title={idle ? "切换游戏时间和电脑时间" : "回到地图后可切换"} disabled={!idle} aria-pressed={realtime} onClick={() => dispatch({ type: "clockMode" })}>
            <Clock3 size={15}/>{realtime ? "电脑时间" : "游戏时间"}
          </button>
          <button aria-pressed={!!game.solo} onClick={() => dispatch({ type: "solo" })}>
            <Footprints size={15}/>{game.solo ? "仅主角" : "桌面同行"}
          </button>
        </div>
        {lover && love && <div className="fg-love">
          <button onClick={() => openContact(lover)}>
            <Heart size={19} fill="currentColor"/>
            <span><b>和{stories[lover].name}在一起的第 {days} 天</b>
              <small>第 {love.since} 天告白 · 距 {nextMilestone(days)} 天纪念日还有 {nextMilestone(days) - days} 天</small>
            </span><ChevronRight size={16}/>
          </button>
          {love.cards.slice().reverse().map(card => {
            const c = couple(gender, lover)!;
            const scene = anniversary(c, card.days);
            return <details key={card.days}>
              <summary>{scene.title} · {scene.souvenir}</summary>
              <div className="fg-pair fg-souvenir" style={background(stories[scene.venue].place)}>
                <Portrait id="lin" gender={gender} native={native} smile/><Portrait id={lover} gender={gender} native={native} smile/>
              </div>
              <p>{scene.prompt}</p>
              <p>{player}　{(card.choice ? scene.spark : scene.trust)[0]}</p>
              <p>{stories[lover].name}　{(card.choice ? scene.spark : scene.trust)[1]}</p>
            </details>;
          })}
        </div>}
        <div className="fg-album">{people.map(id => <div key={id} className={game.bonds[id] ? "" : "unknown"}>
          <Portrait id={id} gender={gender} native={native}/><b>{stories[id].name}</b>
          <span><Heart size={12} fill="currentColor"/> {game.bonds[id]?.hearts ?? 0}</span>
          <small>{game.bonds[id] ? stage(game.bonds[id]) : "尚未相识"}</small>
        </div>)}</div>
        {people.map(id => game.bonds[id]?.ending === "romance" && <figure key={id} className="fg-print">
          <EndingArt gender={gender} id={id} native={native}/>
          <figcaption>{routeFor(id, gender)?.romance[0]} · {stories[id].name}</figcaption>
        </figure>)}
        {people.filter(id => game.bonds[id]?.photo).map(id => {
          const backdrop = game.bonds[id]?.backdrop;
          return <figure key={id} className="fg-print">
            <div className="fg-pair" style={background(backdrop ? stories[backdrop].place : "campus_map")}>
              <Portrait id="lin" gender={gender} native={native} smile/><Portrait id={id} gender={gender} native={native} smile/>
            </div>
            <figcaption>{stories[id].photo} · 我和{stories[id].name}</figcaption>
          </figure>;
        })}
        {people.map(id => {
          const date = outingFor(id, gender), record = game.bonds[id]?.outing;
          return date && record && <figure className="fg-print" key={id}>
            <div className="fg-pair" style={background(stories[date.venue].place)}>
              <Portrait id="lin" gender={gender} native={native} smile/><Portrait id={id} gender={gender} native={native} smile/>
            </div>
            <figcaption>第 {record.day} 天 · {date.title}</figcaption>
          </figure>;
        })}
        {people.map(id => {
          const b = game.bonds[id], route = routeFor(id, gender);
          if (!route || !b) return null;
          return <p key={id}><b>{stories[id].name}</b> · {b.ending ? route[b.ending][0] :
            !b.photo ? "再见面时一起合影" : (hasStory(game, id) ? "今天" : "明天") + " · " + (route.scenes[b.chapter]?.title ?? "最后一帧")}
            <br/>信任 {b.trust}　心动 {b.spark}　{b.ending ? stage(b) : "故事 " + b.chapter + "/5"}</p>;
        })}
        <p>合影后可以从来信发起约会，每天还可推进一幕。信任和心动都达到 2，且尚无恋人时，可在终章告白。</p>
        <h3>最近的回忆</h3>
        {game.log.length ? game.log.map((line, i) => <p key={i}>{line}</p>) : <p>选个地方去散步，记录第一次相遇吧。</p>}
      </section> : <>
        <div className={`fg-scene slot-${resting ? 3 : slot} ${ending || ""}`} style={background(here)}>
          <span className="fg-place"><MapPin size={14}/>{walking ? "去往" + destination : places[here]}</span>
          {rainy(game) && (here === "campus_map" || here === "city_map") && <div className="fg-rain"/>}
          {idle && !realtime && <div className="fg-time">
            <button title="前进到下一时段" onClick={() => dispatch({ type: "later" })}><Sunset size={14}/>{["午间","下午","夜晚","明早"][slot]}</button>
            <button title="睡到明早" onClick={() => dispatch({ type: "sleep" })}><MoonStar size={14}/>睡觉</button>
          </div>}
          <i/><i/><i/>{ending === "romance" && friend ? <EndingArt gender={gender} id={friend} native={native}/> : pair}
          {ready && <div className="fg-point">
            <button onClick={desktop.start}><Footprints size={14}/>指定落点</button>
            {game.partner && <button onClick={() => join(game.partner!)}>结束同行</button>}
          </div>}
          {ending && <div className="fg-finale"><Heart size={16} fill="currentColor"/>{ending === "romance" ? "恋人结局" : "挚友结局"}</div>}
        </div>
        <section className="fg-content" aria-live="polite" key={phase.kind}>
          {phase.kind === "idle" && <>
            <h2>今天去哪儿？{!resting && lover && invitation ?
              <button className="fg-rsvp" onClick={() => openContact(lover)}><Heart size={13} fill="currentColor"/>
                {stories[lover].name} · {love?.invitation === "daily" ? "发来邀约" : invitation.title}<ChevronRight size={13}/>
              </button> : <small>{resting ? "夜间免打扰" : auto ? "稍后自动出发" : realtime ? "与电脑时间同步" : "每次散步 30 分钟"}</small>}</h2>
            <div className="fg-grid">{people.map(host => {
              const id = venue(game, host, nextTime(game).minutes);
              const { place } = stories[host];
              const { name } = stories[id];
              const Icon = icons[place];
              return <button key={id} onClick={() => dispatch({ type: "walk", person: id })}>
                <Icon size={17}/>{places[place]}{game.bonds[id] && <small>{hasStory(game, id) && "✦ "}{name}</small>}
              </button>;
            })}</div>
          </>}
          {phase.kind === "walking" && <div className="fg-walk">
            <Footprints size={30}/><h2>去{destination}的路上</h2>
            <p>谁会在转角等你呢？</p>
            <button onClick={() => dispatch({ type: "leave" })}>停下脚步</button>
          </div>}
          {phase.kind === "meeting" && <Meeting person={phase.person} game={game} visit={phase.visit} dispatch={dispatch}/>}
          {phase.kind === "reply" && <>
            <h2>{phase.title ?? stories[phase.person].name}<small>{ending ? "已收藏结局" : phase.date ? "约会纪念" : phase.gain > 0 ? "好感 +1" : "已记入手帐"}</small></h2>
            <p>{phase.text}</p>
            {phase.photo && <p className="fg-photo"><Camera size={16}/> 已收藏「{stories[phase.person].photo}」</p>}
            <div className="fg-reply">
              <button className="fg-primary" onClick={() => dispatch({ type: "leave" })}>下次见 <ChevronRight size={16}/></button>
              <button onClick={() => openContact(phase.person)}><MessagesSquare size={16}/> 再聊聊</button></div>
          </>}
        </section>
      </>}
      <footer>
        <button className="fg-auto" aria-pressed={auto} onClick={() => {
          if (overlay) openJournal(false);
          dispatch({ type: "toggleAuto" });
        }}>{auto ? <Pause size={16}/> : <Footprints size={17}/>}{auto ? "停止闲逛" : "自动闲逛"}</button>
        {unsaved && <small>!</small>}
        <button className="fg-tool" aria-label="来信" aria-pressed={phone} onClick={() => phone ? showPhone(false) : openContact(null)}>
          <MessagesSquare size={17}/>来信{unread && <i/>}</button>
        <button className="fg-tool" aria-pressed={quiet} onClick={() => dispatch({ type: "toggleQuiet" })}>
          {quiet ? <BellOff size={17}/> : <Bell size={17}/>}{quiet ? "专注中" : "专注"}</button>
        <button className="fg-tool" aria-pressed={journal} onClick={() => openJournal(!journal)}><BookMarked size={17}/>手帐</button>
      </footer>
    </section>}
  </div>;
}

function Meeting({ person, game, visit, dispatch }: {
  person: Person; game: Game; visit: boolean; dispatch: (a: Action) => void;
}) {
  const stories = storiesFor(game.gender);
  const dialogue = lines(game, person, visit);
  return <div className="fg-meeting" onPointerDown={() => dispatch({ type: "engage" })} onFocus={() => dispatch({ type: "engage" })}>
    <h2>{stories[person].name}<small>{dialogue.guest ? stories[dialogue.guest].name + " · " + dialogue.title : dialogue.title ?? (visit ? "主动来访" : game.bonds[person] ? "再次相遇" : "初次相遇")}</small>
      <button aria-label="稍后再聊" onClick={() => dispatch({ type: "leave" })}>稍后再聊 <X size={13}/></button></h2>
    <p>{dialogue.prompt}</p>
    {dialogue.choices.map((say, i) => <button className="fg-choice" key={say}
      onClick={() => dispatch({ type: "answer", option: i === 0 ? 0 : 1 })}>{say}<ChevronRight size={15}/></button>)}
  </div>;
}
