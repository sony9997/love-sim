'use client';

import { useEffect, useSyncExternalStore, useCallback, useState } from 'react';
import { useGameStore } from '@/lib/store';
import MainMenu from './MainMenu';
import HUD from './HUD';
import MapNavigation from './MapNavigation';
import DialogueSystem from './DialogueSystem';
import AgentManager from './AgentManager';
import { CharacterId, Gender } from '@/lib/game-data/types';
import { createAgentState } from '@/lib/agent/core';
import { AIService } from '@/lib/ai-service';

const slotKey = (gender: Gender) => gender === 'female' ? 'love-sim-save-female' : 'love-sim-save';
const subscribe = (update: () => void) => {
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
};
function lastPlayer(): Gender {
    try { return localStorage.getItem('love-sim-protagonist') === 'female' ? 'female' : 'male'; }
    catch { return 'male'; }
}

export default function GameEngine({ aiEnabled = false }: { aiEnabled?: boolean }) {
    const { gamePhase, currentScriptId, dialogueKey, setCurrentScriptId } = useGameStore();
    const last = useSyncExternalStore(subscribe, lastPlayer, () => 'male' as const);
    const [selection, choose] = useState<Gender>();
    const gender = selection ?? last;
    const saved = useSyncExternalStore(subscribe, () => {
        try { return localStorage.getItem(slotKey(gender)); } catch { return null; }
    }, () => null);

    useEffect(() => {
        if (gamePhase !== 'playing') return;
        const save = () => {
            const state = useGameStore.getState();
            // Resume at a stable scene boundary, never replay partial conversation effects.
            const currentScriptId = state.flags.prologue_completed ? null : state.currentScriptId;
            try {
                const active = state.player.gender ?? 'male';
                localStorage.setItem(slotKey(active), JSON.stringify({ ...state, currentScriptId }));
                localStorage.setItem('love-sim-protagonist', active);
            }
            catch { console.warn('Could not save game locally'); }
        };
        save();
        return useGameStore.subscribe(save);
    }, [gamePhase]);

    const [preference, setPreference] = useState<'zh' | 'en'>();
    let language: 'zh' | 'en' = 'zh';
    try { if (saved && JSON.parse(saved)?.language === 'en') language = 'en'; } catch { /* handled on load */ }
    language = preference ?? language;

    const start = (resume: boolean) => {
        const initial = useGameStore.getInitialState();
        let state = { ...initial, language, player: { ...initial.player, gender, name: gender === "female" ? "Lin Xia" : "Lin Xuan" }, currentScriptId: 'prologue' as string | null };
        if (resume && saved) {
            try {
                const data = JSON.parse(saved);
                if (!data?.player?.stats || !data.time || !data.relationships) throw new Error();
                state = { ...state, player: { ...data.player, gender }, time: data.time, currentScriptId: data.currentScriptId ?? null,
                    relationships: { ...initial.relationships, ...data.relationships }, flags: data.flags ?? {},
                    agentStates: { ...initial.agentStates, ...data.agentStates } };
            } catch {
                window.alert('存档无法读取，请选择新游戏。');
                return;
            }
        }
        const agents = { ...state.agentStates };
        for (const id of Object.keys(initial.agentStates) as CharacterId[]) {
            AIService.resetConversationContext(id);
            const base = createAgentState(id);
            const actor = agents[id];
            agents[id] = { ...base, ...actor,
                mood: actor?.mood?.base ? actor.mood : base.mood,
                currentGoal: actor?.currentGoal?.description ? actor.currentGoal : base.currentGoal,
                memory: actor?.memory?.map(m => typeof m === 'string' ? {
                    id: m, type: 'dialogue' as const, content: m, timestamp: state.time,
                    emotionalValence: 0, strength: 0, associatedCharacters: [],
                } : m) ?? [] };
        }
        useGameStore.setState({ ...state, agentStates: agents, gamePhase: 'playing' });
    };
    const handleScriptComplete = useCallback(() => setCurrentScriptId(null), [setCurrentScriptId]);

    if (gamePhase !== 'playing') {
        return (
            <MainMenu
                gender={gender} choose={choose}
                onNewGame={() => start(false)}
                onLoadGame={() => start(true)}
                hasSave={!!saved} language={language} setLanguage={setPreference}
            />
        );
    }

    return (
        <div className="relative h-screen w-full overflow-hidden bg-black text-white">
            <HUD />

            {/* Map Navigation is always rendered but might be covered by dialogue */}
            <MapNavigation />

            {/* Agent Manager handles autonomous agent behaviors */}
            <AgentManager />

            {/* Overlay DialogueSystem if there is an active script running */}
            {/* key prop forces remount when dialogueKey changes (even for same scriptId) */}
            {currentScriptId && (
                <DialogueSystem
                    key={`${currentScriptId}-${dialogueKey}`}
                    scriptId={currentScriptId}
                    aiEnabled={aiEnabled}
                    onComplete={handleScriptComplete}
                />
            )}
        </div>
    );
}
