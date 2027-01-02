import type { Caller } from '../../domain/caller.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireMember } from '../access.js';
import { requireId } from '../input.js';
import { findMessage } from './findMessage.js';

/** Deletes the caller's own message. Admins use moderation/removeMessage. */
export const deleteMessage = async (caller: Caller | null, input: { id?: unknown }) => {
    const uid = requireMember(caller);
    const id = requireId(input.id);
    const found = await findMessage(id);
    if (!found) return;
    if (found.message.uid !== uid) throw new Refusal('not-yours');

    await Database.write({ [`${found.list}/${id}`]: null, [`reports/${id}`]: null });
};
