import type { Caller } from '../../domain/caller.js';
import { Fairy } from '../../domain/message.js';
import { RateLimit } from '../../domain/rateLimit.js';
import { Refusal } from '../../domain/refusal.js';
import { Text } from '../../domain/text.js';
import { Database } from '../../services/database/index.js';
import { isAdmin, requireUnbanned } from '../access.js';
import { requireText } from '../input.js';

export const sendMessage = async (caller: Caller | null, input: { text?: unknown; fairy?: unknown }) => {
    const uid = await requireUnbanned(caller);
    if (!Fairy.isFairy(input.fairy)) throw new Refusal('bad-request');

    const text = requireText(input.text);
    const problem = Text.checkMessage(text);
    if (problem) throw new Refusal(problem);

    const [name, paused] = await Promise.all([
        Database.read<string>(`profiles/${uid}/name`),
        Database.read<boolean>('settings/paused'),
    ]);

    if (!name) throw new Refusal('name-required');
    if (paused && !(await isAdmin(uid))) throw new Refusal('paused');

    const allowed = await Database.change<RateLimit>(`limits/${uid}`, limit => RateLimit.take(limit, Date.now()));
    if (!allowed) throw new Refusal('too-fast');

    return { id: await Database.add('messages', { uid, name, fairy: input.fairy, text, ts: Database.now }) };
};
