import { Name } from '../../domain/name.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { isAdmin } from '../access.js';

/** Makes sure that nobody else has this name or one that looks like it. Admins may share one, because they have a badge. */
export const claimName = async (uid: string, name: string) => {
    const owner = await Database.change<string>(`names/${Name.keyOf(name)}`, current => (current === null || current === uid ? uid : null));
    if (owner === uid || (await isAdmin(uid))) return;

    throw new Refusal('name-taken');
};
