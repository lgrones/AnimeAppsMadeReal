import type { Message } from '../../domain/message.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireId } from '../input.js';

export interface PrivateMessageInput {
    chat?: unknown;
    id?: unknown;
}

/** Finds a private message for one of the two people in the chat. null if it is gone already. */
export const readPrivateMessage = async (uid: string, input: PrivateMessageInput) => {
    const chatId = requireId(input.chat);
    const id = requireId(input.id);
    if ((await Database.read(`chats/${chatId}/members/${uid}`)) !== true) throw new Refusal('bad-request');

    const message = await Database.read<Message>(`chats/${chatId}/messages/${id}`);

    return message && { chatId, id, message };
};
