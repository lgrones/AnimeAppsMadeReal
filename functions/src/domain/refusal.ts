import type { TextProblem } from './text.js';

export type RefusalReason =
    | TextProblem
    | 'admin-only' | 'anilist-failed' | 'bad-request' | 'banned' | 'blocked' | 'edited-meanwhile' | 'invite-gone' | 'login-required'
    | 'name-required' | 'name-reserved' | 'name-taken' | 'not-answered' | 'not-yours' | 'own-account' | 'own-message' | 'paused' | 'too-fast'
    | 'too-many-chats' | 'unknown-user';

/** An expected "no". The reason reaches the browser, which turns it into a sentence. */
export class Refusal extends Error {
    /** `seconds` until it is worth another try, if that is known. */
    constructor(readonly reason: RefusalReason, readonly seconds?: number) {
        super(reason);
    }
}
