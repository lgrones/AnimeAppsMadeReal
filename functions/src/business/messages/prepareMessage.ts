import type { Caller } from '../../domain/caller.js';
import { Fairy, type Message } from '../../domain/message.js';
import { Refusal } from '../../domain/refusal.js';
import { Text } from '../../domain/text.js';
import { Database } from '../../services/database/index.js';
import { isAdmin, requireName, requireUnbanned } from '../access.js';
import { requireLines } from '../input.js';

export interface MessageInput {
    text?: unknown;
    fairy?: unknown;
}

/** Checks what has to be true for any text in a chat, new or changed. Returns it the way it gets stored. */
export const prepareText = async (uid: string, input: unknown): Promise<string> => {
    const text = requireLines(input);
    const problem = Text.checkMessage(text);
    if (problem) throw new Refusal(problem);
    if ((await Database.read<boolean>('settings/paused')) && !(await isAdmin(uid))) throw new Refusal('paused');

    return text;
};

/** Checks what has to be true for any message, public or private, except for the rate. Returns what gets stored, except for the time. */
export const prepareMessage = async (caller: Caller | null, input: MessageInput): Promise<Omit<Message, 'ts'>> => {
    const uid = await requireUnbanned(caller);
    if (!Fairy.isFairy(input.fairy)) throw new Refusal('bad-request');

    const text = await prepareText(uid, input.text);
    const name = await requireName(uid);

    return { uid, name, fairy: input.fairy, text };
};
