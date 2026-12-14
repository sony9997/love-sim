import { CharacterId, GameState, LocalizedText, ExtendedAgentState } from './game-data/types';

import { localLine } from './local-dialogue';
import { nameFor } from './game-data/cast';
import { malePersonas, men } from '../desktop/story';
import { CHARACTERS } from './game-data/characters';
import { getRecentMemories, ConversationContext } from './agent/memory';

// Check if we're in test mode (set via localStorage or URL param)
const isTestMode = (): boolean => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('love-sim-test-mode') === 'true' ||
           new URLSearchParams(window.location.search).has('test-mode');
};
async function requestDialogue(prompt: string): Promise<string> {
    try {
        const response = await fetch('/api/dialogue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt }),
            signal: AbortSignal.timeout(18000),
        });
        if (response.ok) return (await response.json()).text || '';
    } catch { /* Network issues use the offline response. */ }
    return '';
}

// Conversation contexts for each character (in-memory, reset on game load)
const conversationContexts: Record<CharacterId, ConversationContext> = {
    su_qingqian: new ConversationContext(10),
    chen_siyao: new ConversationContext(10),
    ling_ruoyu: new ConversationContext(10),
    lu_jiaxin: new ConversationContext(10),
};

export const AIService = {
    getAgentResponse: async (
        characterId: CharacterId,
        playerInput: string,
        gameState: GameState,
        aiEnabled = false
    ): Promise<LocalizedText> => {
        // In test mode, return mock response immediately
        if (isTestMode()) {
            console.log('[AIService] Test mode - returning mock response');
            const lang = gameState.language;
            return lang === 'zh'
                ? `（测试响应）你说的是："${playerInput}"，很有意思。`
                : `(Test response) You said: "${playerInput}". Interesting.`;
        }

        const gender = gameState.player.gender;
        const character = gender === 'female' ? {
            name: nameFor(characterId, gender),
            systemPrompt: `你是雾城大学的男生，名叫${men[characterId].name}。${malePersonas[characterId]} 正和女生林夏说话。`
        } : CHARACTERS[characterId];
        const rel = gameState.relationships[characterId];
        const agentState = gameState.agentStates[characterId] as ExtendedAgentState;
        const lang = gameState.language;

        const context = conversationContexts[characterId];
        const offline = localLine(characterId, playerInput, lang, context.getContext().at(-1)?.content, gender);
        if (!aiEnabled) {
            context.addMessage('user', playerInput);
            context.addMessage('assistant', offline);
            return offline;
        }

        // Get recent memories for context
        const recentMemories = getRecentMemories(agentState, 3);
        const memoriesContext = recentMemories.length
            ? `\nRelevant Memories:\n${recentMemories.map((m) => `- ${m.content} (valence: ${m.emotionalValence})`).join('\n')}`
            : '';

        // Get conversation history
        const historyMessages = context.getContext().slice(-6); // Last 6 turns (3 exchanges)
        const characterName = typeof character.name === 'string' ? character.name : character.name.zh || character.name.en;
        const historyContext = historyMessages.length
            ? `\nConversation History:\n${historyMessages.map((m) => `${m.role === 'user' ? 'Player' : characterName}: ${m.content}`).map((m) => `- ${m}`).join('\n')}`
            : '';

        const prompt = `
${character.systemPrompt}

Current Context:
- Time: Day ${gameState.time.day}, ${gameState.time.hour}:00
- Location: ${gameState.player.location} (Player is here)
- Relationship: Affection ${rel.affection}, Status: ${rel.status}
- Your Mood: ${agentState.mood.base} (intensity: ${agentState.mood.intensity})
- Your Current Goal: ${agentState.currentGoal?.description || 'None'}

${memoriesContext}
${historyContext}

Player says: "${playerInput}"

Task: Respond to the player in ${lang === 'zh' ? 'Chinese (Simplified)' : 'English'}.
Requirements:
1. Stay in character based on your personality: ${agentState.personality.join(', ')}.
2. Keep it concise (1-2 sentences).
3. Reflect your current mood, relationship status, and connection with player.
4. Reference past interactions if relevant.
5. Return ONLY the dialogue text, no quotes.
`;

        const responseText = (await requestDialogue(prompt)).trim() || offline;
        context.addMessage('user', playerInput);
        context.addMessage('assistant', responseText);
        return responseText;
    },

    // Reset conversation context for a character (e.g., on game load)
    resetConversationContext: (characterId: CharacterId) => {
        conversationContexts[characterId].clear();
    },

};
