import type { Fairy } from '@domain/fairy';
import { PrivateChat } from '@domain/privateChat';
import { deleteMessage, deletePrivateMessage, reportMessage, reportPrivateMessage, sendMessage, sendPrivateMessage } from './calls';
import { live } from '../live';
import { followMessages, type PagedFeed } from './messages';

/** A place to read and write messages: the public chat or a private one. */
export interface Room extends PagedFeed {
    id: string;
    isPrivate: boolean;
    send: (message: { text: string; fairy: Fairy }) => Promise<unknown>;
    deleteMessage: (id: string) => Promise<unknown>;
    reportMessage: (id: string) => Promise<unknown>;
}

export const publicRoom: Room = {
    ...followMessages('messages'),
    id: 'public',
    isPrivate: false,
    send: sendMessage,
    deleteMessage: id => deleteMessage({ id }),
    reportMessage: id => reportMessage({ id }),
};

const EMPTY: PagedFeed = { feed: live({ messages: [], hasOlder: false }, () => () => {}), loadOlder: () => {} };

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
        reportMessage: id => reportPrivateMessage({ chat, id }),
    };

    privateRooms.set(key, room);

    return room;
};
