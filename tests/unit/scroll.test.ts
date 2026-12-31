import { describe, expect, test } from 'vitest';
import type { Message } from '@domain/message';
import { Scroll, type Track } from '@domain/scroll';

const message = (index: number): Message => ({ id: `m${index}`, text: '', uid: 'u', name: 'Fuu', fairy: 'inugami', ts: 0 });

/** Ten messages, alternately 30 and 50 thick. Three to four of them are in sight. */
const track: Track = {
    messages: Array.from({ length: 10 }, (_, index) => message(index)),
    thicknessOf: ({ id }) => (Number(id.slice(1)) % 2 === 0 ? 30 : 50),
    space: 130,
};

const newest = { endId: 'm9', offset: 0 };

describe('scrolling by hand', () => {
    test('follows the finger, also between two messages', () => {
        expect(Scroll.move(track, newest, 20)).toEqual({ endId: 'm9', offset: 20 });
        expect(Scroll.move(track, newest, 60)).toEqual({ endId: 'm8', offset: 10 });
    });

    test('many small movements lead to the same place as a large one, and back', () => {
        let position = newest;

        for (let step = 0; step < 50; step += 1) position = Scroll.move(track, position, 3);

        expect(position).toEqual(Scroll.move(track, newest, 150));

        for (let step = 0; step < 50; step += 1) position = Scroll.move(track, position, -3);

        expect(position).toEqual(newest);
    });

    test('stops at the newest message, and once the oldest one is in sight', () => {
        expect(Scroll.move(track, newest, -500)).toEqual(newest);
        expect(Scroll.move(track, newest, 5000)).toEqual({ endId: 'm2', offset: 0 });
        expect(Scroll.step(track, 'm2', 1)).toBe('m2');
        expect(Scroll.step(track, 'm9', -1)).toBe('m9');
    });

    test('a short chat does not scroll', () => {
        const short = { ...track, messages: track.messages.slice(0, 3) };

        expect(Scroll.move(short, { endId: 'm2', offset: 0 }, 100)).toEqual({ endId: 'm2', offset: 0 });
    });

    test('snaps to the nearest message', () => {
        expect(Scroll.snap(track, { endId: 'm9', offset: 24 })).toEqual(newest);
        expect(Scroll.snap(track, { endId: 'm9', offset: 26 })).toEqual({ endId: 'm8', offset: 0 });
    });

    test('knows the distance between two positions in both directions', () => {
        const older = Scroll.move(track, newest, 95);

        expect(Scroll.distance(track, newest, older)).toBe(95);
        expect(Scroll.distance(track, older, newest)).toBe(-95);
    });
});
