import { useId } from "react";
import type { Activity } from "./life";
import type { Gender } from "../lib/game-data/types";
import type { Person } from "./story";
import { cells } from "./Portrait";

// Coordinates in the 1122 × 1402 atlases. The horizontal bounds follow the hair
// instead of the nominal grid, and the joints stay aligned across expressions.
// center, left, right, crown, chin, trouser/skirt hem, sole, sleeve color
const figures = [
  [203, 16, 361, 0, 307, 532, 694, "#537283"],
  [576, 362, 743, 31, 320, 559, 693, "#ed9fae"],
  [936, 752, 1113, 1, 307, 533, 693, "#373559"],
  [213, 16, 365, 0, 284, 525, 695, "#eda795"],
  [574, 371, 733, 0, 296, 594, 695, "#eeeefa"],
  [938, 738, 1117, 0, 286, 521, 695, "#352e42"],
  [208, 12, 364, 7, 306, 558, 694, "#3f395a"],
  [562, 362, 741, 9, 307, 545, 694, "#ed897d"],
  [940, 740, 1119, 8, 309, 574, 694, "#f1ebf6"],
  [245, 1, 382, 2, 309, 527, 695, "#413344"],
  [569, 395, 730, 3, 305, 524, 695, "#bb8b62"],
  [950, 733, 1120, 4, 309, 563, 695, "#f9eaea"],
] as const;

// Long locks move with the head. Follow each silhouette down behind the shoulders
// and back up to the neckline so nodding doesn't leave a straight edge in the hair.
const locks: Partial<Record<number, string>> = {
  1: "V429 H670 L641 358 603 335 596 321 557 321 548 335 512 353 474 423 H362 V212 L375 170 V31",
  6: "V565 H294 L320 457 270 338 224 309 195 309 145 339 103 474 121 559 H12",
  7: "V327 L626 345 587 310 537 310 502 339 H365",
  8: "V484 H1054 L1018 364 963 309 921 309 875 355 827 484 H741",
  9: "V1028 L294 1011 260 1011 218 1011 159 1040 128 1224 H1",
  11: "V1051 H1027 L965 1011 933 1011 855 1052 H733",
};

const reachSleeve = "M60 71Q66 69 71 77Q76 80 88 81L87 92Q67 93 59 81";
const waveSleeve = "M40 73Q33 68 28 80Q23 85 24 89L23 93L33 96L35 92Q39 90 42 81";

