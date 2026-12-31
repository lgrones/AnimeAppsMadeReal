import { type DataSnapshot, limitToLast, onValue, orderByKey, query, ref } from 'firebase/database';
import type { Message } from '@domain/message';
import { db } from './client';
import { live } from './live';

const PAGE = 40;

export interface MessageFeed {
    /** Oldest first. null until the first answer from the server. */
    messages: Message[] | null;
    hasOlder: boolean;
}

/** Ids are created in order of time, so sorting by key sorts by age. */
export const toMessages = (snapshot: DataSnapshot): Message[] => {
    const messages: Message[] = [];

    snapshot.forEach(child => {
        messages.push({ ...child.val(), id: child.key });
    });

    return messages;
};

let limit = PAGE;

let restart = () => {};

export const messageFeed = live<MessageFeed>({ messages: null, hasOlder: false }, set => {
    const listen = () =>
        onValue(query(ref(db, 'messages'), orderByKey(), limitToLast(limit)), snapshot => {
            const messages = toMessages(snapshot);

            set({ messages, hasOlder: messages.length === limit });
        });

    let stop = listen();

    restart = () => {
        const stopPrevious = stop;

        stop = listen();
        stopPrevious();
    };

    return () => stop();
});

export const loadOlderMessages = () => {
    const { messages, hasOlder } = messageFeed.get();
    const isLoading = (messages?.length ?? 0) < limit;
    if (!hasOlder || isLoading) return;

    limit += PAGE;
    restart();
};
