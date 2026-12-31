import type { Caller } from '../../domain/caller.js';
import { Refusal } from '../../domain/refusal.js';
import { requireMember } from '../access.js';
import { type PrivateMessageInput, readPrivateMessage } from './readPrivateMessage.js';
import { removePrivateMessage } from './removePrivateMessage.js';

/** Deletes the caller's own message, for both people. */
export const deletePrivateMessage = async (caller: Caller | null, input: PrivateMessageInput) => {
    const uid = requireMember(caller);
    const found = await readPrivateMessage(uid, input);
    if (!found) return;
    if (found.message.uid !== uid) throw new Refusal('not-yours');

    await removePrivateMessage(found.chatId, found.id);
};
