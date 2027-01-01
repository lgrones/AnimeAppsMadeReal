import type { Caller } from '../../domain/caller.js';
import { isAdmin } from '../access.js';
import { findInviter } from './findInviter.js';

/** Shows who sent an invitation before it is accepted. Works without a login. */
export const readInvite = async (caller: Caller | null, input: { code?: unknown }) => {
    const { uid, name } = await findInviter(input.code);

    return { name, isOwn: uid === caller?.uid, isFromAdmin: await isAdmin(uid) };
};
