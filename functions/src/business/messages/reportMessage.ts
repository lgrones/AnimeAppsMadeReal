import type { Caller } from '../../domain/caller.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireUnbanned } from '../access.js';
import { requireId } from '../input.js';
import { findMessage } from './findMessage.js';

const REPORTS_TO_HIDE = 3;

interface Report {
    by?: Record<string, number>;
    /** An admin already looked at the message and kept it. */
    kept?: boolean;
}

const withdraw = async (id: string, uid: string) => {
    await Database.write({ [`reports/${id}/by/${uid}`]: null });

    const report = await Database.read<Report>(`reports/${id}`);

    // Without reporters there is nothing to look at, and no reason to keep the text from before an edit.
    if (report && !report.by && !report.kept) await Database.write({ [`reports/${id}`]: null });
};

/** Reports a message, or takes the caller's report back. What is hidden already stays hidden until an admin has looked at it. */
export const reportMessage = async (caller: Caller | null, input: { id?: unknown; isReported?: unknown }) => {
    const uid = await requireUnbanned(caller);
    const id = requireId(input.id);

    if (input.isReported === false) return withdraw(id, uid);

    const found = await findMessage(id);
    if (!found) return;

    const { list, message } = found;
    if (message.uid === uid) throw new Refusal('own-message');

    // The admin's browser has to know where to find the message.
    await Database.write({ [`reports/${id}/by/${uid}`]: Database.now, [`reports/${id}/list`]: list });

    const report = await Database.read<Report>(`reports/${id}`);
    const reporters = Object.keys(report?.by ?? {}).length;

    if (!report?.kept && reporters >= REPORTS_TO_HIDE) {
        await Database.write({ [`${list}/${id}`]: null, [`hidden/${id}`]: { ...message, list } });
    }
};
