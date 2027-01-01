const MINUTE = 60_000;

interface Rule {
    minGap: number;
    window: number;
    maxPerWindow: number;
}

const RULES = {
    public: { minGap: 2_000, window: 5 * MINUTE, maxPerWindow: 15 },
    private: { minGap: 500, window: 5 * MINUTE, maxPerWindow: 100 },
    /** Private chats with people one has not written to before. */
    newChat: { minGap: 0, window: 60 * MINUTE, maxPerWindow: 5 },
    /** Creating and accepting invitations. */
    invite: { minGap: 0, window: 60 * MINUTE, maxPerWindow: 30 },
    /** Changing the notification settings. */
    device: { minGap: 0, window: 60 * MINUTE, maxPerWindow: 60 },
} satisfies Record<string, Rule>;

export type RateLimitKind = keyof typeof RULES;

export interface RateLimit {
    windowStart: number;
    count: number;
    last: number;
}

/** Counts one more message, or returns null if it comes too soon. */
const take = (kind: RateLimitKind, limit: RateLimit | null, now: number): RateLimit | null => {
    const { minGap, window, maxPerWindow } = RULES[kind];
    const inWindow = limit !== null && now - limit.windowStart < window;
    const current = inWindow ? limit : { windowStart: now, count: 0, last: limit?.last ?? 0 };
    if (now - current.last < minGap || current.count >= maxPerWindow) return null;

    return { ...current, count: current.count + 1, last: now };
};

export const RateLimit = { take };
