const SECOND = 1_000;
const MINUTE = 60 * SECOND;

interface Rule {
    minGap: number;
    window: number;
    maxPerWindow: number;
    /**
     * So many can follow each other quickly, and then only one every so often. A pause fills that up again. Talking stays
     * easy this way, but not hitting a key and Enter over and over.
     */
    burst?: { size: number; every: number };
}

const RULES: Record<'public' | 'private' | 'newChat' | 'invite' | 'device' | 'name', Rule> = {
    public: { minGap: 2 * SECOND, window: 5 * MINUTE, maxPerWindow: 15, burst: { size: 3, every: 8 * SECOND } },
    private: { minGap: SECOND, window: 5 * MINUTE, maxPerWindow: 100, burst: { size: 5, every: 3 * SECOND } },
    /** Private chats with people one has not written to before. */
    newChat: { minGap: 0, window: 60 * MINUTE, maxPerWindow: 5 },
    /** Creating and accepting invitations. */
    invite: { minGap: 0, window: 60 * MINUTE, maxPerWindow: 30 },
    /** Changing the notification settings. */
    device: { minGap: 0, window: 60 * MINUTE, maxPerWindow: 60 },
    /** Changing the name, which also changes every message. */
    name: { minGap: 0, window: 60 * MINUTE, maxPerWindow: 10 },
};

export type RateLimitKind = keyof typeof RULES;

export interface RateLimit {
    windowStart: number;
    count: number;
    last: number;
    /** When the next burst is possible in full length again. Missing in kinds without bursts. */
    restedAt?: number;
}

const currentOf = ({ window }: Rule, limit: RateLimit | null, now: number): RateLimit =>
    limit !== null && now - limit.windowStart < window ? limit : { ...limit, windowStart: now, count: 0, last: limit?.last ?? 0 };

/** How many milliseconds are left until the next one is allowed. */
const waitFor = (kind: RateLimitKind, limit: RateLimit | null, now: number): number => {
    const rule = RULES[kind];
    const { windowStart, count, last, restedAt = 0 } = currentOf(rule, limit, now);

    const waits = [
        last + rule.minGap - now,
        count >= rule.maxPerWindow ? windowStart + rule.window - now : 0,
        rule.burst ? restedAt - (rule.burst.size - 1) * rule.burst.every - now : 0,
    ];

    return Math.max(0, ...waits);
};

/** Counts one more message, or returns null if it comes too soon. */
const take = (kind: RateLimitKind, limit: RateLimit | null, now: number): RateLimit | null => {
    if (waitFor(kind, limit, now) > 0) return null;

    const rule = RULES[kind];
    const current = currentOf(rule, limit, now);

    return {
        ...current,
        count: current.count + 1,
        last: now,
        ...(rule.burst ? { restedAt: Math.max(now, current.restedAt ?? 0) + rule.burst.every } : {}),
    };
};

export const RateLimit = { take, waitFor };
