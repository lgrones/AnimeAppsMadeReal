import type { Caller } from '../../domain/caller.js';
import { PrivateChat } from '../../domain/privateChat.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireName, requireRate, requireUnbanned } from '../access.js';
import { findInviter } from './findInviter.js';

/** Opens a chat in which both can write right away: one of them sent the invitation, the other one accepted it. */
export const acceptInvite = async (caller: Caller | null, input: { code?: unknown }) => {
    const uid = await requireUnbanned(caller);
    const [name, inviter] = await Promise.all([requireName(uid), findInviter(input.code)]);
    if (inviter.uid === uid) throw new Refusal('bad-request');

    const chatId = PrivateChat.idFor(uid, inviter.uid);

    const [isBlocked, hasBlocked, opener] = await Promise.all([
        Database.read(`blocks/${inviter.uid}/${uid}`),
        Database.read(`blocks/${uid}/${inviter.uid}`),
        Database.read<string>(`chats/${chatId}/openedBy`),
    ]);

    if (isBlocked || hasBlocked) throw new Refusal('blocked');

    await requireRate(uid, 'invite');

    await Database.write({
        [`chats/${chatId}/members`]: { [uid]: true, [inviter.uid]: true },
        [`chats/${chatId}/openedBy`]: opener ?? inviter.uid,
        [`chats/${chatId}/isAnswered`]: true,

        [`inbox/${uid}/${chatId}/uid`]: inviter.uid,
        [`inbox/${uid}/${chatId}/name`]: inviter.name,
        [`inbox/${uid}/${chatId}/isWaiting`]: null,

        [`inbox/${inviter.uid}/${chatId}/uid`]: uid,
        [`inbox/${inviter.uid}/${chatId}/name`]: name,
        [`inbox/${inviter.uid}/${chatId}/isWaiting`]: null,

        // A new chat goes to the top of both lists, and the inviter gets to know about it.
        ...(opener
            ? {}
            : {
                  [`inbox/${uid}/${chatId}/since`]: Database.now,
                  [`inbox/${inviter.uid}/${chatId}/since`]: Database.now,
                  [`inbox/${inviter.uid}/${chatId}/unread`]: Database.oneMore,
              }),
    });

    return inviter;
};
