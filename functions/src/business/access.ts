import type { Caller } from '../domain/caller.js';
import { RateLimit, type RateLimitKind } from '../domain/rateLimit.js';
import { Refusal } from '../domain/refusal.js';
import { Database } from '../services/database/index.js';

export const isAdmin = async (uid: string) => (await Database.read(`admins/${uid}`)) === true;

export const requireMember = (caller: Caller | null): string => {
    if (!caller || caller.isGuest) throw new Refusal('login-required');

    return caller.uid;
};

export const requireUnbanned = async (caller: Caller | null): Promise<string> => {
    const uid = requireMember(caller);
    if (await Database.read(`bans/${uid}`)) throw new Refusal('banned');

    return uid;
};

export const requireAdmin = async (caller: Caller | null): Promise<string> => {
    const uid = requireMember(caller);
    if (!(await isAdmin(uid))) throw new Refusal('admin-only');

    return uid;
};

export const requireName = async (uid: string): Promise<string> => {
    const name = await Database.read<string>(`profiles/${uid}/name`);
    if (!name) throw new Refusal('name-required');

    return name;
};

/** Counts one more action towards a limit. Comes after all other checks, so refused actions don't count. */
export const requireRate = async (uid: string, kind: RateLimitKind) => {
    const allowed = await Database.change<RateLimit>(`limits/${uid}/${kind}`, limit => RateLimit.take(kind, limit, Date.now()));
    if (allowed) return;
    if (kind === 'newChat') throw new Refusal('too-many-chats');

    const wait = RateLimit.waitFor(kind, await Database.read<RateLimit>(`limits/${uid}/${kind}`), Date.now());

    throw new Refusal('too-fast', Math.max(1, Math.ceil(wait / 1_000)));
};
