import { createHash } from 'node:crypto';

/** Where a browser can be reached while the site is closed, as the browser itself describes it. */
export interface PushAddress {
    endpoint: string;
    p256dh: string;
    auth: string;
}

/** What its user wants to be told about. */
export interface Topics {
    private: boolean;
    public: boolean;
    /** The room for ideas and news. Missing on devices from before it existed. */
    ideas?: boolean;
    /** Messages that were reported. Only for admins. */
    reports: boolean;
}

export interface Device extends PushAddress, Topics {
    uid: string;
    ts: number;
}

const MAX_PER_USER = 10;

// The server sends requests to these addresses, so it must not accept just any. They belong to Google (two, newer Chromium uses the second), Mozilla, Apple and Microsoft.
const PUSH_SERVICES = /^(fcm\.googleapis\.com|jmt17\.google\.com|[\w-]+\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w-]+\.notify\.windows\.com)$/;

const isEndpoint = (value: unknown): value is string => {
    if (typeof value !== 'string' || value.length > 1_000 || !URL.canParse(value)) return false;

    const { protocol, host } = new URL(value);

    return protocol === 'https:' && PUSH_SERVICES.test(host);
};

/** Keys have a fixed length, 65 and 16 bytes. */
const isKey = (value: unknown, length: number): value is string => typeof value === 'string' && new RegExp(`^[\\w-]{${length}}=*$`).test(value);

/** Reads what `PushSubscription.toJSON()` returns in the browser, or null if it is something else. */
const parseAddress = (value: unknown): PushAddress | null => {
    const { endpoint, keys } = (value ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
    if (!isEndpoint(endpoint) || !isKey(keys?.p256dh, 87) || !isKey(keys?.auth, 22)) return null;

    return { endpoint, p256dh: keys.p256dh, auth: keys.auth };
};

/** The same browser always gets the same id. Keep in sync with src/services/firebase/notifications.ts of the website. */
const idFor = (endpoint: string): string => createHash('sha256').update(endpoint).digest('base64url');

/** The ids that have to go to make room for one more device, oldest first. */
const surplus = (devices: Record<string, Device>): string[] =>
    Object.entries(devices)
        .toSorted(([, a], [, b]) => b.ts - a.ts)
        .slice(MAX_PER_USER - 1)
        .map(([id]) => id);

export const Device = { parseAddress, idFor, surplus };
