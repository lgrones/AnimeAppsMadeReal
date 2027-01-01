const FAIRIES = ['inugami', 'aobozu', 'kodama', 'gyuki', 'yoshiteru'] as const;

export type Fairy = (typeof FAIRIES)[number];

const isFairy = (value: unknown): value is Fairy => FAIRIES.includes(value as Fairy);

export const Fairy = { isFairy };

export interface Message {
    uid: string;
    name: string;
    fairy: Fairy;
    text: string;
    ts: number;
    /** Missing if the text was never changed. */
    isEdited?: boolean;
}

const MINUTE = 60_000;

/** The author of all messages from before there were accounts. Keep in sync with src/domain/message.ts of the website. */
const NO_ACCOUNT = 'before-2027';

/** Whether it was written just now. Imported messages and those the admin brought back are older. */
const isRecent = (message: Message, now: number): boolean => now - message.ts < 5 * MINUTE;

export const Message = { NO_ACCOUNT, isRecent };
