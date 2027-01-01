import type { Caller } from '../../domain/caller.js';
import type { Message } from '../../domain/message.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireMember } from '../access.js';
import { requireId } from '../input.js';

/** Deletes the caller's own message. Admins use moderation/removeMessage. */
export const deleteMessage = async (caller: Caller | null, input: { id?: unknown }) => {
    const uid = requireMember(caller);
    const id = requireId(input.id);
    const message = await Database.read<Message>(`messages/${id}`);
    if (!message) return;
    if (message.uid !== uid) throw new Refusal('not-yours');

    await Database.write({ [`messages/${id}`]: null, [`reports/${id}`]: null });
};
