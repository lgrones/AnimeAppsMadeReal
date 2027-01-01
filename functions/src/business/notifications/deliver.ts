import type { Device } from '../../domain/device.js';
import { Database } from '../../services/database/index.js';
import { type Notification, Push, type PushSender } from '../../services/push/index.js';
import { Errors } from '../../services/sentry/index.js';

/** Sends a notification to all devices and forgets those that do not exist anymore. */
export const deliver = async (devices: Record<string, Device>, notification: Notification, sender: PushSender) => {
    const gone: string[] = [];

    await Promise.all(
        Object.entries(devices).map(async ([id, device]) => {
            try {
                if (!(await Push.send(device, notification, sender))) gone.push(id);
            } catch (error) {
                // The others should still get theirs.
                console.error('Could not deliver a notification', error);
                await Errors.report(error);
            }
        }),
    );

    if (gone.length > 0) await Database.write(Object.fromEntries(gone.map(id => [`devices/${id}`, null])));
};
