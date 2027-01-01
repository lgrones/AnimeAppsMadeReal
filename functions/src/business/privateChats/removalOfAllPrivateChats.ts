import { type Changes, Database } from '../../services/database/index.js';

/** The changes that remove all private chats of a user, for both people in them. */
export const removalOfAllPrivateChats = async (uid: string): Promise<Changes> => {
    const inbox = (await Database.read<Record<string, { uid: string }>>(`inbox/${uid}`)) ?? {};

    const changes = await Promise.all(
        Object.entries(inbox).map(async ([chatId, { uid: other }]) => {
            const reports = await Database.idsWhere('privateReports', 'chat', chatId);

            return [
                [`chats/${chatId}`, null],
                [`inbox/${other}/${chatId}`, null],
                [`blocks/${other}/${uid}`, null],
                ...reports.map(id => [`privateReports/${id}`, null]),
            ];
        }),
    );

    return Object.fromEntries([...changes.flat(), [`inbox/${uid}`, null], [`blocks/${uid}`, null]]);
};
