import type { Caller } from '../domain/caller.js';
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
