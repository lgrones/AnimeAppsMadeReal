import { Invite } from '../../domain/invite.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';

export const findInviter = async (code: unknown): Promise<{ uid: string; name: string }> => {
    if (!Invite.isCode(code)) throw new Refusal('invite-gone');

    const uid = await Database.read<string>(`invites/byCode/${code}`);
    if (!uid) throw new Refusal('invite-gone');

    const [current, name] = await Promise.all([
        Database.read<string>(`invites/byUid/${uid}`),
        Database.read<string>(`profiles/${uid}/name`),
    ]);

    // Two codes created at the same moment leave one behind that nobody can renew.
    if (current !== code || !name) throw new Refusal('invite-gone');

    return { uid, name };
};
