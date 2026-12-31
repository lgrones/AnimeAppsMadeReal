const MIN_GAP_MS = 2_000;
const WINDOW_MS = 5 * 60_000;
const MAX_PER_WINDOW = 15;

export interface RateLimit {
    windowStart: number;
    count: number;
    last: number;
}

/** Counts one more message, or returns null if it comes too soon. */
const take = (limit: RateLimit | null, now: number): RateLimit | null => {
    const inWindow = limit !== null && now - limit.windowStart < WINDOW_MS;
    const current = inWindow ? limit : { windowStart: now, count: 0, last: limit?.last ?? 0 };
    if (now - current.last < MIN_GAP_MS || current.count >= MAX_PER_WINDOW) return null;

    return { ...current, count: current.count + 1, last: now };
};

export const RateLimit = { take };
