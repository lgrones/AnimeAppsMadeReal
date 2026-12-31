import type { Caller } from '../../domain/caller.js';
import type { Message } from '../../domain/message.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireUnbanned } from '../access.js';
import { requireId } from '../input.js';

const REPORTS_TO_HIDE = 3;

interface Report {
    by?: Record<string, number>;
    /** An admin already looked at the message and kept it. */
    kept?: boolean;
}

export const reportMessage = async (caller: Caller | null, input: { id?: unknown }) => {
    const uid = await requireUnbanned(caller);
    const id = requireId(input.id);
    const message = await Database.read<Message>(`messages/${id}`);
    if (!message) return;
    if (message.uid === uid) throw new Refusal('own-message');

    await Database.write({ [`reports/${id}/by/${uid}`]: Database.now });

    const report = await Database.read<Report>(`reports/${id}`);
    const reporters = Object.keys(report?.by ?? {}).length;

    if (!report?.kept && reporters >= REPORTS_TO_HIDE) {
        await Database.write({ [`messages/${id}`]: null, [`hidden/${id}`]: message });
    }
};
