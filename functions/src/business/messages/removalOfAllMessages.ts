import { PublicList } from '../../domain/publicList.js';
import { type Changes, Database } from '../../services/database/index.js';

/** The changes that remove everything a user wrote in public, to be written together with the caller's own changes. */
export const removalOfAllMessages = async (uid: string): Promise<Changes> => {
    const removals = await Promise.all(
        [...PublicList.ALL, 'hidden'].map(async list => {
            const ids = await Database.idsWhere(list, 'uid', uid);

            return ids.flatMap(id => [[`${list}/${id}`, null], [`reports/${id}`, null]]);
        }),
    );

    return Object.fromEntries(removals.flat());
};
