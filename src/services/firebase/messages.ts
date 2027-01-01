import { type DataSnapshot, limitToLast, onValue, orderByKey, query, ref } from 'firebase/database';
import type { Message } from '@domain/message';
import { db } from './client';
import { type Live, live } from '../live';

const PAGE = 40;

export interface MessageFeed {
    /** Oldest first. null until the first answer from the server. */
    messages: Message[] | null;
    hasOlder: boolean;
    /** false while these are only the ones from the last visit, and newer ones may be on their way. */
    isCurrent: boolean;
}

/** Ids are created in order of time, so sorting by key sorts by age. */
export const toMessages = (snapshot: DataSnapshot): Message[] => {
    const messages: Message[] = [];

    snapshot.forEach(child => {
        messages.push({ ...child.val(), id: child.key });
    });

    return messages;
};

export interface PagedFeed {
    feed: Live<MessageFeed>;
    /** Done once they have arrived. */
    loadOlder: () => Promise<void>;
}

/** Follows the newest messages stored under `path`, and more of them on request. */
export const followMessages = (path: string): PagedFeed => {
    let limit = PAGE;

    let restart = async () => {};

    const feed = live<MessageFeed>({ messages: null, hasOlder: false, isCurrent: false }, set => {
        const listen = (onAnswer = () => {}) =>
            onValue(query(ref(db, path), orderByKey(), limitToLast(limit)), snapshot => {
                const messages = toMessages(snapshot);

                set({ messages, hasOlder: messages.length === limit, isCurrent: true });
                onAnswer();
            });

        let stop = listen();

        restart = () =>
            new Promise(resolve => {
                const stopPrevious = stop;

                stop = listen(resolve);
                stopPrevious();
            });

        return () => {
            stop();
            set({ ...feed.get(), isCurrent: false });
        };
    });

    const loadOlder = async () => {
        const { messages, hasOlder } = feed.get();
        const isLoading = (messages?.length ?? 0) < limit;
        if (!hasOlder || isLoading) return;

        limit += PAGE;
        await restart();
    };

    return { feed, loadOlder };
};