export default function Chibi({ id, gender = "male", native = false, walking = false, happy = false, activity = "idle", second = false }: {
  gender?: Gender; id: Person | "lin"; native?: boolean; walking?: boolean; happy?: boolean; activity?: Activity; second?: boolean;
}) {
  const n = cells[gender][id];
  const [cx, left, right, crown, chin, hem, sole, coat] = figures[n];
  const top = n % 6 < 3 ? 0 : 701;
  const sheet = (native ? "." : "") + "/assets/portraits/mini-" + (n < 6 ? "leads" : "campus");
  const uid = useId();
  const ink = "url(#" + uid + "-open)";
  const asleep = activity === "sleep";
  const seated = activity === "sit" || asleep || activity === "read";
  const close = activity === "hold" || activity === "hug";
  const handProp = ["phone", "shoot", "read", "coffee"].includes(activity);
  const shut = asleep || activity === "blush" || activity === "hug" || happy;
  const bodyScale = 58 / (sole - chin);
  const headScale = Math.min(62 / (chin - crown), 79 / (right - left));
  const neck = 64;
  const hip = neck + (hem - chin) * bodyScale;
  const legY = top + hem - 5;
  const bodyTop = top + chin - 6;
  const armY = top + chin + 48;
  const headPath = `M${left} ${top+crown} H${right} ${locks[n] ?? "V" + (top+chin+2) + " H" + left} Z`;
  const wide = locks[n] !== undefined;
  const torso = `translate(50 ${neck}) scale(${bodyScale}) translate(${-cx} ${-top - chin})`;
  const face = `translate(50 ${neck}) scale(${headScale}) translate(${-cx} ${-top - chin})`;
  return (
    <svg data-activity={activity} data-sprite={n} className={`fg-chibi ${walking ? "walking" : ""} ${second ? "second" : ""}`}
      viewBox="0 0 100 128" fill="none" stroke="#493343" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <defs>
        <linearGradient id={uid + "-sleeve"} x2="0.35" y2="1">
          <stop stopColor="#fff8ee" stopOpacity=".34"/>
          <stop offset=".44" stopColor={coat}/>
          <stop offset="1" stopColor="#392640" stopOpacity=".3"/>
        </linearGradient>
        {["open", "rest"].map(expression => <pattern key={expression} id={uid + "-" + expression}
          width="1122" height="1402" patternUnits="userSpaceOnUse">
          <image width="1122" height="1402" href={sheet + (expression === "rest" ? "-rest" : "") + ".png"}/>
        </pattern>)}
      </defs>
      <ellipse cx="50" cy="122" rx="22" ry="3.5" fill="#271d36" opacity=".22" stroke="none"/>
      {seated && <g fill="#a76c52"><path d="M22 102H78V109H22Z" fill="#eac297"/><path d="M26 109v13h5v-13m38 0v13h5v-13"/></g>}
      <g transform={seated ? "translate(0 4)" : undefined}>
        {[0, 1].map(side => <g key={side} transform={seated ? `rotate(${side ? -28 : 28} ${side ? 56 : 44} ${hip})` : undefined}>
          <g transform={torso}>
            <rect className={side ? "right-leg" : "left-leg"} x={side ? cx : cx-110} y={legY} width="110"
              height={top + sole - legY} fill={ink} stroke="none"/>
          </g>
        </g>)}
        <g className="fg-body">
          <g transform={torso} stroke="none" fill={ink}>
            {/* Split sleeves at the inner seam for reaching, swinging and holding objects. */}
            {[0,1].map(side => {
              const dir = side ? 1 : -1;
              const edge = cx + dir * 140;
              const shoulder = cx + dir * 62;
              const wrist = cx + dir * (n === 11 ? 76 : 79);
              const reaching = close && side === (second ? 0 : 1);
              const wave = activity === "wave" && side === (second ? 1 : 0);
              const free = !handProp && !reaching && !wave;
              const swinging = walking && !wide && free;
              const bottom = legY + 13;
              const seam = `L${shoulder} ${armY} L${wrist} ${legY-36} V${bottom}`;
              return <g key={side}>
                {swinging && <path className={"fg-swing swing-" + side}
                  d={`M${edge} ${armY} H${shoulder-dir*9} L${wrist-dir*6} ${legY-36} V${bottom} H${edge}Z`}/>}
                <path d={`M${cx-dir} ${bodyTop} H${edge} V${armY} ${free && !swinging ? "V"+bottom : seam} H${cx-dir}Z`}/>
              </g>;
            })}
          </g>
          {close && <g transform={second ? "translate(100 0) scale(-1 1)" : undefined} strokeWidth=".8">
            <path d="M87 84Q91 80 93 82L92 83Q100 82 99 87Q98 91 87 90Z" fill="#ffe1cf" stroke="#995d59"/>
            <path d={reachSleeve} fill={coat}/>
            <path d={reachSleeve} fill={`url(#${uid}-sleeve)`} stroke="none"/>
            <path d="M83 82L82 91M86 84L85 89M71 80L69 83" stroke="#fff8"/>
          </g>}
          <g className="fg-head">
            <g transform={face} stroke="none">
              <path d={headPath} fill={ink}/>
              <path d={headPath} className={shut ? undefined : "fg-blink"} fill={`url(#${uid}-rest)`}/>
            </g>
            {asleep && <text x="78" y="22" fontWeight="bold" fontSize="17" fill="#fff" strokeWidth="2" paintOrder="stroke">Z</text>}
          </g>
          {activity === "wave" && <g transform={second ? "translate(100 0) scale(-1 1)" : undefined}>
            <g className="fg-wave" strokeWidth=".8">
              <path d="M25 92Q20 98 24 101Q29 105 31 99Q35 99 32 94Z" fill="#ffe1cf" stroke="#995d59"/>
              <path d={waveSleeve} fill={coat}/>
              <path d={waveSleeve} fill={`url(#${uid}-sleeve)`} stroke="none"/>
              <path d="M25 89L34 92M26 91L32 93M28 82L31 80" stroke="#fff8"/>
            </g>
          </g>}
          {handProp && <g className={"prop-" + activity}>
            <path d="M36 79L27 88 36 95 46 88M64 79L73 88 64 95 54 88" fill={coat}/>
            {activity === "read" && <g>
              <path d="M25 75L49 80 75 75 73 97 50 102 27 97Z" fill="#5f999e"/>
              <path d="M28 73Q42 71 50 79Q58 71 72 73L72 77 50 82 28 77Z" fill="#fff8da"/>
              <path d="M50 82V101M32 84l10 2m-10 3 7 2" stroke="#ffe7a7"/>
            </g>}
            {activity === "coffee" && <g>
              <path d="M59 79Q76 77 69 87L58 90" stroke="#fff4dd" strokeWidth="4"/>
              <path d="M36 76H63L60 95Q50 99 40 95Z" fill="#ffdcac"/>
              <ellipse cx="50" cy="76" rx="13" ry="3" fill="#9c5339"/>
              <path className="steam" d="M46 70q-6-7 0-11m8 10q-6-5 0-9" stroke="white"/>
            </g>}
            {activity === "phone" && <g transform="rotate(-10 50 82)">
              <rect x="40" y="68" width="20" height="31" rx="4" fill="#afaccb"/>
              <circle cx="45" cy="73" r="2.4" fill="#fff"/><path d="M49 82h3" stroke="#fff"/>
            </g>}
            {activity === "shoot" && <g>
              <rect x="30" y="69" width="40" height="24" rx="4" fill="#4b4c61"/>
              <path d="M33 69V65H44V69" fill="#fdf3ca"/>
              <circle cx="53" cy="81" r="10" fill="#80b3c0"/><circle cx="53" cy="81" r="6" fill="#243654"/>
              <circle cx="56" cy="78" r="2.5" fill="white" stroke="none"/>
              <path className="flash" d="M36 51L39 64 52 67 39 70 36 83 33 70 20 67 33 64Z" stroke="#ffeda5" fill="white"/>
            </g>}
            {[0,1].map(n => <circle key={n} cx={50 + (n ? 1 : -1) * (activity === "read" ? 22 : activity === "shoot" ? 18 : 12)} cy="89" r="5" fill="#ffe1c2"/>)}
          </g>}
        </g>
      </g>
    </svg>
  );
}

export function Umbrella({ pair }: { pair: boolean }) {
  return <svg className="fg-umbrella" style={{ width: pair ? 164 : 118 }} preserveAspectRatio="xMidYMin meet" viewBox="0 0 170 94" fill="none"
    stroke="#483149" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">
    <path d={pair ? "M85 1V82q0 10 10 4" : "M85 2Q25 4 31 70L31 118q0 12-10 5"} strokeWidth="3.6"/>
    <path d="M3 39C16-7 153-7 167 39q-20-14-40 0-21-14-42 0-21-14-42 0-20-14-40 0Z" fill="#fa8294"/>
    <path d="M43 38Q54 9 85 6V38Q64 24 43 38M127 38Q119 10 85 6Q144 5 167 38Q147 24 127 38" fill="#ffc3ad"/>
    <path d="M8 47l-4 7m150-6-3 6m15 7-4 6M18 64l-4 7" stroke="#96cfef" strokeLinecap="round"/>
  </svg>;
}
