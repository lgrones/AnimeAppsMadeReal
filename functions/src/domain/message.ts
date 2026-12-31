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
}
