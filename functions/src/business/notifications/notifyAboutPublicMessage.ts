import { Message } from '../../domain/message.js';
import { Database } from '../../services/database/index.js';
import type { PushSender } from '../../services/push/index.js';
import type { Device } from '../../domain/device.js';
import { deliver } from './deliver.js';

export const notifyAboutPublicMessage = async (message: Message, sender: PushSender) => {
    if (!Message.isRecent(message, Date.now())) return;

    const listening = await Database.entriesWhere<Device>('devices', 'public', true);
    const others = Object.fromEntries(Object.entries(listening).filter(([, { uid }]) => uid !== message.uid));

    await deliver(others, { title: `${message.name} · Public chat`, body: message.text, tag: 'public', url: '/#chat=public' }, sender);
};
