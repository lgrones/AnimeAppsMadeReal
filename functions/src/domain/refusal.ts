import type { TextProblem } from './text.js';

export type RefusalReason =
    | TextProblem
    | 'admin-only' | 'anilist-failed' | 'bad-request' | 'banned' | 'blocked' | 'edited-meanwhile' | 'invite-gone' | 'login-required'
    | 'name-required' | 'not-answered' | 'not-yours' | 'own-account' | 'own-message' | 'paused' | 'too-fast'
    | 'too-many-chats' | 'unknown-user';

/** An expected "no". The reason reaches the browser, which turns it into a sentence. */
export class Refusal extends Error {
    constructor(readonly reason: RefusalReason) {
        super(reason);
    }
}
