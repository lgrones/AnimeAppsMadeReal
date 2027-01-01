import type { Caller } from '../../domain/caller.js';
import { Database } from '../../services/database/index.js';
import { requireRate } from '../access.js';
import { type MessageInput, prepareMessage } from './prepareMessage.js';

export const sendMessage = async (caller: Caller | null, input: MessageInput) => {
    const message = await prepareMessage(caller, input);

    await requireRate(message.uid, 'public');

    return { id: await Database.add('messages', { ...message, ts: Database.now }) };
};
