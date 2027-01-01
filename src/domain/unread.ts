import type { Message } from './message';

/** The public chat only loads this many messages at first, so nobody knows how many more there are. */
const MOST = 39;

/** How many messages of others came after the last one that was read. Ids are created in order of time. */
const count = (messages: Message[], readId: string | null, ownUid: string | null): number =>
    readId === null ? 0 : messages.filter(message => message.id > readId && message.uid !== ownUid).length;

const label = (unread: number): string => (unread > MOST ? `${MOST}+` : String(unread));

export const Unread = { count, label };
