import type { Device } from '../../domain/device.js';
import { Message } from '../../domain/message.js';
import { Database } from '../../services/database/index.js';
import type { PushSender } from '../../services/push/index.js';
import { deliver } from './deliver.js';

export const notifyAboutPrivateMessage = async (chatId: string, message: Message, sender: PushSender) => {
    if (!Message.isRecent(message, Date.now())) return;

    const members = await Database.read<Record<string, true>>(`chats/${chatId}/members`);
    const recipient = Object.keys(members ?? {}).find(uid => uid !== message.uid);
    if (!recipient || (await Database.read(`inbox/${recipient}/${chatId}/isMuted`))) return;

    const devices = await Database.entriesWhere<Device>('devices', 'uid', recipient);
    const listening = Object.fromEntries(Object.entries(devices).filter(([, device]) => device.private));

    await deliver(listening, { title: message.name, body: message.text, tag: chatId, url: `/#chat=${message.uid}` }, sender);
};
