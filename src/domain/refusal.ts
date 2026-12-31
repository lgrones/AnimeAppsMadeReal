// Keep in sync with functions/src/domain/refusal.ts.
const SENTENCES = {
    'admin-only': 'Only the admin can do that.',
    'anilist-failed': 'AniList did not confirm the login. Please try again.',
    'bad-request': 'Something about that request was wrong. Please reload the page.',
    banned: 'This account can no longer write here.',
    'blocked-word': 'That contains a word that is not allowed here.',
    empty: 'Please write something first.',
    garbled: 'That has too many stacked accents to be readable.',
    link: 'Links are not allowed here.',
    'login-required': 'Please log in first.',
    'name-required': 'Please choose a name first.',
    'not-yours': 'You can only delete your own messages.',
    'own-account': 'You can not ban yourself.',
    'own-message': 'You can not report your own message.',
    paused: 'The chat is paused right now. Please come back later.',
    'too-fast': 'That was a bit fast. Please wait a moment.',
    'too-long': 'That is too long.',
} as const;

type RefusalReason = keyof typeof SENTENCES;

const isReason = (value: unknown): value is RefusalReason => typeof value === 'string' && Object.hasOwn(SENTENCES, value);

/** Refusals carry their reason in `details`, which is where Firebase puts extra data from a function. */
const reasonOf = (error: unknown): unknown =>
    error instanceof Error && 'details' in error ? (error.details as { reason?: unknown } | undefined)?.reason : null;

/** The sentence to show for a failed action. */
const explain = (error: unknown): string => {
    const reason = reasonOf(error);

    return isReason(reason) ? SENTENCES[reason] : 'That did not work. Please check your connection and try again.';
};

export const Refusal = { explain, SENTENCES };
