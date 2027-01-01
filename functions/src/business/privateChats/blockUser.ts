import type { Caller } from '../../domain/caller.js';
import { PrivateChat } from '../../domain/privateChat.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireMember } from '../access.js';
import { requireId } from '../input.js';

/** Stops or allows private messages between the caller and somebody they have a chat with. */
export const blockUser = async (caller: Caller | null, input: { uid?: unknown; isBlocked?: unknown }) => {
    const uid = requireMember(caller);
    const other = requireId(input.uid);
    const chatId = PrivateChat.idFor(uid, other);
    if (!(await Database.read(`inbox/${uid}/${chatId}`))) throw new Refusal('bad-request');

    const value = input.isBlocked === true ? true : null;

    await Database.write({ [`blocks/${uid}/${other}`]: value, [`inbox/${uid}/${chatId}/isBlocked`]: value });
};
