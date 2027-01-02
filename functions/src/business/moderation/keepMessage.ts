import type { Message } from '../../domain/message.js';
import type { PublicList } from '../../domain/publicList.js';
import { Refusal } from '../../domain/refusal.js';
import { type Changes, Database } from '../../services/database/index.js';
import { findMessage } from '../messages/findMessage.js';

/** What was hidden before there was a second room doesn't say where it came from. */
type Hidden = Message & { list?: PublicList };

const bringBack = (id: string, { list = 'messages', ...message }: Hidden): Changes => ({ [`${list}/${id}`]: message, [`hidden/${id}`]: null });

/** Brings a hidden message back and stops further reports from hiding it. Only with the text the admin has seen, because authors can edit it. */
export const keepMessage = async (id: string, seenText: unknown) => {
    // Private messages are never hidden, so there is only the admin's copy to remove.
    if (await Database.read(`privateReports/${id}`)) return Database.write({ [`privateReports/${id}`]: null });

    const hidden = await Database.read<Hidden>(`hidden/${id}`);
    const message = hidden ?? (await findMessage(id))?.message;
    if (message && message.text !== seenText) throw new Refusal('edited-meanwhile');

    await Database.write({
        ...(hidden ? bringBack(id, hidden) : {}),
        [`reports/${id}`]: { kept: true },
    });
};
