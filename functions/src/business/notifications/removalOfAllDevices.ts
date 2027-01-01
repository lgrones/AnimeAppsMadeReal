import { type Changes, Database } from '../../services/database/index.js';

export const removalOfAllDevices = async (uid: string): Promise<Changes> =>
    Object.fromEntries((await Database.idsWhere('devices', 'uid', uid)).map(id => [`devices/${id}`, null]));
