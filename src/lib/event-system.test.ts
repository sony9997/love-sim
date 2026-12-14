import { describe, it, expect } from 'vitest';
import { EventSystem, EventType, type GameEvent } from './event-system';
import { useGameStore } from './store';

describe('Event System', () => {
    it('should handle event subscription and emission', () => {
        const system = new EventSystem();
        let receivedEvent: GameEvent | null = null;

        system.subscribe('AFFECTION_CHANGE' as EventType, (event) => {
            receivedEvent = event;
        });

        system.emit({
            type: 'AFFECTION_CHANGE' as EventType,
            payload: { test: true },
            timestamp: { day: 1, hour: 12, weekday: 0 },
            id: 'test_1',
        });

        expect(receivedEvent).toBeDefined();
        expect(receivedEvent).toMatchObject({ payload: { test: true } });
    });

    it('should handle multiple subscribers for same event type', () => {
        const system = new EventSystem();
        const events1: GameEvent[] = [];
        const events2: GameEvent[] = [];

        system.subscribe('AFFECTION_CHANGE' as EventType, (event) => events1.push(event));
        system.subscribe('AFFECTION_CHANGE' as EventType, (event) => events2.push(event));

        system.emit({
            type: 'AFFECTION_CHANGE' as EventType,
            payload: { value: 1 },
            timestamp: { day: 1, hour: 12, weekday: 0 },
            id: 'test_1',
        });

        expect(events1.length).toBe(1);
        expect(events2.length).toBe(1);
    });

    it('should unsubscribe events correctly', () => {
        const system = new EventSystem();
        let received = false;

        const handler = () => {
            received = true;
        };

        system.subscribe('AFFECTION_CHANGE' as EventType, handler);
        system.unsubscribe('AFFECTION_CHANGE' as EventType, handler);
        system.emit({
            type: 'AFFECTION_CHANGE' as EventType,
            payload: {},
            timestamp: { day: 1, hour: 12, weekday: 0 },
            id: 'test_1',
        });

        expect(received).toBe(false);
    });

    it('should process queue and handle AFFECTION_CHANGE', async () => {
        const system = new EventSystem();
        const initialState = useGameStore.getInitialState();
        system.emit({
            type: 'AFFECTION_CHANGE',
            payload: { agentId: 'su_qingqian', change: 20 },
            timestamp: { day: 1, hour: 12, weekday: 0 },
            id: 'affection_1',
        });

        const state = await system.processQueue(initialState);
        expect(state.relationships.su_qingqian.affection).toBe(20);
        expect(initialState.relationships.su_qingqian.affection).toBe(0);
    });
});
