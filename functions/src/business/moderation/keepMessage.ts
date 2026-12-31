import type { Message } from '../../domain/message.js';
import { Database } from '../../services/database/index.js';

/** Brings a hidden message back and stops further reports from hiding it. */
export const keepMessage = async (id: string) => {
    // Private messages are never hidden, so there is only the admin's copy to remove.
    if (await Database.read(`privateReports/${id}`)) return Database.write({ [`privateReports/${id}`]: null });

    const hidden = await Database.read<Message>(`hidden/${id}`);

    await Database.write({
        ...(hidden ? { [`messages/${id}`]: hidden, [`hidden/${id}`]: null } : {}),
        [`reports/${id}`]: { kept: true },
    });
};
