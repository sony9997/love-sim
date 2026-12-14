import type { Gender } from "../lib/game-data/types";
import { fresh, restore, type Game } from "./engine";

// Store a single active game plus an optional inactive snapshot. Keep old saves readable.
export type Profiles = { game: Game; other?: Game; choosing: "first" | "switch" | false };
export function readProfiles(raw: string | null, now: number): Profiles {
  if (raw) {
    try {
      const data = JSON.parse(raw);
      const game = restore(data.game ? JSON.stringify(data.game) : raw, now);
      const other = data.other ? restore(JSON.stringify(data.other), now) : undefined;
      return { game, other: other?.gender !== game.gender ? other : undefined, choosing: false };
    } catch { /* Show both choices when the stored JSON is unreadable. */ }
  }
  return { game: fresh(now), choosing: "first" };
}
export function chooseProfile(profiles: Profiles, gender: Gender, now: number): Profiles {
  const { game, other } = profiles;
  if (profiles.choosing === "first") {
    return { game: fresh(now, gender), choosing: false };
  }
  if (game.gender === gender) return { game, other, choosing: false };
  const next = other ? restore(JSON.stringify(other), now) : fresh(now, gender);
  return { game: next, other: game, choosing: false };
}
