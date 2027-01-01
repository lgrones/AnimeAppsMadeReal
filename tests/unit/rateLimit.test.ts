import { expect, test } from 'vitest';
import { RateLimit, type RateLimitKind } from '../../functions/src/domain/rateLimit';

const START = 1_000_000;

/** Tries to send every `every` seconds and returns when each message got through, in seconds. */
const sendEvery = (kind: RateLimitKind, every: number, tries: number): number[] => {
    const times: number[] = [];
    let limit: RateLimit | null = null;

    for (let attempt = 0; attempt < tries; attempt += 1) {
        const now = START + attempt * every * 1_000;
        const next: RateLimit | null = RateLimit.take(kind, limit, now);
        if (!next) continue;

        limit = next;
        times.push((now - START) / 1_000);
    }

    return times;
};

test('hitting a key and Enter over and over is stopped after a few messages', () => {
    expect(sendEvery('public', 0.5, 60)).toEqual([0, 2, 4, 8, 16, 24]);
    expect(sendEvery('private', 0.5, 40)).toEqual([0, 1, 2, 3, 4, 5, 6, 9, 12, 15, 18]);
});

test('talking at a normal pace never has to wait', () => {
    expect(sendEvery('private', 4, 60)).toHaveLength(60);
    expect(sendEvery('public', 10, 15)).toHaveLength(15);
});

test('tells how long to wait', () => {
    const first = RateLimit.take('public', null, 10_000);

    expect(RateLimit.waitFor('public', first, 10_500)).toBe(1_500);
    expect(RateLimit.waitFor('public', first, 12_000)).toBe(0);
    expect(RateLimit.waitFor('name', { windowStart: 0, count: 10, last: 0 }, 60_000)).toBe(59 * 60_000);
});
