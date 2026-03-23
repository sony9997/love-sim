'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/lib/store';
import { Script, ChoiceOption, SCRIPTS, ScriptAction } from '@/lib/game-data/scripts';
import { CHARACTERS } from '@/lib/game-data/characters';
import { AIService } from '@/lib/ai-service';
import { CharacterId, ExtendedAgentState } from '@/lib/game-data/types';
import { addAgentMemory } from '@/lib/agent/memory';
import { updateRelationshipStatus } from '@/lib/agent/relationship';

interface DialogueSystemProps {
    scriptId: string;
    onComplete: () => void;
}

export default function DialogueSystem({ scriptId, onComplete }: DialogueSystemProps) {
    const [currentScript, setCurrentScript] = useState<Script | null>(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [playerInput, setPlayerInput] = useState('');
    const [activeCharacterId, setActiveCharacterId] = useState<CharacterId | null>(null);
    const { setFlag, modStats, updateRelationship, setPlayerLocation, advanceTime, language } = useGameStore();

    // Helper to get text based on language
    const getText = useCallback((text: string | { en: string; zh: string }) => {
        if (typeof text === 'string') return text;
        return text[language] || text.en;
    }, [language]);

    // Continue chat with the active character
    const continueChat = useCallback(async (characterId: CharacterId) => {
        setIsLoading(true);
        try {
            const gameState = useGameStore.getState();

            // Get AI response with context (no specific input, let AI continue naturally)
            const response = await AIService.getAgentResponse(characterId, '...', gameState);

            // Update agent state with memory
            const agentState = gameState.agentStates[characterId] as ExtendedAgentState;
            const newAgentState = addAgentMemory(
                agentState,
                `Player continued conversation`,
                'dialogue',
                5 // Small positive valence for continuing
            );

            // Update relationship status based on affection
            const relationship = gameState.relationships[characterId];
            const newStatus = updateRelationshipStatus(relationship.affection, relationship.status);

            // Update store
            useGameStore.setState({
                agentStates: {
                    ...gameState.agentStates,
                    [characterId]: newAgentState,
                },
                relationships: {
                    ...gameState.relationships,
                    [characterId]: {
                        ...relationship,
                        status: newStatus,
                    },
                },
            });

            // Create new dialogue and choice actions
            const newDialogue: ScriptAction = {
                type: 'dialogue',
                speaker: characterId,
                text: response,
                emotion: 'default'
            };

            const inputAction: ScriptAction = {
                type: 'input',
                prompt: { en: 'What would you like to say?', zh: '你想说什么？' }
            };

            // Append new actions to current script
            setCurrentScript(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    actions: [...prev.actions, newDialogue, inputAction]
                };
            });
            setCurrentIndex(prev => prev + 1); // Move to new dialogue

        } catch (error) {
            console.error('[DialogueSystem] Failed to continue chat:', error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Initialize Script
    useEffect(() => {
        const initScript = async () => {
            // 1. Check if it's a pre-defined script
            if (SCRIPTS[scriptId]) {
                setCurrentScript(SCRIPTS[scriptId]);
                setCurrentIndex(0);
                return;
            }

            // 2. Check if it's a character interaction (Dynamic AI)
            if (CHARACTERS[scriptId]) {
                const charId = scriptId as CharacterId;
                setActiveCharacterId(charId);

                // Check for "First Meeting" script
                const metFlag = `met_${scriptId}`;
                const meetScriptId = `meet_${scriptId}`;
                const hasMet = useGameStore.getState().flags[metFlag];

                if (!hasMet && SCRIPTS[meetScriptId]) {
                    setCurrentScript(SCRIPTS[meetScriptId]);
                    setCurrentIndex(0);
                    return;
                }

                // Already met - start/continue conversation
                setIsLoading(true);
                try {
                    const gameState = useGameStore.getState();
                    const response = await AIService.getAgentResponse(charId, 'Hello', gameState);

                    // Update agent state with memory
                    const agentState = gameState.agentStates[charId] as ExtendedAgentState;
                    const newAgentState = addAgentMemory(
                        agentState,
                        `Player greeted: "Hello"`,
                        'dialogue',
                        10
                    );

                    const relationship = gameState.relationships[charId];
                    const newStatus = updateRelationshipStatus(relationship.affection, relationship.status);

                    useGameStore.setState({
                        agentStates: {
                            ...gameState.agentStates,
                            [charId]: newAgentState,
                        },
                        relationships: {
                            ...gameState.relationships,
                            [charId]: {
                                ...relationship,
                                status: newStatus,
                            },
                        },
                    });

                    // Create initial dialogue with input (not choice)
                    const dynamicScript: Script = {
                        id: `dynamic_${Date.now()}`,
                        actions: [
                            {
                                type: 'dialogue',
                                speaker: charId,
                                text: response,
                                emotion: 'default'
                            },
                            {
                                type: 'input',
                                prompt: { en: 'What would you like to say?', zh: '你想说什么？' }
                            }
                        ]
                    };
                    setCurrentScript(dynamicScript);
                    setCurrentIndex(0);
                } catch (error) {
                    console.error("AI Service Error:", error);
                    onComplete();
                } finally {
                    setIsLoading(false);
                }
                return;
            }

            // 3. Fallback: End if unknown
            onComplete();
        };

        initScript();
    }, [scriptId, onComplete]);

    const currentAction = currentScript?.actions[currentIndex];

    const handleNext = () => {
        if (!currentAction) {
            onComplete();
            return;
        }

        if (currentAction.type === 'end') {
            onComplete();
            return;
        }

        if (currentAction.type === 'choice') return;
        if (currentAction.type === 'input') return;

        // Process effects
        if (currentAction.type === 'effect') {
            const { effect } = currentAction;
            switch (effect.type) {
                case 'set_flag': setFlag(effect.flag, effect.value); break;
                case 'mod_stat': modStats({ [effect.stat]: effect.amount }); break;
                case 'mod_affection': updateRelationship(effect.charId, effect.amount); break;
                case 'move': setPlayerLocation(effect.locationId); break;
                case 'advance_time': advanceTime(effect.hours); break;
            }
        }

        if (currentAction.type === 'jump') {
            const nextId = currentAction.nextId;
            if (CHARACTERS[nextId] && activeCharacterId === nextId) {
                // Continue chat with same character without remount
                continueChat(nextId);
                return;
            }

            const nextScript = SCRIPTS[nextId];
            if (nextScript) {
                setCurrentScript(nextScript);
                setCurrentIndex(0);
            } else if (nextId === 'end_conversation') {
                onComplete();
            } else {
                onComplete();
            }
            return;
        }

        // Move to next action
        const nextIndex = currentIndex + 1;
        if (currentScript && nextIndex >= currentScript.actions.length) {
            onComplete();
        } else {
            setCurrentIndex(nextIndex);
        }
    };

    // Auto-advance for non-interactive actions
    useEffect(() => {
        if (!currentAction) return;
        if (['effect', 'background', 'jump', 'end'].includes(currentAction.type)) {
            handleNext();
        }
    }, [currentIndex, currentAction]);

    const handleChoice = (option: ChoiceOption) => {
        const nextId = option.nextId;
        console.log('[DialogueSystem] Choice selected:', option.label, '-> nextId:', nextId);

        if (nextId === 'end_conversation') {
            onComplete();
            return;
        }

        // If nextId is the active character, continue chat without remount
        if (CHARACTERS[nextId] && activeCharacterId === nextId) {
            continueChat(nextId);
            return;
        }

        // If nextId is a different character, need to switch
        if (CHARACTERS[nextId]) {
            // Use store to switch character (will trigger remount)
            useGameStore.setState({ currentScriptId: nextId });
            return;
        }

        const nextScript = SCRIPTS[nextId];
        if (nextScript) {
            setCurrentScript(nextScript);
            setCurrentIndex(0);
        } else {
            console.warn(`[DialogueSystem] Script not found: ${nextId}`);
            onComplete();
        }
    };

    const handlePlayerInput = async () => {
        if (!playerInput.trim()) return;

        const input = playerInput.trim();
        setPlayerInput('');
        setIsLoading(true);

        try {
            let targetCharacterId = activeCharacterId;
            if (!targetCharacterId) {
                // Fallback: search for last character in script
                for (let i = currentIndex - 1; i >= 0; i--) {
                    const action = currentScript?.actions[i];
                    if (action?.type === 'dialogue' && action.speaker !== 'player' && action.speaker !== 'narrator') {
                        setActiveCharacterId(action.speaker as CharacterId);
                        targetCharacterId = action.speaker as CharacterId;
                        break;
                    }
                }
            }

            if (!targetCharacterId) {
                console.error('[DialogueSystem] No character found for AI response');
                setIsLoading(false);
                handleNext();
                return;
            }

            const gameState = useGameStore.getState();

            // Get AI response
            const response = await AIService.getAgentResponse(targetCharacterId, input, gameState);

            // Update agent memory
            const agentState = gameState.agentStates[targetCharacterId] as ExtendedAgentState;
            const newAgentState = addAgentMemory(
                agentState,
                `Player said: "${input}"`,
                'dialogue',
                20
            );

            useGameStore.setState({
                agentStates: {
                    ...gameState.agentStates,
                    [targetCharacterId]: newAgentState,
                },
            });

            // Create AI dialogue response
            const aiDialogue: ScriptAction = {
                type: 'dialogue',
                speaker: targetCharacterId,
                text: response,
                emotion: 'default'
            };

            // Create choice options
            const choiceAction: ScriptAction = {
                type: 'choice',
                options: [
                    {
                        label: { en: 'Chat more', zh: '再聊聊' },
                        nextId: targetCharacterId
                    },
                    {
                        label: { en: 'Leave', zh: '离开' },
                        nextId: 'end_conversation'
                    }
                ]
            };

            // Append to script
            setCurrentScript(prev => {
                if (!prev) return prev;
                return {
                    ...prev,
                    actions: [...prev.actions, aiDialogue, choiceAction]
                };
            });
            setCurrentIndex(prev => prev + 1);

        } catch (error) {
            console.error('[DialogueSystem] Failed to get AI response:', error);
        } finally {
            setIsLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm pointer-events-none" data-testid="dialogue-overlay">
                <div className="text-white animate-pulse">
                    {language === 'zh' ? '思考中...' : 'Thinking...'}
                </div>
            </div>
        );
    }

    if (!currentScript || !currentAction) return null;

    const isDialogue = currentAction.type === 'dialogue';
    const isChoice = currentAction.type === 'choice';
    const isInput = currentAction.type === 'input';

    return (
        <div className="absolute inset-0 z-50 flex flex-col justify-end pointer-events-none" data-testid="dialogue-overlay">
            {/* Character Sprites Layer */}
            <div className="absolute inset-0 flex items-end justify-center pb-32 pointer-events-none">
                <AnimatePresence mode="wait">
                    {isDialogue && currentAction.speaker !== 'player' && currentAction.speaker !== 'narrator' && (
                        <motion.img
                            key={currentAction.speaker}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 20 }}
                            src={CHARACTERS[currentAction.speaker]?.sprites[currentAction.emotion || 'default']}
                            alt={currentAction.speaker}
                            className="h-[80%] object-contain drop-shadow-2xl"
                        />
                    )}
                </AnimatePresence>
            </div>

            {/* Dialogue Box */}
            {(isDialogue || isChoice || isInput) && (
                <div className="pointer-events-auto relative mx-auto mb-8 w-full max-w-4xl rounded-xl border border-white/20 bg-black/80 p-6 shadow-2xl backdrop-blur-md">
                    {isDialogue && (
                        <div onClick={handleNext} className="cursor-pointer">
                            <h3 className="mb-2 text-xl font-bold text-blue-400">
                                {currentAction.speaker === 'player' ? (language === 'zh' ? '你' : 'You') :
                                    currentAction.speaker === 'narrator' ? '' :
                                        getText(CHARACTERS[currentAction.speaker]?.name)}
                            </h3>
                            <p className="text-lg text-white leading-relaxed">{getText(currentAction.text)}</p>
                            <div className="mt-4 flex justify-end">
                                <span className="animate-pulse text-xs text-gray-400">
                                    {language === 'zh' ? '点击继续 ▼' : 'Click to continue ▼'}
                                </span>
                            </div>
                        </div>
                    )}

                    {isChoice && (
                        <div className="flex flex-col space-y-3">
                            {currentAction.options.map((option, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => handleChoice(option)}
                                    className="w-full rounded-lg border border-white/10 bg-white/5 p-4 text-left text-lg font-medium text-white transition-all hover:bg-blue-600 hover:scale-[1.02]"
                                >
                                    {getText(option.label)}
                                </button>
                            ))}
                        </div>
                    )}

                    {isInput && (
                        <div className="flex flex-col space-y-3">
                            {currentAction.prompt && (
                                <p className="text-sm text-gray-400 mb-2">{getText(currentAction.prompt)}</p>
                            )}
                            <input
                                type="text"
                                value={playerInput}
                                onChange={(e) => setPlayerInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && playerInput.trim()) {
                                        handlePlayerInput();
                                    }
                                }}
                                placeholder={language === 'zh' ? '输入你想说的话...' : 'Type your message...'}
                                className="w-full rounded-lg border border-white/20 bg-white/10 p-4 text-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                                autoFocus
                            />
                            <button
                                onClick={handlePlayerInput}
                                disabled={!playerInput.trim()}
                                className="w-full rounded-lg bg-blue-600 p-4 text-lg font-medium text-white transition-all hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {language === 'zh' ? '发送' : 'Send'}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}