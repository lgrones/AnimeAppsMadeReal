import { PublicList } from '../../domain/publicList.js';
import { Database } from '../../services/database/index.js';

/** So many changes at once, to neither take forever nor overwhelm the database. */
const AT_ONCE = 50;

interface Named {
    name: string;
}

const pathsOf = async (uid: string): Promise<string[]> => {
    const inbox = Object.entries((await Database.read<Record<string, { uid: string }>>(`inbox/${uid}`)) ?? {});

    const lists = [...PublicList.ALL, 'hidden', ...inbox.map(([chatId]) => `chats/${chatId}/messages`)];

    const messages = await Promise.all(lists.map(async list => (await Database.idsWhere(list, 'uid', uid)).map(id => `${list}/${id}`)));

    return [...inbox.map(([chatId, { uid: other }]) => `inbox/${other}/${chatId}`), ...messages.flat()];
};

/** Changes the name everywhere it is stored: on all messages, and in the lists of the people with a private chat. */
export const rename = async (uid: string, name: string) => {
    const paths = await pathsOf(uid);

    for (let start = 0; start < paths.length; start += AT_ONCE) {
        // What is deleted in the meantime must stay deleted.
        await Promise.all(paths.slice(start, start + AT_ONCE).map(path => Database.changeExisting<Named>(path, current => ({ ...current, name }))));
    }
};
