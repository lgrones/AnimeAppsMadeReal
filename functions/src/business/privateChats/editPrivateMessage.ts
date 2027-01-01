import type { Caller } from '../../domain/caller.js';
import type { Message } from '../../domain/message.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireRate, requireUnbanned } from '../access.js';
import { prepareText } from '../messages/prepareMessage.js';
import { type PrivateMessageInput, readPrivateMessage } from './readPrivateMessage.js';

interface Preview {
    messageId: string;
    text: string;
}

/** Changes the text of the caller's own message, for both people. If it was reported, the admin has a copy of the old text. */
export const editPrivateMessage = async (caller: Caller | null, input: PrivateMessageInput & { text?: unknown }) => {
    const uid = await requireUnbanned(caller);
    const found = await readPrivateMessage(uid, input);
    if (!found) return;
    if (found.message.uid !== uid) throw new Refusal('not-yours');

    const { chatId, id } = found;
    const members = Object.keys((await Database.read<Record<string, true>>(`chats/${chatId}/members`)) ?? {});
    const other = members.find(member => member !== uid) ?? uid;

    // Otherwise somebody who was blocked could go on writing this way.
    const blocks = await Promise.all([Database.read(`blocks/${other}/${uid}`), Database.read(`blocks/${uid}/${other}`)]);
    if (blocks.some(Boolean)) throw new Refusal('blocked');

    const text = await prepareText(uid, input.text);

    await requireRate(uid, 'private');
    await Database.changeExisting<Message>(`chats/${chatId}/messages/${id}`, current => ({ ...current, text, isEdited: true }));

    await Promise.all(members.map(member =>
        Database.changeExisting<Preview>(`inbox/${member}/${chatId}/last`, last => (last.messageId === id ? { ...last, text } : last)),
    ));
};
