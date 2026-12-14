import { people, stories, type Person } from "./story";
import type { Game } from "./engine";

const swaps: [Person, Person][][] = [
  [],
  [["su_qingqian", "tao"], ["chen_siyao", "zhou"]],
  [["ling_ruoyu", "zhou"], ["lu_jiaxin", "chen_siyao"]],
  [["su_qingqian", "zhou"], ["ling_ruoyu", "tao"]],
];

export const period = (minutes: number) => minutes < 690 ? 0 : minutes < 840 ? 1 : minutes < 1080 ? 2 : 3;

// A venue is keyed by its original host in the v1 save. People travel once introduced.
export function venue(game: Game, id: Person, minutes = game.minutes): Person {
  const pair = swaps[period(minutes)].find(([a, b]) =>
    (id === a || id === b) && game.bonds[a] && game.bonds[b]);
  return !pair ? id : pair[0] === id ? pair[1] : pair[0];
}

export function nextTime(game: Game) {
  if (game.wallDay !== undefined) return { day: game.day, minutes: game.minutes };
  return game.minutes >= 1290 ? { minutes: 480, day: game.day + 1 }
    : { minutes: game.minutes + 30, day: game.day };
}

export function localTime(now: number) {
  const d = new Date(now);
  return {
    wallDay: Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000,
    minutes: d.getHours() * 60 + d.getMinutes(),
  };
}
export function sleeping(game: Game) {
  return game.wallDay !== undefined && (game.minutes >= 22 * 60 || game.minutes < 8 * 60);
}
export function rainy(game: Game) {
  return game.day % 3 === 0 && game.minutes < 1080;
}

export const cast = (game: Game, shift = 0) => {
  const offset = (game.day - 1 + 18 + shift + Math.floor((game.minutes - 480) / 30)) % people.length;
  const order = [...people.slice(offset), ...people.slice(0, offset)];
  const first = order.find(id => stories[id].visit && id !== game.partner)!;
  const second = order.find(id => !stories[id].visit && id !== game.partner)!;
  return [first, second];
};
