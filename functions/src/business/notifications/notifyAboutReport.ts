import type { Device } from '../../domain/device.js';
import type { Message } from '../../domain/message.js';
import { Database } from '../../services/database/index.js';
import type { PushSender } from '../../services/push/index.js';
import { isAdmin } from '../access.js';
import { findMessage } from '../messages/findMessage.js';
import { deliver } from './deliver.js';

/** Only those who still are admins, because their devices are not forgotten when that changes. */
const devicesOfAdmins = async (): Promise<Record<string, Device>> => {
    const listening = Object.entries(await Database.entriesWhere<Device>('devices', 'reports', true));
    const areAdmins = await Promise.all(listening.map(([, { uid }]) => isAdmin(uid)));

    return Object.fromEntries(listening.filter((_, index) => areAdmins[index]));
};

const notify = async ({ name, text }: Message, sender: PushSender) =>
    deliver(await devicesOfAdmins(), { title: `Reported: ${name}`, body: text, tag: 'reports', url: '/#reports' }, sender);

/** For the first report of a public message. Further ones change nothing for the admin. */
export const notifyAboutReport = async (id: string, report: { by?: object }, sender: PushSender) => {
    const found = report.by && (await findMessage(id));

    if (found) await notify(found.message, sender);
};

export const notifyAboutPrivateReport = ({ message }: { message: Message }, sender: PushSender) => notify(message, sender);
