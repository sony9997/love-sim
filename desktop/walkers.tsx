import { renderToStaticMarkup } from "react-dom/server";
import Chibi from "../src/desktop/Chibi";
import { people, storiesFor } from "../src/desktop/story";
import { smallTalk } from "../src/desktop/life";
import { writeFileSync } from "node:fs";

for (const gender of ["male", "female"] as const) for (const id of people) {
  const stories = storiesFor(gender);
  const body = renderToStaticMarkup(
    <div className="fg-root"><Chibi native gender={gender} id={id} walking/><span>{stories[id].name}</span>
      <span className="words">{smallTalk[id][id === "zhou" || id === "tao" ? 1 : 0]}</span></div>
  );
  writeFileSync(process.argv[2] + "/" + gender + "_" + id + ".html", `<!doctype html><html lang="zh-CN">
    <meta charset="utf-8"><link rel="stylesheet" href="game.css">
    <style>body{margin:0;overflow:hidden}.fg-chibi{height:87px}span{font-size:11px;border-radius:15px;
    background:#fffcf2eb;padding:1px 9px}body.rest .walking :is(.fg-swing,.left-leg,.right-leg){animation:none}
    body.rest .walking .fg-body{animation:fg-breathe 3s ease-in-out infinite}
    span.words,.chat span:not(.words){display:none}.chat span.words{display:block;padding:2px 3px;font-size:10px;color:#843146}</style>${body}</html>`);
}
