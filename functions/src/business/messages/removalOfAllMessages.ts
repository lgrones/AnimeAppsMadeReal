import { type Changes, Database } from '../../services/database/index.js';

/** The changes that remove everything a user wrote in public, to be written together with the caller's own changes. */
export const removalOfAllMessages = async (uid: string): Promise<Changes> => {
    const [visible, hidden] = await Promise.all([
        Database.idsWhere('messages', 'uid', uid),
        Database.idsWhere('hidden', 'uid', uid),
    ]);

    return Object.fromEntries([
        ...visible.map(id => [`messages/${id}`, null]),
        ...hidden.map(id => [`hidden/${id}`, null]),
        ...[...visible, ...hidden].map(id => [`reports/${id}`, null]),
    ]);
};
