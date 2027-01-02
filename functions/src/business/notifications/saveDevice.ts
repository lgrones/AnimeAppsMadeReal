import type { Caller } from '../../domain/caller.js';
import { Device } from '../../domain/device.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { isAdmin, requireRate, requireUnbanned } from '../access.js';

interface DeviceInput {
    subscription?: unknown;
    private?: unknown;
    public?: unknown;
    ideas?: unknown;
    reports?: unknown;
}

/** Remembers what the caller wants to be told about on this device, or forgets the device if that is nothing. */
export const saveDevice = async (caller: Caller | null, input: DeviceInput) => {
    const uid = await requireUnbanned(caller);
    const address = Device.parseAddress(input.subscription);
    if (!address) throw new Refusal('bad-request');

    const id = Device.idFor(address.endpoint);
    const topics = {
        private: input.private === true,
        public: input.public === true,
        ideas: input.ideas === true,
        reports: input.reports === true && (await isAdmin(uid)),
    };

    if (!Object.values(topics).some(Boolean)) {
        const owner = await Database.read<string>(`devices/${id}/uid`);

        return owner === uid ? Database.write({ [`devices/${id}`]: null }) : undefined;
    }

    await requireRate(uid, 'device');

    const { [id]: _, ...others } = await Database.entriesWhere<Device>('devices', 'uid', uid);

    // If somebody else used this browser before, it now belongs to the caller.
    await Database.write({
        ...Object.fromEntries(Device.surplus(others).map(old => [`devices/${old}`, null])),
        [`devices/${id}`]: { uid, ...address, ...topics, ts: Database.now },
    });
};
