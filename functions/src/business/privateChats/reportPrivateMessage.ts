import type { Caller } from '../../domain/caller.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireUnbanned } from '../access.js';
import { type PrivateMessageInput, readPrivateMessage } from './readPrivateMessage.js';

/** Shows a copy of this one message to the admin, who can't read private chats otherwise, or takes it away again. */
export const reportPrivateMessage = async (caller: Caller | null, input: PrivateMessageInput & { isReported?: unknown }) => {
    const uid = await requireUnbanned(caller);
    const found = await readPrivateMessage(uid, input);
    if (!found) return;
    if (found.message.uid === uid) throw new Refusal('own-message');

    const report = input.isReported === false ? null : { chat: found.chatId, message: found.message };

    await Database.write({ [`privateReports/${found.id}`]: report });
};
