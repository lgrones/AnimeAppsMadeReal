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

/** Like `change`, but never creates anything: what was deleted in the meantime stays deleted. */
const changeExisting = async <T>(path: string, next: (current: T) => T): Promise<void> => {
    // The first call may get null only because nothing is loaded yet. Then the database calls again with what is there.
    await getDatabase().ref(path).transaction((current: T | null) => current && next(current));
};

/** All entries under `path` whose `field` has this value, by id. */
const entriesWhere = async <T>(path: string, field: string, value: string | boolean): Promise<Record<string, T>> => {
    const found = await getDatabase().ref(path).orderByChild(field).equalTo(value).get();

    return found.val() ?? {};
};

const idsWhere = async (path: string, field: string, value: string): Promise<string[]> => Object.keys(await entriesWhere(path, field, value));

/** The newest entry of a list, with its id. */
const readLast = async <T>(path: string): Promise<(T & { id: string }) | null> => {
    const found = await getDatabase().ref(path).orderByKey().limitToLast(1).get();
    const [entry] = Object.entries<T>(found.val() ?? {});

    return entry ? { ...entry[1], id: entry[0] } : null;
};

/** An id for a new entry, so that it can be written together with other changes. */
const newId = (): string => {
    const { key } = getDatabase().ref().push();
    if (!key) throw new Error('Database returned no key for a new entry');

    return key;
};

export const Database = { read, readLast, write, add, change, changeExisting, entriesWhere, idsWhere, newId, now: ServerValue.TIMESTAMP, oneMore: ServerValue.increment(1) };
