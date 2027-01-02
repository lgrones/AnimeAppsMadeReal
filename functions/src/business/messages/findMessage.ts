import type { Message } from '../../domain/message.js';
import { PublicList } from '../../domain/publicList.js';
import { Database } from '../../services/database/index.js';

/** Finds a visible public message, no matter which room it is in. No two messages share an id. */
export const findMessage = async (id: string): Promise<{ list: PublicList; message: Message } | null> => {
    const found = await Promise.all(PublicList.ALL.map(async list => ({ list, message: await Database.read<Message>(`${list}/${id}`) })));

    for (const { list, message } of found) {
        if (message) return { list, message };
    }

    return null;
};
