import type { Message } from '../../domain/message.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';

/** Brings a hidden message back and stops further reports from hiding it. Only with the text the admin has seen, because authors can edit it. */
export const keepMessage = async (id: string, seenText: unknown) => {
    // Private messages are never hidden, so there is only the admin's copy to remove.
    if (await Database.read(`privateReports/${id}`)) return Database.write({ [`privateReports/${id}`]: null });

    const hidden = await Database.read<Message>(`hidden/${id}`);
    const message = hidden ?? (await Database.read<Message>(`messages/${id}`));
    if (message && message.text !== seenText) throw new Refusal('edited-meanwhile');

    await Database.write({
        ...(hidden ? { [`messages/${id}`]: hidden, [`hidden/${id}`]: null } : {}),
        [`reports/${id}`]: { kept: true },
    });
};
