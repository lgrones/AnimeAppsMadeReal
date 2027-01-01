import type { Fairy } from './fairy';

/** Somebody to write to privately. */
export interface Partner {
    uid: string;
    name: string;
    /** The fairy they used last, null if that is not known. */
    fairy: Fairy | null;
}

/** One entry in the list of private chats, as one of the two people sees it. */
export interface PrivateChat {
    id: string;
    partner: Partner;
    last: { text: string; ts: number; isOwn: boolean } | null;
    /** When the chat began, if it began with an invitation. */
    since: number;
    unread: number;
    /** The other person has not answered the first message yet. */
    isWaiting: boolean;
    isBlocked: boolean;
    /** Sends no notifications. New messages still count as unread. */
    isMuted: boolean;
}

/** The chat of two people always has the same id. Keep in sync with functions/src/domain/privateChat.ts. */
const idFor = (a: string, b: string): string => [a, b].toSorted().join('_');

const newestFirst = (chats: PrivateChat[]): PrivateChat[] => chats.toSorted((a, b) => (b.last?.ts ?? b.since) - (a.last?.ts ?? a.since));

const countUnread = (chats: PrivateChat[]): number => chats.reduce((sum, chat) => sum + chat.unread, 0);

const preview = ({ last }: PrivateChat): string => {
    if (!last) return 'Say hello!';

    return last.isOwn ? `You: ${last.text}` : last.text;
};

/** Why nothing can be written right now, or null if it can. */
const lockReason = ({ partner, isWaiting, isBlocked }: PrivateChat): string | null => {
    if (isBlocked) return `You blocked ${partner.name}.`;
    if (isWaiting) return `Waiting for ${partner.name} to answer…`;

    return null;
};

export const PrivateChat = { idFor, newestFirst, countUnread, preview, lockReason };
