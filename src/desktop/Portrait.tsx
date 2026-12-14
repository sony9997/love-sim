import type { Gender } from "../lib/game-data/types";
import { protagonists, storiesFor, type Person } from "./story";

// Each transparent atlas has two rows of three portraits. Use the original alpha at all sizes.
export const cells = {
  male: { lin: 0, su_qingqian: 6, chen_siyao: 7, ling_ruoyu: 8, lu_jiaxin: 9, zhou: 10, tao: 11 },
  female: { lin: 1, su_qingqian: 2, chen_siyao: 3, ling_ruoyu: 4, lu_jiaxin: 5, zhou: 10, tao: 11 },
};
export default function Portrait({ id, gender, native = false, smile = false }: {
  id: Person | "lin"; gender: Gender; native?: boolean; smile?: boolean;
}) {
  const n = cells[gender][id];
  const sheet = n < 6 ? "leads" : "campus";
  const name = id === "lin" ? protagonists[gender] : storiesFor(gender)[id].name;
  return <span aria-hidden="true" data-character={name} className="fg-portrait" style={{
    backgroundImage: `url(${native ? "." : ""}/assets/portraits/${sheet}${smile ? "-smile" : ""}.png)`,
    backgroundSize: "300% 200%", backgroundPosition: `${(n % 3) * 50}% ${n % 6 >= 3 ? 100 : 0}%`,
    display: "block", aspectRatio: "374 / 701", flexShrink: 0,
  }}/>;
}

export function EndingArt({ id, gender, native }: { id: Person; gender: Gender; native: boolean }) {
  if (id === "zhou" || id === "tao") return null;
  const n = { su_qingqian: 0, chen_siyao: 1, ling_ruoyu: 2, lu_jiaxin: 3 }[id];
  return <div className="fg-ending-art" role="img" aria-label={"和" + storiesFor(gender)[id].name + "的恋人纪念照"}
    style={{ backgroundImage: `url(${native ? "." : ""}/assets/portraits/ending-${gender}.png)`,
      backgroundPosition: `${(n % 2) * 100}% ${n >= 2 ? 100 : 0}%` }}/>;
}
