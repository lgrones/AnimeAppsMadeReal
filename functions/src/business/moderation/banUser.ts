import { Message } from '../../domain/message.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { removalOfInvite } from '../invites/removalOfInvite.js';
import { removalOfAllMessages } from '../messages/removalOfAllMessages.js';
import { removalOfAllDevices } from '../notifications/removalOfAllDevices.js';
import { removalOfAllPrivateChats } from '../privateChats/removalOfAllPrivateChats.js';

export const banUser = async (admin: string, uid: string) => {
    if (uid === admin) throw new Refusal('own-account');
    // That would remove everything from before there were accounts.
    if (uid === Message.NO_ACCOUNT) throw new Refusal('bad-request');

    const name = (await Database.read<string>(`profiles/${uid}/name`)) ?? 'Unknown';

    // Ban first, so nothing new arrives while the old messages are being removed.
    await Database.write({ [`bans/${uid}`]: { name, ts: Database.now } });
    await Database.write({
        ...(await removalOfAllMessages(uid)),
        ...(await removalOfAllPrivateChats(uid)),
        ...(await removalOfInvite(uid)),
        ...(await removalOfAllDevices(uid)),
    });
};
