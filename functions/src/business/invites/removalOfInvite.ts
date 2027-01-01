import { type Changes, Database } from '../../services/database/index.js';

export const removalOfInvite = async (uid: string): Promise<Changes> => {
    const code = await Database.read<string>(`invites/byUid/${uid}`);

    return code ? { [`invites/byUid/${uid}`]: null, [`invites/byCode/${code}`]: null } : {};
};
