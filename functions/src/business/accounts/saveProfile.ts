import type { Caller } from '../../domain/caller.js';
import { Refusal } from '../../domain/refusal.js';
import { Text } from '../../domain/text.js';
import { Database } from '../../services/database/index.js';
import { requireRate, requireUnbanned } from '../access.js';
import { requireText } from '../input.js';
import { rename } from './rename.js';

export const saveProfile = async (caller: Caller | null, input: { name?: unknown }) => {
    const uid = await requireUnbanned(caller);
    const name = requireText(input.name);
    const problem = Text.checkName(name);
    if (problem) throw new Refusal(problem);

    await requireRate(uid, 'name');
    await Database.write({ [`profiles/${uid}`]: { name } });
    await rename(uid, name);
};
