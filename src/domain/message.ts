import type { Fairy } from './fairy';

// Keep in sync with functions/src/domain/text.ts.
const MAX_LENGTH = 160;

// Messages from before there were accounts were imported with this author.
const NO_ACCOUNT = 'before-2027';

export interface Message {
    id: string;
    uid: string;
    name: string;
    fairy: Fairy;
    text: string;
    ts: number;
}

/** Counts characters like the server does, so an emoji is one. */
const length = (text: string): number => [...text].length;

/** Whether somebody could get an answer from the author. */
const hasAccount = (message: Message): boolean => message.uid !== NO_ACCOUNT;

const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const timeLabel = (message: Message, now = new Date()): string => {
    const sent = new Date(message.ts);

    return sent.toDateString() === now.toDateString() ? time.format(sent) : day.format(sent);
};

const fullTimeLabel = (message: Message): string => `${day.format(message.ts)}, ${time.format(message.ts)}`;

export const Message = { MAX_LENGTH, length, hasAccount, timeLabel, fullTimeLabel };
