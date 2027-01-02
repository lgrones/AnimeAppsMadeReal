import type { Caller } from '../../domain/caller.js';
import type { Message } from '../../domain/message.js';
import { Refusal } from '../../domain/refusal.js';
import { type Changes, Database } from '../../services/database/index.js';
import { requireRate, requireUnbanned } from '../access.js';
import { requireId } from '../input.js';
import { findMessage } from './findMessage.js';
import { prepareText } from './prepareMessage.js';

interface Report {
    by?: Record<string, number>;
    kept?: boolean;
    original?: string;
}

/** An edit must not hide from the admin what was reported, and what an admin has kept was the old text, not the new one. */
const changesOfReport = (id: string, report: Report | null, textBefore: string): Changes => {
    if (report?.kept) return { [`reports/${id}`]: null };
    if (report?.by && !report.original) return { [`reports/${id}/original`]: textBefore };

    return {};
};

/** Changes the text of the caller's own message. */
export const editMessage = async (caller: Caller | null, input: { id?: unknown; text?: unknown }) => {
    const uid = await requireUnbanned(caller);
    const id = requireId(input.id);
    const found = await findMessage(id);
    if (!found) return;

    const { list, message } = found;
    if (message.uid !== uid) throw new Refusal('not-yours');

    const text = await prepareText(uid, input.text);

    await requireRate(uid, 'public');
    await Database.write(changesOfReport(id, await Database.read<Report>(`reports/${id}`), message.text));
    await Database.changeExisting<Message>(`${list}/${id}`, current => ({ ...current, text, isEdited: true }));
};
