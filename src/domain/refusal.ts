// Keep in sync with functions/src/domain/refusal.ts. Only 'popup-blocked' and 'push-unavailable' come from the browser.
const SENTENCES = {
    'admin-only': 'Only the admin can do that.',
    'anilist-failed': 'AniList did not confirm the login. Please try again.',
    'bad-request': 'Something about that request was wrong. Please reload the page.',
    banned: 'This account can no longer write here.',
    blocked: 'You can not write to each other, because one of you blocked the other.',
    'blocked-word': 'That contains a word that is not allowed here.',
    'edited-meanwhile': 'This message was just edited. Please look at it again.',
    empty: 'Please write something first.',
    garbled: 'That has too many stacked accents to be readable.',
    'invite-gone': 'This invitation does not exist anymore. Please ask for a new one.',
    link: 'Links are not allowed here.',
    'login-required': 'Please log in first.',
    'name-required': 'Please choose a name first.',
    'name-reserved': 'This name is reserved. Admins have a badge next to theirs.',
    'name-taken': 'Somebody already has this name, or one that looks like it.',
    'not-answered': 'Please wait until they have answered your first message.',
    'not-yours': 'That only works with your own messages.',
    'own-account': 'You can not ban yourself.',
    'own-message': 'You can not report your own message.',
    'popup-blocked': 'Your browser blocked the login window. Please allow pop-ups for this site and try again.',
    'push-unavailable': 'Notifications do not work in this browser.',
    paused: 'The chat is paused right now. Please come back later.',
    'too-fast': 'That was a bit fast. Please wait a moment.',
    'too-long': 'That is too long.',
    'too-many-chats': 'You started a lot of new chats. Please wait an hour before the next one.',
    'unknown-user': 'This person has no account here anymore.',
} as const;

type RefusalReason = keyof typeof SENTENCES;

const isReason = (value: unknown): value is RefusalReason => typeof value === 'string' && Object.hasOwn(SENTENCES, value);

/** Refusals carry their reason in `details`, which is where Firebase puts extra data from a function. */
const detailsOf = (error: unknown): { reason?: unknown; seconds?: unknown } =>
    (error instanceof Error && 'details' in error ? (error.details as object | undefined) : null) ?? {};

/** Whether this is an expected "no" and not a failure. */
const isRefusal = (error: unknown): boolean => isReason(detailsOf(error).reason);

/** "8 seconds" or "3 minutes". */
const waitLabel = (seconds: number): string => {
    const [count, unit] = seconds < 90 ? [seconds, 'second'] : [Math.ceil(seconds / 60), 'minute'];

    return `${count} ${unit}${count === 1 ? '' : 's'}`;
};

/** Sentences for a place where the usual ones would miss the point. */
export type OwnSentences = Partial<Record<RefusalReason, string>>;

/** The sentence to show for a failed action. */
const explain = (error: unknown, own: OwnSentences = {}): string => {
    const { reason, seconds } = detailsOf(error);

    if (reason === 'too-fast' && typeof seconds === 'number') return `That was a bit fast. Please wait ${waitLabel(seconds)}.`;

    return isReason(reason) ? (own[reason] ?? SENTENCES[reason]) : 'That did not work. Please check your connection and try again.';
};

export const Refusal = { explain, isRefusal, SENTENCES };
