import { describe, expect, test } from 'vitest';
import { Fairy } from '@domain/fairy';
import type { Message } from '@domain/message';
import { Refusal } from '@domain/refusal';
import { Scene } from '@domain/scene';
import { Unread } from '@domain/unread';

const message = (id: string, uid: string): Message => ({ id, uid, name: 'Fuu', fairy: 'inugami', text: 'hi', ts: 0 });

describe('unread public messages', () => {
    const messages = [message('a', 'fuu'), message('b', 'togo'), message('c', 'fuu'), message('d', 'togo')];

    test('are those of others after the last one that was read', () => {
        expect(Unread.count(messages, 'a', 'fuu')).toBe(2);
        expect(Unread.count(messages, 'b', null)).toBe(2);
        expect(Unread.count(messages, 'd', 'fuu')).toBe(0);
    });

    test('are none on the first visit', () => expect(Unread.count(messages, null, 'fuu')).toBe(0));

    test('have no exact number if there may be more', () => {
        expect(Unread.label(39)).toBe('39');
        expect(Unread.label(40)).toBe('39+');
    });
});

test('tells an expected "no" from a failure', () => {
    expect(Refusal.isRefusal(Object.assign(new Error('banned'), { details: { reason: 'banned' } }))).toBe(true);
    expect(Refusal.isRefusal(new Error('internal'))).toBe(false);
    expect(Refusal.isRefusal(null)).toBe(false);
});

test('says how long to wait', () => {
    const refusal = (seconds: number) => Object.assign(new Error('too-fast'), { details: { reason: 'too-fast', seconds } });

    expect(Refusal.explain(refusal(1))).toContain('wait 1 second.');
    expect(Refusal.explain(refusal(8))).toContain('wait 8 seconds.');
    expect(Refusal.explain(refusal(150))).toContain('wait 3 minutes.');
});

test.each([[568, 216], [667, 269], [844, 284], [932, 324]])('a scene of %i × %i has all fairies beside the arcs', (width, height) => {
    const layout = Scene.layout(width, height);
    const radius = Scene.FAIRY_RADIUS * layout.fairyScale;

    expect(layout.isWide).toBe(true);

    for (const place of Fairy.ALL.keys()) {
        const { x, y } = Scene.placeCenter(place, layout);

        expect(Math.hypot(x, y)).toBeGreaterThan(layout.maxRadius + radius * Scene.SPEAKER_SCALE);
        expect(x + radius).toBeLessThan(layout.width);
        expect(y - radius * Scene.SPEAKER_SCALE).toBeGreaterThan(0);
        expect(y + radius * 1.4).toBeLessThan(layout.height);
    }
});

test('larger text on the phone also makes messages larger', () => {
    expect(Scene.layout(390, 700, 1.4).text.scale).toBeGreaterThan(Scene.layout(390, 700).text.scale);
});
