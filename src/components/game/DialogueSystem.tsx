'use client';

import { useState, useEffect, useCallback, useEffectEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/lib/store';
import { Script, ChoiceOption, SCRIPTS as originalScripts, femaleScripts, ScriptAction } from '@/lib/game-data/scripts';
import { CHARACTERS } from '@/lib/game-data/characters';
import { nameFor } from '@/lib/game-data/cast';
import Portrait from '@/desktop/Portrait';
import { protagonists } from '@/desktop/story';
import { AIService } from '@/lib/ai-service';
import { CharacterId, ExtendedAgentState } from '@/lib/game-data/types';
import { addAgentMemory } from '@/lib/agent/memory';
import { updateRelationshipStatus } from '@/lib/agent/relationship';

interface DialogueSystemProps {
    aiEnabled?: boolean;
    scriptId: string;
    onComplete: () => void;
}

export default function DialogueSystem({ scriptId, onComplete, aiEnabled }: DialogueSystemProps) {
    const gender = useGameStore(state => state.player.gender) ?? "male";
    const SCRIPTS = gender === "female" ? femaleScripts : originalScripts;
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

    // Continue chat with the active character - show input field directly
    const continueChat = useCallback(() => {
        // Directly show input field for player to type
        const inputAction: ScriptAction = {
            type: 'input',
            prompt: { en: 'What would you like to say?', zh: '你想说什么？' }
        };

        // Append input action to current script
        setCurrentScript(prev => {
            if (!prev) return prev;
            return {
                ...prev,
                actions: [...prev.actions, inputAction]
            };
        });
        setCurrentIndex(prev => prev + 1); // Move to input field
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

            // 2. Check if it's a character interaction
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

                // A repeat encounter doesn't invent a message on the player's behalf.
                setCurrentScript({
                    id: charId, actions: [
                        { type: 'dialogue', speaker: charId, text: { zh: '又见面了。今天过得怎么样？', en: 'Good to see you again. How was your day?' } },
                        { type: 'input' },
                    ]
                });
                setCurrentIndex(0);
                return;
            }

            // 3. Fallback: End if unknown
            onComplete();
        };

        initScript();
    }, [scriptId, onComplete, SCRIPTS]);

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
                continueChat();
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

    const advanceScript = useEffectEvent(handleNext);
    // Auto-advance for non-interactive actions
    useEffect(() => {
        if (!currentAction) return;
        if (['effect', 'background', 'jump', 'end'].includes(currentAction.type)) {
            advanceScript();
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
            continueChat();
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
        if (isLoading || !playerInput.trim()) return;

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
                console.error('[DialogueSystem] No character found for dialogue');
                setIsLoading(false);
                handleNext();
                return;
            }

            const gameState = useGameStore.getState();

            // Stay local unless the server explicitly enabled dialogue generation.
            const response = await AIService.getAgentResponse(targetCharacterId, input, gameState, aiEnabled);

            if (useGameStore.getState().currentScriptId !== scriptId) return;
            const id = targetCharacterId;
            const text = typeof response === 'string' ? response : response[language];
            useGameStore.setState(state => {
                const agent = state.agentStates[id] as ExtendedAgentState;
                const rel = state.relationships[id];
                const daily = `talk_${id}_${state.time.day}`;
                const affection = rel.affection + (state.flags[daily] ? 0 : 10);
                const updated = addAgentMemory(agent, `${protagonists[gender]}：${input} / ${text}`, 'dialogue', 0, state.time);
                return {
                    agentStates: { ...state.agentStates, [id]: updated },
                    relationships: { ...state.relationships,
                        [id]: { ...rel, affection, status: updateRelationshipStatus(affection, rel.status) } },
                    flags: { ...state.flags, [`met_${id}`]: true, [daily]: true },
                };
            });

            // Display the reply before accepting another message.
            const aiDialogue: ScriptAction = {
                type: 'dialogue',
                speaker: targetCharacterId,
                text: response,
                emotion: 'default'
            };

            // Create input action (no more choice - user can type or leave)
            const inputAction: ScriptAction = {
                type: 'input',
                prompt: { en: 'What would you like to say?', zh: '你想说什么？' }
            };

            setCurrentScript({ id, actions: [aiDialogue, inputAction] });
            setCurrentIndex(0);

        } catch (error) {
            console.error('[DialogueSystem] Failed to get reply:', error);
        } finally {
            setIsLoading(false);
        }
    };

    if (isLoading) {
        return (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" data-testid="dialogue-overlay">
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
        <div className="absolute inset-0 z-50 flex flex-col justify-end" data-testid="dialogue-overlay">
            {/* Character Sprites Layer */}
            <div className="absolute inset-0 flex items-end justify-center pb-32 pointer-events-none">
                <AnimatePresence mode="wait">
                    {isDialogue && currentAction.speaker !== 'narrator' && (
                        <motion.div key={currentAction.speaker} initial={{ opacity: 0, y: 18 }}
                            animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                            className="h-[92%] [&>span]:h-full drop-shadow-2xl">
                            <Portrait gender={gender} id={currentAction.speaker === 'player' ? "lin" : currentAction.speaker}/>
                        </motion.div>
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
                                        getText(nameFor(currentAction.speaker, gender))}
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
                            {aiEnabled && <small className="text-amber-200">{language === 'zh'
                                ? 'AI 对话已启用，发送时会提交消息和角色记忆。'
                                : 'AI dialogue is on. Sending shares this message and character memories.'}</small>}
                            {currentAction.prompt && (
                                <p className="text-sm text-gray-400 mb-2">{getText(currentAction.prompt)}</p>
                            )}
                            <input
                                type="text"
                                value={playerInput}
                                onChange={(e) => setPlayerInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (!e.nativeEvent.isComposing && e.key === 'Enter' && playerInput.trim()) {
                                        handlePlayerInput();
                                    }
                                }}
                                maxLength={240}
                                placeholder={language === 'zh' ? '输入你想说的话...' : 'Type your message...'}
                                className="w-full rounded-lg border border-white/20 bg-white/10 p-4 text-lg text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                                autoFocus
                            />
                            <div className="flex gap-3">
                                <button
                                    onClick={handlePlayerInput}
                                    disabled={!playerInput.trim()}
                                    className="flex-1 rounded-lg bg-blue-600 p-4 text-lg font-medium text-white transition-all hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {language === 'zh' ? '发送' : 'Send'}
                                </button>
                                <button
                                    onClick={onComplete}
                                    className="rounded-lg border border-white/20 bg-white/5 px-6 p-4 text-lg font-medium text-white transition-all hover:bg-red-600 hover:border-red-600"
                                >
                                    {language === 'zh' ? '离开' : 'Leave'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
