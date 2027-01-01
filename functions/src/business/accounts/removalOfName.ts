import { Name } from '../../domain/name.js';
import { type Changes, Database } from '../../services/database/index.js';

/** Lets others have the current name of this user, unless they keep it as `next`. */
export const removalOfName = async (uid: string, next: string | null = null): Promise<Changes> => {
    const name = await Database.read<string>(`profiles/${uid}/name`);
    if (!name || (next && Name.keyOf(next) === Name.keyOf(name))) return {};

    const path = `names/${Name.keyOf(name)}`;

    return (await Database.read<string>(path)) === uid ? { [path]: null } : {};
};
