import type { Message } from '../../domain/message.js';
import { Database } from '../../services/database/index.js';

/** Brings a hidden message back and stops further reports from hiding it. */
export const keepMessage = async (id: string) => {
    const hidden = await Database.read<Message>(`hidden/${id}`);

    await Database.write({
        ...(hidden ? { [`messages/${id}`]: hidden, [`hidden/${id}`]: null } : {}),
        [`reports/${id}`]: { kept: true },
    });
};
