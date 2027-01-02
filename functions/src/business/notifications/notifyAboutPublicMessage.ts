import { Message } from '../../domain/message.js';
import type { PublicList } from '../../domain/publicList.js';
import { Database } from '../../services/database/index.js';
import type { PushSender } from '../../services/push/index.js';
import type { Device } from '../../domain/device.js';
import { deliver } from './deliver.js';

/** Keep the addresses in sync with useLinkedChat.ts of the website. */
const ROOMS = {
    messages: { topic: 'public', title: 'Public chat' },
    ideas: { topic: 'ideas', title: 'Ideas & news' },
} as const;

export const notifyAboutPublicMessage = async (list: PublicList, message: Message, sender: PushSender) => {
    if (!Message.isRecent(message, Date.now())) return;

    const { topic, title } = ROOMS[list];
    const listening = await Database.entriesWhere<Device>('devices', topic, true);
    const others = Object.fromEntries(Object.entries(listening).filter(([, { uid }]) => uid !== message.uid));

    await deliver(others, { title: `${message.name} · ${title}`, body: message.text, tag: topic, url: `/#chat=${topic}` }, sender);
};
