import GameEngine from '@/components/game/GameEngine';
import { dialogueConfig } from './api/dialogue/config';

export default function Home() {
  return (
    <main>
      <GameEngine aiEnabled={!!dialogueConfig()} />
    </main>
  );
}
