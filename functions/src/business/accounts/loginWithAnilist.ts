import { randomUUID } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { Refusal } from '../../domain/refusal.js';
import { Anilist, type AnilistApp } from '../../services/anilist/index.js';
import { Database } from '../../services/database/index.js';
import { Errors } from '../../services/sentry/index.js';

/**
 * Asks AniList who the login code belongs to. Never accept an AniList id from the browser instead:
 * that would let anyone log in as anyone.
 */
export const loginWithAnilist = async (input: { code?: unknown }, app: AnilistApp) => {
    if (typeof input.code !== 'string' || input.code.length > 4_000) throw new Refusal('bad-request');

    const viewer = await Anilist.getViewer(input.code, app).catch(async (error: unknown) => {
        console.error('AniList login failed', error);
        await Errors.report(error);

        throw new Refusal('anilist-failed');
    });

    // Messages are public and carry the uid, so the uid must not reveal the AniList account.
    const uid = await Database.change<string>(`anilist/byId/${viewer.id}`, existing => existing ?? randomUUID());
    if (!uid) throw new Error('Could not assign a uid to an AniList account');

    await Database.write({ [`anilist/byUid/${uid}`]: viewer.id });

    return { token: await getAuth().createCustomToken(uid), suggestedName: viewer.name };
};
