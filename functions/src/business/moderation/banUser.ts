import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { removalOfAllMessages } from '../messages/removalOfAllMessages.js';

export const banUser = async (admin: string, uid: string) => {
    if (uid === admin) throw new Refusal('own-account');

    const name = (await Database.read<string>(`profiles/${uid}/name`)) ?? 'Unknown';

    // Ban first, so nothing new arrives while the old messages are being removed.
    await Database.write({ [`bans/${uid}`]: { name, ts: Database.now } });
    await Database.write(await removalOfAllMessages(uid));
};
