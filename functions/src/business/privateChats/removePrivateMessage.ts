import type { Message } from '../../domain/message.js';
import { Database } from '../../services/database/index.js';

/** Removes a message everywhere: from the chat, from the reports and from the preview in both chat lists. */
export const removePrivateMessage = async (chatId: string, id: string) => {
    await Database.write({ [`chats/${chatId}/messages/${id}`]: null, [`privateReports/${id}`]: null });

    const [members, last] = await Promise.all([
        Database.read<Record<string, true>>(`chats/${chatId}/members`),
        Database.readLast<Message>(`chats/${chatId}/messages`),
    ]);

    const previewFor = (uid: string) => last && { messageId: last.id, text: last.text, ts: last.ts, isOwn: last.uid === uid };

    await Database.write(Object.fromEntries(Object.keys(members ?? {}).map(uid => [`inbox/${uid}/${chatId}/last`, previewFor(uid)])));
};
