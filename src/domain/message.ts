import type { Fairy } from './fairy';

// Keep in sync with functions/src/domain/text.ts.
const MAX_LENGTH = 500;

/** From this many left on, writers see how many that are. */
const COUNT_FROM = 41;

// Messages from before there were accounts were imported with this author.
const NO_ACCOUNT = 'before-2027';

export interface Message {
    id: string;
    uid: string;
    name: string;
    fairy: Fairy;
    text: string;
    ts: number;
    /** Missing if the text was never changed. */
    isEdited?: boolean;
}

/** Counts characters like the server does, so an emoji is one. */
const length = (text: string): number => [...text].length;

/** Whether somebody could get an answer from the author. */
const hasAccount = (message: Message): boolean => message.uid !== NO_ACCOUNT;

const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Short: the time if it was today, otherwise the day. */
const timeLabel = ({ ts }: { ts: number }, now = new Date()): string => {
    const sent = new Date(ts);

    return sent.toDateString() === now.toDateString() ? time.format(sent) : day.format(sent);
};

const fullTimeLabel = (message: Message): string => `${day.format(message.ts)}, ${time.format(message.ts)}`;

/** Chinese characters count too, because the names and words of the anime are written with them. */
const languageOf = ({ text }: { text: string }): 'ja' | undefined => (/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(text) ? 'ja' : undefined);

export const Message = { MAX_LENGTH, COUNT_FROM, length, hasAccount, timeLabel, fullTimeLabel, languageOf };
