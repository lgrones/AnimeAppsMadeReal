import { getDatabase, ServerValue } from 'firebase-admin/database';

/** Values by path. null deletes. */
export type Changes = Record<string, unknown>;

const read = async <T>(path: string): Promise<T | null> => (await getDatabase().ref(path).get()).val();

/** Applies all changes together or none of them. */
const write = (changes: Changes): Promise<void> => getDatabase().ref().update(changes);

const add = async (path: string, value: object): Promise<string> => {
    const created = await getDatabase().ref(path).push(value);
    if (!created.key) throw new Error('Database returned no key for a new entry', { cause: { path } });

    return created.key;
};

/** Runs `next` on the current value without races. Returning null leaves the value alone and yields null. */
const change = async <T>(path: string, next: (current: T | null) => T | null): Promise<T | null> => {
    const result = await getDatabase().ref(path).transaction((current: T | null) => next(current) ?? undefined);

    return result.committed ? result.snapshot.val() : null;
};

const idsByUid = async (path: string, uid: string): Promise<string[]> => {
    const found = await getDatabase().ref(path).orderByChild('uid').equalTo(uid).get();

    return Object.keys(found.val() ?? {});
};

export const Database = { read, write, add, change, idsByUid, now: ServerValue.TIMESTAMP };
