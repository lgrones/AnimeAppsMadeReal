import type { Caller } from '../../domain/caller.js';
import { Refusal } from '../../domain/refusal.js';
import { Database } from '../../services/database/index.js';
import { requireAdmin } from '../access.js';
import { requireId } from '../input.js';
import { banUser } from './banUser.js';
import { keepMessage } from './keepMessage.js';
import { removeMessage } from './removeMessage.js';

/** Everything the admin page can do, behind one admin check. */
export const moderate = async (caller: Caller | null, input: { action?: unknown; id?: unknown; text?: unknown }) => {
    const admin = await requireAdmin(caller);

    switch (input.action) {
        case 'pause':
            return Database.write({ 'settings/paused': true });
        case 'resume':
            return Database.write({ 'settings/paused': null });
        case 'keep':
            return keepMessage(requireId(input.id), input.text);
        case 'remove':
            return removeMessage(requireId(input.id));
        case 'ban':
            return banUser(admin, requireId(input.id));
        case 'unban':
            return Database.write({ [`bans/${requireId(input.id)}`]: null });
        default:
            throw new Refusal('bad-request');
    }
};
