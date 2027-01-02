import type { Caller } from '../../domain/caller.js';
import { PublicList } from '../../domain/publicList.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireRate } from '../access.js';
import { type MessageInput, prepareMessage } from './prepareMessage.js';

export const sendMessage = async (caller: Caller | null, input: MessageInput & { room?: unknown }) => {
    const list = PublicList.ofRoom(input.room);
    if (!list) throw new Refusal('bad-request');

    const message = await prepareMessage(caller, input);

    await requireRate(message.uid, 'public');

    return { id: await Database.add(list, { ...message, ts: Database.now }) };
};
