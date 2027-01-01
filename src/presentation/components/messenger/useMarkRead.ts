import { useEffect } from 'react';
import type { PrivateChat } from '@domain/privateChat';
import { Errors } from '@services/errors';
import { Chat, Notifications } from '@services/firebase';

/** Marks the open private chat as read, as soon as the page is really in sight. */
export const useMarkRead = (ownUid: string | null, chat: PrivateChat | null) => {
    const chatId = chat?.id;
    const hasUnread = chat !== null && chat.unread > 0;

    useEffect(() => {
        if (!ownUid || !chatId || !hasUnread) return;

        const mark = () => {
            if (document.visibilityState !== 'visible') return;

            Chat.markRead(ownUid, chatId).catch((error: unknown) => Errors.note('Could not mark a chat as read', error));
            void Notifications.clear(chatId);
        };

        mark();
        document.addEventListener('visibilitychange', mark);

        return () => document.removeEventListener('visibilitychange', mark);
    }, [ownUid, chatId, hasUnread]);
};
