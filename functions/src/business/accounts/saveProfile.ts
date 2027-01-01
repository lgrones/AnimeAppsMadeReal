import type { Caller } from '../../domain/caller.js';
import { Name } from '../../domain/name.js';
import { Refusal } from '../../domain/refusal.js';
import { Text } from '../../domain/text.js';
import { Database } from '../../services/database/index.js';
import { isAdmin, requireRate, requireUnbanned } from '../access.js';
import { requireText } from '../input.js';
import { claimName } from './claimName.js';
import { removalOfName } from './removalOfName.js';
import { rename } from './rename.js';

export const saveProfile = async (caller: Caller | null, input: { name?: unknown }) => {
    const uid = await requireUnbanned(caller);
    const name = requireText(input.name);
    const problem = Text.checkName(name);
    if (problem) throw new Refusal(problem);
    if (Name.isReserved(name) && !(await isAdmin(uid))) throw new Refusal('name-reserved');

    await requireRate(uid, 'name');
    await claimName(uid, name);
    await Database.write({ ...(await removalOfName(uid, name)), [`profiles/${uid}`]: { name } });
    await rename(uid, name);
};
