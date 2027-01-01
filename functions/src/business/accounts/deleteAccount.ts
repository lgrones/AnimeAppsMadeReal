import { getAuth } from 'firebase-admin/auth';
import type { Caller } from '../../domain/caller.js';
import { Database } from '../../services/database/index.js';
import { requireUnbanned } from '../access.js';
import { removalOfInvite } from '../invites/removalOfInvite.js';
import { removalOfAllMessages } from '../messages/removalOfAllMessages.js';
import { removalOfAllDevices } from '../notifications/removalOfAllDevices.js';
import { removalOfAllPrivateChats } from '../privateChats/removalOfAllPrivateChats.js';
import { removalOfName } from './removalOfName.js';

/** Banned users can't delete their account: registering again would undo the ban. */
export const deleteAccount = async (caller: Caller | null) => {
    const uid = await requireUnbanned(caller);
    const anilistId = await Database.read<number>(`anilist/byUid/${uid}`);

    await Database.write({
        ...(await removalOfAllMessages(uid)),
        ...(await removalOfAllPrivateChats(uid)),
        ...(await removalOfInvite(uid)),
        ...(await removalOfAllDevices(uid)),
        ...(await removalOfName(uid)),
        [`profiles/${uid}`]: null,
        [`limits/${uid}`]: null,
        [`presence/${uid}`]: null,
        [`anilist/byUid/${uid}`]: null,
        ...(anilistId ? { [`anilist/byId/${anilistId}`]: null } : {}),
    });

    await getAuth().deleteUser(uid);
};
