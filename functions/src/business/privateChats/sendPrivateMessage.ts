import type { Caller } from '../../domain/caller.js';
import { PrivateChat } from '../../domain/privateChat.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireRate } from '../access.js';
import { requireId } from '../input.js';
import { type MessageInput, prepareMessage } from '../messages/prepareMessage.js';

/** Writes to one person. The first message to somebody opens the chat, and they have to answer before a second one. */
export const sendPrivateMessage = async (caller: Caller | null, input: MessageInput & { to?: unknown }) => {
    const to = requireId(input.to);
    if (to === caller?.uid) throw new Refusal('bad-request');

    const message = await prepareMessage(caller, input);
    const { uid } = message;
    const chatId = PrivateChat.idFor(uid, to);

    const [recipient, isBanned, isBlocked, hasBlocked, opener, isAnswered, lastMessage] = await Promise.all([
        Database.read<string>(`profiles/${to}/name`),
        Database.read(`bans/${to}`),
        Database.read(`blocks/${to}/${uid}`),
        Database.read(`blocks/${uid}/${to}`),
        Database.read<string>(`chats/${chatId}/openedBy`),
        Database.read<boolean>(`chats/${chatId}/isAnswered`),
        Database.read<string>(`inbox/${to}/${chatId}/last/messageId`),
    ]);

    if (!recipient || isBanned) throw new Refusal('unknown-user');
    if (isBlocked || hasBlocked) throw new Refusal('blocked');
    if (!PrivateChat.mayWrite({ opener, isAnswered }, uid)) throw new Refusal('not-answered');

    await requireRate(uid, 'private');
    if (!opener) await requireRate(uid, 'newChat');

    // Two people can open the same chat at the same moment. Then the second message is the answer.
    const openedBy = await Database.change<string>(`chats/${chatId}/openedBy`, existing => existing ?? uid);
    const isAnswer = openedBy !== uid;
    const isWaiting = !isAnswer && !isAnswered;

    const id = Database.newId();
    const preview = { messageId: id, text: message.text, ts: Database.now };

    await Database.write({
        [`chats/${chatId}/members`]: { [uid]: true, [to]: true },
        [`chats/${chatId}/messages/${id}`]: { ...message, ts: Database.now },
        ...(isAnswer ? { [`chats/${chatId}/isAnswered`]: true } : {}),

        [`inbox/${uid}/${chatId}/uid`]: to,
        [`inbox/${uid}/${chatId}/name`]: recipient,
        [`inbox/${uid}/${chatId}/last`]: { ...preview, isOwn: true },
        [`inbox/${uid}/${chatId}/unread`]: 0,
        [`inbox/${uid}/${chatId}/isWaiting`]: isWaiting || null,

        [`inbox/${to}/${chatId}/uid`]: uid,
        [`inbox/${to}/${chatId}/name`]: message.name,
        [`inbox/${to}/${chatId}/fairy`]: message.fairy,
        [`inbox/${to}/${chatId}/last`]: { ...preview, isOwn: false },
        // A chat from an invitation counts as unread while it is empty. The first message takes the place of that.
        [`inbox/${to}/${chatId}/unread`]: lastMessage ? Database.oneMore : 1,
        [`inbox/${to}/${chatId}/isWaiting`]: null,
    });

    return { id };
};
