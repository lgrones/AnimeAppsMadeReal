import type { Caller } from '../../domain/caller.js';
import { Invite } from '../../domain/invite.js';
import { Database } from '../../services/database/index.js';
import { requireName, requireRate, requireUnbanned } from '../access.js';

/** Everybody has one code, which can be used any number of times. A renewed code replaces the old one. */
export const createInvite = async (caller: Caller | null, input: { renew?: unknown }) => {
    const uid = await requireUnbanned(caller);

    await requireName(uid);

    const existing = await Database.read<string>(`invites/byUid/${uid}`);
    if (existing && input.renew !== true) return { code: existing };

    await requireRate(uid, 'invite');

    const code = Invite.createCode();

    await Database.write({
        ...(existing ? { [`invites/byCode/${existing}`]: null } : {}),
        [`invites/byCode/${code}`]: uid,
        [`invites/byUid/${uid}`]: code,
    });

    return { code };
};
