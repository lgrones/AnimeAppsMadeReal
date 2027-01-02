import type { Fairy } from '@domain/fairy';
import { PrivateChat } from '@domain/privateChat';
import { deleteMessage, deletePrivateMessage, editMessage, editPrivateMessage, reportMessage, reportPrivateMessage, sendMessage, sendPrivateMessage } from './calls';
import { live } from '../live';
import { followMessages, type PagedFeed } from './messages';

/** A place to read and write messages: one of the public rooms or a private chat. */
export interface Room extends PagedFeed {
    id: string;
    isPrivate: boolean;
    send: (message: { text: string; fairy: Fairy }) => Promise<unknown>;
    deleteMessage: (id: string) => Promise<unknown>;
    editMessage: (id: string, text: string) => Promise<unknown>;
    /** Reports a message, or takes the report back. */
    reportMessage: (id: string, isReported: boolean) => Promise<unknown>;
}

/** What everybody can read. The functions find a message in any of these rooms by its id. */
const roomForAll = (id: 'public' | 'ideas', path: string): Room => ({
    ...followMessages(path),
    id,
    isPrivate: false,
    send: message => sendMessage({ room: id, ...message }),
    deleteMessage: messageId => deleteMessage({ id: messageId }),
    editMessage: (messageId, text) => editMessage({ id: messageId, text }),
    reportMessage: (messageId, isReported) => reportMessage({ id: messageId, isReported }),
});

export const publicRoom = roomForAll('public', 'messages');

/** For ideas, and for news about the messenger. */
export const ideasRoom = roomForAll('ideas', 'ideas');

const EMPTY: PagedFeed = { feed: live({ messages: [], hasOlder: false, isCurrent: true }, () => () => {}), loadOlder: async () => {} };

const privateRooms = new Map<string, Room>();

/** Before the first message there is no chat yet that the database would let us read, so `exists` has to be known. */
export const privateRoom = (ownUid: string, partnerUid: string, exists: boolean): Room => {
    const chat = PrivateChat.idFor(ownUid, partnerUid);
    const key = `${chat} ${exists}`;

    const room = privateRooms.get(key) ?? {
        ...(exists ? followMessages(`chats/${chat}/messages`) : EMPTY),
        id: chat,
        isPrivate: true,
        send: message => sendPrivateMessage({ to: partnerUid, ...message }),
        deleteMessage: id => deletePrivateMessage({ chat, id }),
        editMessage: (id, text) => editPrivateMessage({ chat, id, text }),
        reportMessage: (id, isReported) => reportPrivateMessage({ chat, id, isReported }),
    };

    privateRooms.set(key, room);

    return room;
};
